"""James only. Stored-login proof after 136. No credential changes. Never emit connection data."""
import datetime as dt
import fcntl
import hashlib
import json
import os
from pathlib import Path
import pwd
import stat
import subprocess
import sys

SERVICE = "tullyelly-experiences-dev"
PRIVATE = Path("/etc") / SERVICE
ROOT = Path("/opt/tullyelly-automation/experiences-dev")
PIN = "75684ac23bd0fbdcfa6913526f1b7af97bbf7d8b0f9d65f9108664f1fdd74f77"
PROOF = "619b89c077115cd36719ab652aae79d4232200d9cfb13ca286c8dc7ad178b065"


def require(ok):
    if not ok:
        raise RuntimeError("Check failed")


def protected(path, mode, gid=0):
    s = path.lstat()
    require(path.resolve() == path and stat.S_ISREG(s.st_mode) and s.st_nlink == 1)
    require((s.st_uid, s.st_gid, stat.S_IMODE(s.st_mode)) == (0, gid, mode))
    require(not os.listxattr(path))
    return s.st_ino


def disabled(raw, uid):
    p = json.loads(raw)
    require(p["version"] == 1 and p["environment"] == "development" and p["manifestSha"] == PIN)
    require(p["allowedUid"] == uid and p["actorId"] == "3139edc3-2957-4804-aabc-814070eab5d2")
    require(p["approvals"] == {} and all(p[k] is False for k in ("writeEnabled","readEnabled","developmentProofEnabled")))
    remaining = dt.datetime.fromisoformat(p["expiresAt"].replace("Z","+00:00")) - dt.datetime.now(dt.timezone.utc)
    require(dt.timedelta(0) < remaining <= dt.timedelta(days=90))


def verify_once(unchanged, service_run, proof):
    # A failed check or an interrupted proof cannot imply authority to reset.
    unchanged()
    service_run(["/usr/bin/python3", "-I", str(ROOT / "guard.py")])
    unchanged()
    service_run([str(ROOT / "node"), "--no-addons", "--disable-proto=throw", str(proof)])
    unchanged()


def main():
    require(os.geteuid() == 0 and sys.flags.isolated and sys.stdin.isatty() and len(sys.argv) == 2)
    uid = pwd.getpwnam("giannis").pw_uid
    require(os.environ.get("SUDO_UID") == str(uid))
    service = pwd.getpwnam(SERVICE)
    gid = service.pw_gid
    require(service.pw_shell == "/usr/sbin/nologin" and service.pw_uid not in (0, uid) and gid != 0)
    for path in (PRIVATE, *PRIVATE.parents, ROOT, *ROOT.parents):
        s = path.lstat()
        require(path.resolve() == path and stat.S_ISDIR(s.st_mode) and s.st_uid == 0 and not s.st_mode & 0o022)
    require(PRIVATE.stat().st_gid == gid and stat.S_IMODE(PRIVATE.stat().st_mode) == 0o750)
    lock = os.open(PRIVATE, os.O_RDONLY | os.O_DIRECTORY)
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    proof = Path(sys.argv[1])
    require(proof.parent == ROOT.parent)
    protected(proof, 0o444)
    require(hashlib.sha256(proof.read_bytes()).hexdigest() == PROOF)
    protected(ROOT / "manifest.json", 0o444)
    raw = (ROOT / "manifest.json").read_bytes()
    require(hashlib.sha256(raw).hexdigest() == PIN)
    manifest = json.loads(raw)
    for name, key, mode in [("node", "nodeSha", 0o555), ("guard.py", "guardSha", 0o444)]:
        protected(ROOT / name, mode)
        require(hashlib.sha256((ROOT / name).read_bytes()).hexdigest() == manifest[key])
    policy, secret = PRIVATE / "policy.json", PRIVATE / "secret.json"
    protected(policy, 0o640, gid)
    inode = protected(secret, 0o640, gid)
    original = policy.read_bytes()

    def unchanged():
        require(not os.path.lexists(Path("/usr/local/sbin") / SERVICE))
        require(not os.path.lexists(Path("/etc/sudoers.d") / SERVICE))
        protected(policy, 0o640, gid)
        require(protected(secret, 0o640, gid) == inode and original == policy.read_bytes())
        disabled(original, uid)

    def service_run(command):
        subprocess.run(command, user=service.pw_uid, group=gid, extra_groups=[], cwd="/",
                       env={"PATH":"/usr/bin:/bin","LANG":"C.UTF-8"}, stdin=subprocess.DEVNULL, check=True, timeout=90)

    verify_once(unchanged, service_run, proof)
    print("Existing group authentication verified. Host and operations remain disabled.")


if __name__ == "__main__":
    try:
        main()
    except (Exception, KeyboardInterrupt):
        sys.exit("Stopped. Leave access disabled. No credential changes. Do not reset or share credentials.")
