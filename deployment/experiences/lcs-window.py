"""Owner-only, bounded LCS proof. No sudoers changes or credential reads."""
import datetime as dt
import fcntl
import hashlib
import json
import os
from pathlib import Path
import pwd
import select
import signal
import stat
import sys
import tempfile
from contextlib import contextmanager

SERVICE = "tullyelly-experiences-dev"
ROOT = Path("/opt/tullyelly-automation/experiences-dev")
PRIVATE = Path("/etc") / SERVICE
POLICY = PRIVATE / "policy.json"
LAUNCH = Path("/usr/local/sbin") / SERVICE
MANIFEST = "076fc9e3f49608fad94305c78507fd811958d44f570c379e9f66577ad310f88c"
APPROVAL = {"card.lcs.save.v1": "226fbc14-8314-47ab-8acb-8a55f07d1470"}
SWITCHES = ("developmentProofEnabled", "readEnabled", "writeEnabled")


def require(value):
    if not value:
        raise RuntimeError("Stop and reconcile")


def protected(path, mode, gid=0):
    s = path.lstat()
    require(path.resolve() == path and stat.S_ISREG(s.st_mode) and s.st_nlink == 1
            and s.st_uid == 0 and s.st_gid == gid and stat.S_IMODE(s.st_mode) == mode
            and not os.listxattr(path))


def activate(original, uid, now):
    p = json.loads(original)
    require(p["version"] == 1 and p["allowedUid"] == uid and p["environment"] == "development")
    require(p["actorId"] == "3139edc3-2957-4804-aabc-814070eab5d2" and p["manifestSha"] == MANIFEST)
    require(p["approvals"] == {} and all(p[k] is False for k in SWITCHES))
    deadline = min(dt.datetime.fromisoformat(p["expiresAt"].replace("Z", "+00:00")),
                   dt.datetime(2027, 3, 31, 6, 0, 19, tzinfo=dt.timezone.utc))
    end = now + dt.timedelta(minutes=5)
    require(end < deadline)
    p.update(dict.fromkeys(SWITCHES, True), approvals=APPROVAL,
             expiresAt=end.isoformat(timespec="milliseconds").replace("+00:00", "Z"))
    return json.dumps(p).encode()


def replace(data, gid):
    with tempfile.NamedTemporaryFile(dir=PRIVATE, delete=False) as f:
        f.write(data)
        f.flush()
        os.fchown(f.fileno(), 0, gid)
        os.fchmod(f.fileno(), 0o640)
        os.fsync(f.fileno())
    os.replace(f.name, POLICY)


@contextmanager
def window(original, active, launcher, gid):
    with LAUNCH.open("xb") as f:
        try:
            f.write(launcher)
            f.flush()
            os.fchmod(f.fileno(), 0o555)
            f.close()
            protected(LAUNCH, 0o555)
            require(POLICY.read_bytes() == original)
            try:
                replace(active, gid)
                yield
            finally:
                require(POLICY.read_bytes() in (original, active))
                replace(original, gid)
                require(POLICY.read_bytes() == original)
        finally:
            LAUNCH.unlink()


def main():
    os.umask(0o077)
    uid = pwd.getpwnam("giannis").pw_uid
    service = pwd.getpwnam(SERVICE)
    gid = service.pw_gid
    require(os.geteuid() == 0 and sys.flags.isolated and os.environ.get("SUDO_UID") == str(uid))
    require(service.pw_shell == "/usr/sbin/nologin" and service.pw_uid not in (0, uid) and gid != 0)
    for parent in (ROOT, *ROOT.parents, PRIVATE, *PRIVATE.parents, *LAUNCH.parents):
        s = parent.lstat()
        require(parent.resolve() == parent and stat.S_ISDIR(s.st_mode) and s.st_uid == 0 and not s.st_mode & 0o022)
    lock = os.open(PRIVATE, os.O_RDONLY | os.O_DIRECTORY)
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    require(not os.path.lexists(Path("/etc/sudoers.d") / SERVICE))
    protected(PRIVATE / "secret.json", 0o640, gid)
    protected(POLICY, 0o640, gid)
    protected(ROOT / "manifest.json", 0o444)
    raw = (ROOT / "manifest.json").read_bytes()
    require(hashlib.sha256(raw).hexdigest() == MANIFEST)
    manifest = json.loads(raw)
    for f, key, mode in [("node","nodeSha",0o555),("runner.cjs","runnerSha",0o444),
                         ("launcher.sh","launcherSha",0o555),("guard.py","guardSha",0o444),
                         ("package-lock.json","lockSha",0o444)]:
        protected(ROOT / f, mode)
        require(hashlib.sha256((ROOT / f).read_bytes()).hexdigest() == manifest[key])
    original = POLICY.read_bytes()
    active = activate(original, uid, dt.datetime.now(dt.timezone.utc))
    for sig in (signal.SIGHUP, signal.SIGTERM, signal.SIGINT):
        signal.signal(sig, signal.SIG_IGN)
    with window(original, active, (ROOT / "launcher.sh").read_bytes(), gid):
        print("READY", flush=True)
        select.select([sys.stdin], [], [], 300)
    print("CLOSED", flush=True)


if __name__ == "__main__":
    main()
