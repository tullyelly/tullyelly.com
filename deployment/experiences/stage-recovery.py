"""Single owner invocation. Only execute the reviewed bytes from protected copies."""
import contextlib
import hashlib
import os
from pathlib import Path
import pwd
import stat
import subprocess
import sys
import tempfile

PUBLIC = Path("/opt/tullyelly-automation")


def checked_bytes(path, digest, uid):
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as source:
        info = os.fstat(fd)
        if not stat.S_ISREG(info.st_mode) or info.st_uid != uid or info.st_mode & 0o022:
            raise ValueError("Untrusted input")
        data = source.read(2_000_001)
        if len(data) > 2_000_000 or hashlib.sha256(data).hexdigest() != digest:
            raise ValueError("Changed input")
        return data


def stage(stack, directory, suffix, mode, data):
    temp = stack.enter_context(tempfile.NamedTemporaryFile(dir=directory, suffix=suffix))
    temp.write(data)
    temp.flush()
    os.fchmod(temp.fileno(), mode)
    return temp.name


def main(args):
    uid = pwd.getpwnam("giannis").pw_uid
    if (len(args) != 8 or os.geteuid() != 0 or not sys.flags.isolated or
            os.environ.get("SUDO_UID") != str(uid) or not sys.stdin.isatty()):
        sys.exit("Owner terminal required.")
    for parent in (PUBLIC, *PUBLIC.parents, Path("/root")):
        s = parent.lstat()
        if parent.resolve() != parent or not stat.S_ISDIR(s.st_mode) or s.st_uid or s.st_mode & 0o022:
            sys.exit("Untrusted staging directory.")
    data = [checked_bytes(path, digest, uid) for path, digest in zip(args[::2], args[1::2])]
    with contextlib.ExitStack() as stack:
        files = [
            stage(stack, "/root", ".py", 0o700, data[0]),
            stage(stack, PUBLIC, ".cjs", 0o444, data[1]),
            stage(stack, PUBLIC, ".py", 0o444, data[2]),
            stage(stack, "/root", ".sql", 0o400, data[3]),
        ]
        result = subprocess.run(["/usr/bin/python3", "-I", "-B", *files], cwd="/")
        sys.exit(result.returncode)


if __name__ == "__main__":
    main(sys.argv[1:])
