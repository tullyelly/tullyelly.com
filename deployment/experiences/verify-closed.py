"""Owner-only diagnostic. Execute only the pinned bundle as each isolated service."""
import hashlib
import os
from pathlib import Path
import pwd
import resource
import stat
import subprocess
import sys
import tempfile

ROOT = Path("/opt/tullyelly-automation")
NODE = ROOT / "experiences-dev/node"
BUNDLES = {'144': '74e58157ad87308615f12896786e9680d989e1a6a6ee4b4ca4c7f43304ed90fb', '145': 'f66053bc77bef7c10dbedba0423c2abb1da2c812e676bb05ace99e5a21fb01fe'}
TARGETS = ("collections-dev", "experiences-dev", "collections-prod", "experiences-prod")


def check(ok):
    if not ok:
        raise ValueError("Verification stopped")


def main():
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    os.umask(0o077)
    check(sys.flags.isolated and len(sys.argv) == 3 and sys.argv[2] in BUNDLES)
    for directory in NODE.parents:
        s = directory.lstat()
        check(stat.S_ISDIR(s.st_mode) and s.st_uid == 0 and not s.st_mode & 0o022)
    s = NODE.lstat()
    check(stat.S_ISREG(s.st_mode) and s.st_uid == s.st_gid == 0 and stat.S_IMODE(s.st_mode) == 0o555)
    check(hashlib.sha256(NODE.read_bytes()).hexdigest() == "fd04c01498102c8c11a57e727e16c3fa389d522af541ec98604d0b3fc8cd75da")
    code = sys.stdin.buffer.read(1500000)
    check(hashlib.sha256(code).hexdigest() == BUNDLES[sys.argv[2]])
    users = [pwd.getpwnam("tullyelly-" + target) for target in TARGETS]
    check(len(set(u.pw_uid for u in users)) == len(set(u.pw_gid for u in users)) == 4)
    for u in users:
        check(0 < u.pw_uid < 1000 and 0 < u.pw_gid < 1000 and u.pw_shell == "/usr/sbin/nologin")
        check(os.getgrouplist(u.pw_name, u.pw_gid) == [u.pw_gid])
    if sys.argv[1] == "--check":
        print("Public proof, runtime and account checks passed.")
        return
    check(sys.argv[1] == "--verify" and os.geteuid() == 0)
    check(os.environ.get("SUDO_UID") == str(pwd.getpwnam("giannis").pw_uid))
    with tempfile.NamedTemporaryFile(dir=ROOT, suffix=".cjs", prefix=".closed-proof-") as src:
        src.write(code)
        src.flush()
        os.fchmod(src.fileno(), 0o444)
        for u in users:
            print("Checking " + u.pw_name, flush=True)
            result = subprocess.run([str(NODE),"--no-addons","--disable-proto=throw",src.name],
                           cwd="/", user=u.pw_uid, group=u.pw_gid, extra_groups=[],
                           stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                           env={"PATH":"/usr/bin:/bin","LANG":"C.UTF-8"}, check=True, timeout=65)
            check(result.stdout == ("LOGIN" + sys.argv[2] + "_OK\n").encode("ascii"))
    if sys.argv[2] == "145":
        print("All 18 readiness checks denied as expected. Writers remain disabled.")
    else:
        print("Four logins verified. Writers remain disabled.")


if __name__ == "__main__":
    try:
        main()
    except (Exception, KeyboardInterrupt):
        sys.exit("Stop. Verification incomplete. Do not rotate credentials or replay SQL.")
