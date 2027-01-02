"""Owner only. Install a pinned, disabled runner and inspect every service read-only."""
import grp
import hashlib
import json
import os
from pathlib import Path
import pwd
import resource
import stat
import subprocess
import sys
import tempfile

ROOT = Path("/opt/tullyelly-automation")
DEST = ROOT / "groups-v1"
NODE = ROOT / "experiences-dev/node"
NODE_HASH = "fd04c01498102c8c11a57e727e16c3fa389d522af541ec98604d0b3fc8cd75da"
RUNNER = "cc52aadadee7ecc7b4ebfa84b6a4ffed4d4b4b7521dc3ffefc97f7b0e537fbf6"
TARGETS = ("collections-dev", "experiences-dev", "collections-prod", "experiences-prod")


def check(value):
    if not value:
        raise ValueError("Unexpected stage state")


def verify(path, mode, gid=0, uid=0, directory=False):
    info = path.lstat()
    check(path.resolve(strict=True) == path and info.st_uid == uid and info.st_gid == gid)
    check(stat.S_IMODE(info.st_mode) == mode)
    check(not any(x.startswith("system.posix_acl_") for x in os.listxattr(path)))
    if directory:
        check(stat.S_ISDIR(info.st_mode))
    else:
        check(stat.S_ISREG(info.st_mode) and info.st_nlink == 1)


def disabled(target, caller):
    check(target in TARGETS and caller > 0)
    return (json.dumps(dict(target=target, actor="3139edc3-2957-4804-aabc-814070eab5d2",
                            enabled=False, approvals={}, expiresAt=None, caller=caller, runner=RUNNER),
                       sort_keys=True)+"\n").encode()


def publish(path, data, mode, gid=0, uid=0):
    with path.open("xb") as f:
        f.write(data)
        f.flush()
        os.fchown(f.fileno(), uid, gid)
        os.fchmod(f.fileno(), mode)
        os.fsync(f.fileno())
    verify(path, mode, gid, uid)


def validate(root, accounts, caller):
    verify(root, 0o755, directory=True)
    check({p.name for p in root.iterdir()} == set(TARGETS) | {"runner.cjs", "node"})
    for name, mode, pin in [("runner.cjs", 0o444, RUNNER), ("node", 0o555, NODE_HASH)]:
        verify(root/name, mode)
        check(hashlib.sha256((root/name).read_bytes()).hexdigest() == pin)
    for target, u in accounts.items():
        private = root/target
        verify(private, 0o750, u.pw_gid, directory=True)
        check({p.name for p in private.iterdir()} == {"policy.json","audit.jsonl"})
        verify(private/"policy.json", 0o640, u.pw_gid)
        check((private/"policy.json").read_bytes() == disabled(target,caller))
        verify(private/"audit.jsonl", 0o600, u.pw_gid, u.pw_uid)


def stage(accounts, caller, node, code):
    check(set(accounts) == set(TARGETS))
    check(hashlib.sha256(node).hexdigest() == NODE_HASH and hashlib.sha256(code).hexdigest() == RUNNER)
    if not os.path.lexists(DEST):
        with tempfile.TemporaryDirectory(dir=ROOT, prefix=".stage-") as tmp:
            new = Path(tmp)/"groups-v1"
            new.mkdir(mode=0o700)
            publish(new/"node", node, 0o555)
            publish(new/"runner.cjs", code, 0o444)
            for target,u in accounts.items():
                private = new/target
                private.mkdir(mode=0o700)
                publish(private/"policy.json", disabled(target,caller), 0o640, u.pw_gid)
                publish(private/"audit.jsonl", b"", 0o600, u.pw_gid, u.pw_uid)
                os.chown(private, 0, u.pw_gid)
                private.chmod(0o750)
            new.chmod(0o755)
            validate(new,accounts,caller)
            new.rename(DEST)
    validate(DEST,accounts,caller)


def main():
    os.umask(0o077)
    resource.setrlimit(resource.RLIMIT_CORE, (0,0))
    check(sys.flags.isolated and len(sys.argv)==2)
    for parent in NODE.parents:
        s = parent.lstat()
        check(stat.S_ISDIR(s.st_mode) and s.st_uid == 0 and not s.st_mode & 0o022)
    verify(NODE, 0o555)
    node = NODE.read_bytes()
    code = sys.stdin.buffer.read(2000000)
    check(hashlib.sha256(node).hexdigest() == NODE_HASH and hashlib.sha256(code).hexdigest() == RUNNER)
    accounts = {t:pwd.getpwnam("tullyelly-"+t) for t in TARGETS}
    check(len({u.pw_uid for u in accounts.values()}) == len({u.pw_gid for u in accounts.values()}) == 4)
    for u in accounts.values():
        check(0 < u.pw_uid < 1000 and 0 < u.pw_gid < 1000 and u.pw_shell=="/usr/sbin/nologin")
        check(os.getgrouplist(u.pw_name,u.pw_gid)==[u.pw_gid] and not grp.getgrgid(u.pw_gid).gr_mem)
        check([a.pw_name for a in pwd.getpwall() if a.pw_uid==u.pw_uid or a.pw_gid==u.pw_gid]==[u.pw_name])
    if sys.argv[1]=="--check":
        print("Runtime, bundle and service identities verified.")
        return
    caller = pwd.getpwnam("giannis").pw_uid
    check(sys.argv[1]=="--stage" and os.geteuid()==0 and os.environ.get("SUDO_UID")==str(caller))
    stage(accounts,caller,node,code)
    for target,u in accounts.items():
        print("Checking "+target,flush=True)
        result = subprocess.run([str(DEST/"node"),"--no-addons","--disable-proto=throw",
                                 str(DEST/"runner.cjs"),"--inspect"],cwd="/",
                                user=u.pw_uid, group=u.pw_gid, extra_groups=[],
                                env={"PATH":"/usr/bin:/bin","LANG":"C.UTF-8","SUDO_UID":str(caller)},
                                stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,check=True,timeout=90)
        check(result.stdout == b"DISABLED_PROFILE_OK\n")
    validate(DEST,accounts,caller)
    print("Four installed profiles verified. No writer enabled.")


if __name__=="__main__":
    try:
        main()
    except (Exception, KeyboardInterrupt):
        sys.exit("Stop. Leave policies disabled. Preserve existing files and report the failed stage.")
