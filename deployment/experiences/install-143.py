"""James only. Provision isolated service identities and disabled local configurations."""
import fcntl
import grp
import hashlib
import json
import os
from pathlib import Path
import pwd
import re
import resource
import stat
import subprocess
import sys
import tempfile

SOURCE = Path("/var/lib/tullyelly-staged-143")
ETC = Path("/etc")
TARGETS = ("collections-dev", "collections-prod", "experiences-prod")
PINS = {
    "dev": "8f7bbdd1c111a7eecbec11782d8f923ba14863acdc002ecf12f91a211d86c3e0",
    "prod": "b98c6f6d7ac9aec686addd521b8005a0ce4db197fe35dfd68e74a7a60701cdaf"
}


def check(ok):
    if not ok:
        raise ValueError("Unexpected installation state")


def inspect(path, mode, gid=0, file=False):
    s = path.lstat()
    check(path.resolve(strict=True) == path and s.st_uid == 0 and s.st_gid == gid)
    check(stat.S_IMODE(s.st_mode) == mode)
    check(not any(x.startswith("system.posix_acl_") for x in os.listxattr(path)))
    if file:
        check(stat.S_ISREG(s.st_mode) and s.st_nlink == 1 and s.st_size <= 4096)
    else:
        check(stat.S_ISDIR(s.st_mode))


def identity(name):
    try:
        u = pwd.getpwnam(name)
    except KeyError:
        try:
            grp.getgrnam(name)
        except KeyError:
            return None
        raise ValueError("Unpaired group")
    g = grp.getgrnam(name)
    check(0 < u.pw_uid < 1000 and u.pw_shell == "/usr/sbin/nologin" and u.pw_dir == "/nonexistent")
    check(0 < u.pw_gid == g.gr_gid and not g.gr_mem and os.getgrouplist(name, u.pw_gid) == [u.pw_gid])
    check([x.pw_name for x in pwd.getpwall() if x.pw_uid == u.pw_uid or x.pw_gid == u.pw_gid] == [name])
    check([x.gr_name for x in grp.getgrall() if x.gr_gid == u.pw_gid] == [name])
    check(not any(p.name.isdigit() and p.stat().st_uid == u.pw_uid for p in Path("/proc").iterdir() if p.exists()))
    return g.gr_gid


def client(target):
    check(target in TARGETS)
    return target.replace("-", "_runtime_")


def config(target, hosts, value):
    login = client(target)
    env = target.split("-")[1]
    check(re.fullmatch(b"[0-9a-f]{64}", value))
    check(hashlib.sha256(hosts[env].encode()).hexdigest() == PINS[env])
    secret = dict(host=hosts[env], user=login, database="tullyelly_db", port=5432, password=value.decode())
    policy = dict(domain=target, enabled=False, operations=[])
    return {key: (json.dumps(data, sort_keys=True)+"\n").encode()
            for key,data in [("policy.json",policy),("secret.json",secret)]}


def verify(path, gid, expected):
    inspect(path, 0o750, gid)
    check(set(p.name for p in path.iterdir()) == set(expected))
    for name,data in expected.items():
        inspect(path/name, 0o640, gid, True)
        check((path/name).read_bytes() == data)


def publish(path, gid, expected):
    if not os.path.lexists(path):
        with tempfile.TemporaryDirectory(dir=ETC, prefix=".group143-") as temp:
            root = Path(temp)/"service"
            root.mkdir(mode=0o700)
            for name,data in expected.items():
                with (root/name).open("xb") as out:
                    out.write(data)
                    out.flush()
                    os.fchown(out.fileno(), 0, gid)
                    os.fchmod(out.fileno(), 0o640)
                    os.fsync(out.fileno())
            os.chown(root, 0, gid)
            root.chmod(0o750)
            verify(root, gid, expected)
            root.rename(path)
    verify(path, gid, expected)


def main():
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    os.umask(0o077)
    check(sys.flags.isolated and len(sys.argv) == 3)
    hosts = json.loads(sys.argv[2])
    check(set(hosts) == set(PINS))
    for env,pin in PINS.items():
        check(hashlib.sha256(hosts[env].encode()).hexdigest() == pin)
    for parent in (Path("/"), Path("/var"), SOURCE.parent, ETC, Path("/usr"), Path("/usr/sbin")):
        s = parent.lstat()
        check(stat.S_ISDIR(s.st_mode) and s.st_uid == 0 and not s.st_mode & 0o022)
    for tool in ("useradd","nologin"):
        s = (Path("/usr/sbin")/tool).lstat()
        check(stat.S_ISREG(s.st_mode) and s.st_uid == 0 and not s.st_mode & 0o022)
    if sys.argv[1] == "--check":
        print("Public endpoint pins and system paths verified.")
        return
    check(sys.argv[1] == "--install" and os.geteuid() == 0 and sys.stdin.isatty())
    check(os.environ.get("SUDO_UID") == str(pwd.getpwnam("giannis").pw_uid))
    inspect(SOURCE, 0o700)
    lock = os.open(SOURCE, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    check(set(p.name for p in SOURCE.iterdir()) == {client(t) for t in TARGETS})
    plans = []
    for target in TARGETS:
        name = "tullyelly-" + target
        path = ETC/name
        for base in (ETC/"sudoers.d", Path("/usr/local/sbin"), Path("/usr/local/bin")):
            check(not os.path.lexists(base/name))
        src = SOURCE/client(target)
        inspect(src, 0o600, file=True)
        expected = config(target, hosts, src.read_bytes())
        gid = identity(name)
        if os.path.lexists(path):
            check(gid is not None)
            verify(path, gid, expected)
        else:
            check(gid is None)
        plans.append((name,path,gid,expected))
    for name,path,gid,expected in plans:
        if gid is None:
            subprocess.run(["/usr/sbin/useradd","--system","--user-group","--no-create-home",
                            "--home-dir","/nonexistent","--shell","/usr/sbin/nologin",name],
                           check=True, cwd="/", env={"PATH":"/usr/sbin:/usr/bin","LC_ALL":"C"},
                           stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            gid = identity(name)
            check(gid is not None)
        publish(path, gid, expected)
    print("Three isolated services configured. No launcher, login grant or activation.")


if __name__ == "__main__":
    try:
        main()
    except Exception:
        sys.exit("Stop. Verify accounts and files before retry. Leave writers disabled.")
