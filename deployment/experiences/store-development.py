"""James only, after 130 verification and separate group approval. Never connects or enables access."""
import datetime as dt
import getpass
import hashlib
import json
import os
from pathlib import Path
import pwd
import stat
import sys
import tempfile
import warnings

OPERATIONS = ["card.lcs.save.v1", "experience.postal.save.v1"]
ROOT = Path("/opt/tullyelly-automation/experiences-dev")
PRIVATE = Path("/etc/tullyelly-experiences-dev")


def require(ok):
    if not ok:
        raise SystemExit("Development enrollment check failed. Stop and reconcile.")


def check(path, mode, gid):
    info = path.lstat()
    require(path.resolve() == path and info.st_uid == 0 and info.st_gid == gid)
    require(stat.S_IMODE(info.st_mode) == mode and not os.listxattr(path))
    if stat.S_ISREG(info.st_mode):
        require(info.st_nlink == 1)
    else:
        require(stat.S_ISDIR(info.st_mode) and path == PRIVATE)


def validate_policy(policy, uid, digest):
    require(policy["approvals"] == {})
    require(policy["manifestSha"] == digest and policy["environment"] == "development")
    require(policy["allowedUid"] == uid and policy["actorId"] == "3139edc3-2957-4804-aabc-814070eab5d2")
    require(all(policy[k] is False for k in ("developmentProofEnabled", "writeEnabled", "readEnabled")))
    deadline = dt.datetime.fromisoformat(policy["expiresAt"].replace("Z", "+00:00"))
    require(dt.timedelta(0) < deadline - dt.datetime.now(dt.timezone.utc) <= dt.timedelta(days=90))


def store(directory, gid, host, password):
    require(16 <= len(password) <= 1024 and password.isprintable() and password.strip() == password)
    payload = dict(host=host, user="experiences_runtime_dev", database="tullyelly_db", port=5432, password=password)
    with tempfile.NamedTemporaryFile(dir=directory, mode="w") as f:
        json.dump(payload, f)
        f.flush()
        os.fsync(f.fileno())
        os.fchown(f.fileno(), 0, gid)
        os.fchmod(f.fileno(), 0o640)
        check(Path(f.name), 0o640, gid)
        # Atomic create only. An existing credential must never be replaced.
        os.link(f.name, directory / "secret.json")


def already_stored(directory, gid):
    path = directory / "secret.json"
    if not os.path.lexists(path):
        return False
    check(path, 0o640, gid)
    return True


def main():
    require(os.geteuid() == 0 and sys.flags.isolated and len(sys.argv) == 1 and sys.stdin.isatty())
    script = Path(__file__)
    require(script.parent == Path("/root"))
    check(script, 0o700, 0)
    uid = pwd.getpwnam("giannis").pw_uid
    require(os.environ.get("SUDO_UID") == str(uid))
    service = pwd.getpwnam("tullyelly-experiences-dev")
    require(service.pw_shell == "/usr/sbin/nologin" and service.pw_uid not in (0, uid))
    require(service.pw_gid != 0)
    for path in (ROOT, *ROOT.parents, *PRIVATE.parents):
        info = path.lstat()
        require(stat.S_ISDIR(info.st_mode) and info.st_uid == 0 and not info.st_mode & 0o022)
    check(PRIVATE, 0o750, service.pw_gid)
    check(PRIVATE / "policy.json", 0o640, service.pw_gid)
    check(ROOT / "manifest.json", 0o444, 0)
    data = (ROOT / "manifest.json").read_bytes()
    require(hashlib.sha256(data).hexdigest() == "076fc9e3f49608fad94305c78507fd811958d44f570c379e9f66577ad310f88c")
    manifest = json.loads(data)
    require(manifest["domain"] == "experiences-dev" and manifest["operations"] == OPERATIONS)
    require(manifest["groupVersion"] == 1 and set(manifest["hostPins"]) == {"development"})
    pins = json.loads(data)["hostPins"]["development"]
    for path in ("/usr/local/sbin/tullyelly-experiences-dev", "/etc/sudoers.d/tullyelly-experiences-dev"):
        require(not os.path.lexists(path))
    policy = (PRIVATE / "policy.json").read_bytes()
    validate_policy(json.loads(policy), uid, hashlib.sha256(data).hexdigest())
    if already_stored(PRIVATE, service.pw_gid):
        print("Protected file already present. No change made. Authentication remains unverified.")
        return
    warnings.simplefilter("error", getpass.GetPassWarning)
    host = getpass.getpass("Development hostname only (hidden): ").strip()
    require(hashlib.sha256(host.encode()).hexdigest() in pins)
    print("Development host verified. In Neon development (br-crimson-fog-ae22ws22), use only experiences_runtime_dev.")
    print("If you already set its private password, reuse it. Otherwise reset this group role once now in Neon.")
    value = getpass.getpass("New private development password (hidden): ")
    require(value == getpass.getpass("Repeat password (hidden): "))
    require((PRIVATE / "policy.json").read_bytes() == policy)
    store(PRIVATE, service.pw_gid, host, value)
    check(PRIVATE / "secret.json", 0o640, service.pw_gid)
    print("Development secret stored. No connection attempted. Access stays disabled.")


if __name__ == "__main__":
    try:
        main()
    except (Exception, KeyboardInterrupt):
        sys.exit("Stopped. Check the protected installation before retrying.")
