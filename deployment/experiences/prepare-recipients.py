"""Owner-only temporary public recipients. No database, network or service setup."""
import fcntl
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
import time

ROOT = Path("/opt/tullyelly-automation")
PRIVATE = Path("/var/lib/tullyelly-enrollment-143")
PUBLIC = ROOT / "enrollment-143"
TARGETS = ("collections-dev", "collections-prod", "experiences-prod")
PILOT = "75684ac23bd0fbdcfa6913526f1b7af97bbf7d8b0f9d65f9108664f1fdd74f77"
ENV = {"PATH": "/usr/bin:/bin", "LC_ALL": "C", "HOME": "/root"}


def require(ok):
    if not ok:
        raise ValueError("Unexpected host or recipient state")


def directory(path, mode=None):
    info = path.lstat()
    require(path.resolve(strict=True) == path and stat.S_ISDIR(info.st_mode))
    require(info.st_uid == info.st_gid == 0 and not info.st_mode & 0o022)
    if mode is not None:
        require(stat.S_IMODE(info.st_mode) == mode)
    require(not any(key.startswith("system.posix_acl_") for key in os.listxattr(path)))


def public_file(path):
    s = path.lstat()
    require(path.resolve(strict=True) == path and stat.S_ISREG(s.st_mode))
    require(s.st_uid == 0 and s.st_nlink == 1 and not s.st_mode & 0o022)
    require(0 < s.st_size <= 16384)
    return path.read_bytes()


def preflight():
    for parent in (Path("/"), Path("/var"), PRIVATE.parent, ROOT.parent, ROOT, ROOT / "experiences-dev"):
        directory(parent)
    require(hashlib.sha256(public_file(ROOT / "experiences-dev/manifest.json")).hexdigest() == PILOT)
    for tool in ("gpg", "gpgconf", "gpg-agent"):
        path = Path("/usr/bin") / tool
        s = path.lstat()
        require(stat.S_ISREG(s.st_mode) and not s.st_uid and not s.st_mode & 0o022 and os.access(path, os.X_OK))
    require(not os.path.lexists(PUBLIC) or os.path.lexists(PRIVATE))


def invoke(args, data=b""):
    return subprocess.run(args, input=data, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                          env=ENV, cwd="/", check=True, timeout=120).stdout


def verify_key(home, target, create):
    require(target in TARGETS and home.name == target)
    directory(home, 0o700)
    label = "WU1663 " + target

    def gpg(*args, data=b""):
        return invoke(["/usr/bin/gpg", "--homedir", str(home), "--no-options", "--batch",
                       "--no-tty", "--pinentry-mode", "loopback", "--no-auto-key-retrieve", *args], data)

    def listing():
        return [line.split(":") for line in gpg("--with-colons", "--list-keys").decode("ascii").splitlines()]

    try:
        if create:
            gpg("--passphrase", "", "--quick-gen-key", label, "rsa3072", "cert", "7d")
        rows = listing()
        fingerprints = [r[9] for r in rows if r[0] == "fpr"]
        require(fingerprints and re.fullmatch("[0-9A-F]{40}", fingerprints[0]))
        primary = fingerprints[0]
        if create:
            gpg("--passphrase", "", "--quick-add-key", primary, "rsa3072", "encr", "7d")
            rows = listing()
        require([r[9] for r in rows if r[0] == "uid"] == [label])
        keys = [r for r in rows if r[0] in ("pub", "sub")]
        require([r[0] for r in keys] == ["pub", "sub"] and "e" in keys[1][11])
        for row in keys:
            require(row[1] not in ("r", "e", "d", "i") and row[2:4] == ["3072", "1"])
            require(3600 < int(row[6]) - time.time() <= 7 * 86400 + 60)
        sample = os.urandom(32)
        encrypted = gpg("--trust-model", "always", "--recipient", primary, "--encrypt", data=sample)
        require(gpg("--max-output", "64", "--decrypt", data=encrypted) == sample)
        cert = gpg("--export", primary)
        require(512 <= len(cert) <= 4096)
        return {"fingerprint": primary, "expires": min(int(r[6]) for r in keys), "public": cert.hex()}
    finally:
        invoke(["/usr/bin/gpgconf", "--homedir", str(home), "--kill", "gpg-agent"])


def batch(root, create):
    directory(root, 0o700)
    if not create:
        require(sorted(p.name for p in root.iterdir()) == sorted(TARGETS))
    records = {}
    for target in TARGETS:
        home = root / target
        if create:
            home.mkdir(mode=0o700)
        records[target] = verify_key(home, target, create)
    for field in ("fingerprint", "public"):
        require(len({v[field] for v in records.values()}) == len(TARGETS))
    return json.dumps(records, sort_keys=True, separators=(",", ":")).encode() + b"\n"


def prepare():
    # A published batch is immutable. Never rotate on retry or replace a partial batch.
    if not os.path.lexists(PRIVATE):
        require(not os.path.lexists(PUBLIC))
        with tempfile.TemporaryDirectory(prefix=".wu143-", dir=PRIVATE.parent) as directory_name:
            fresh = Path(directory_name) / "batch"
            fresh.mkdir(mode=0o700)
            batch(fresh, True)
            require(not os.path.lexists(PRIVATE))
            fresh.rename(PRIVATE)
    result = batch(PRIVATE, False)
    if not os.path.lexists(PUBLIC):
        with tempfile.TemporaryDirectory(prefix=".wu143-", dir=ROOT) as directory_name:
            fresh = Path(directory_name) / "batch"
            fresh.mkdir(mode=0o700)
            output = fresh / "recipients.json"
            with output.open("xb") as stream:
                stream.write(result)
                stream.flush()
                os.fsync(stream.fileno())
            output.chmod(0o444)
            fresh.chmod(0o755)
            require(not os.path.lexists(PUBLIC))
            fresh.rename(PUBLIC)
    directory(PUBLIC, 0o755)
    require(public_file(PUBLIC / "recipients.json") == result)
    print("Three public recipients verified. No database changes.")


def main():
    os.umask(0o077)
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    require(sys.flags.isolated and sys.dont_write_bytecode and len(sys.argv) == 2)
    if sys.argv[1] == "--check":
        preflight()
        print("Host paths and pilot manifest verified.")
        return
    require(sys.argv[1] == "--prepare" and os.geteuid() == 0 and sys.stdin.isatty())
    require(os.environ.get("SUDO_UID") == str(pwd.getpwnam("giannis").pw_uid))
    preflight()
    with GuardLock():
        prepare()


class GuardLock:
    def __enter__(self):
        self.fd = os.open(ROOT, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        fcntl.flock(self.fd, fcntl.LOCK_EX | fcntl.LOCK_NB)

    def __exit__(self, *args):
        os.close(self.fd)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        sys.exit("Stop. Recipient staging incomplete. Preserve existing keys and reconcile.")
