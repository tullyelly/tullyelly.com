"""James only. One development recovery after 136. Never emit connection data."""
import datetime as dt
import tempfile
import resource
import getpass
import re
from contextlib import contextmanager
import warnings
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
PROOF = "6061643a37332325cc6ad6da7abb2d705e81c7795220811b73f64cb035652d5f"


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


# Only ciphertext and a one-time public key cross the owner interface.
WORKER = "3fce6cfaaa86a5672d616044f7e36d1a3409417048c80926bfe9ad2472f6f3be"
BASE = "d729fc0efb6b68caf46ebf9d44ea05fd66f2c300ca38a50fa4b735f77b89f92d"
GUARD = """DO $recovery$
BEGIN
 IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin' OR session_user<>current_user
 OR current_setting('neon.branch_id',true) IS DISTINCT FROM 'br-crimson-fog-ae22ws22'
 OR current_setting('transaction_isolation')<>'read committed'
 OR NOT has_function_privilege(current_user,'auth.pgp_pub_encrypt(text,bytea,text)','EXECUTE')
 OR current_setting('log_statement')<>'none'
 OR NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename='136_experiences_dev_login.sql'
  AND checksum='05e01c37f9daea1c59256c09acf4e8fc213e53f610a2ef1d69986cc3b2281b81'
  AND status='applied' AND checksum_algorithm='sha256' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR NOT EXISTS(SELECT FROM experiences_private.enrollment WHERE singleton AND NOT enabled
  AND login='experiences_runtime_dev' AND branch_id=current_setting('neon.branch_id')
  AND issued_at='2027-01-01 01:30:05.746746+00'::timestamptz AND expires_at>clock_timestamp())
 OR EXISTS(SELECT FROM dojo.audit_log WHERE request_id='WU-1662:dev:136:recovery')
 THEN RAISE EXCEPTION 'Stop. Wrong target, stale enrollment or recovery already recorded'; END IF;
END $recovery$;
"""


def statement(baseline, tag, public):
    require(hashlib.sha256(baseline).hexdigest() == BASE)
    require(re.fullmatch("[0-9a-f]{32}", tag))
    require(re.fullmatch("[0-9a-f]{1024,8192}", public))
    checks = baseline.decode()
    deadline = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(minutes=7)).isoformat()
    return """-- James only. One fresh development admin console. Discard the result on any error.
BEGIN ISOLATION LEVEL READ COMMITTED;
""" + checks + GUARD + f"""DO $replace$
DECLARE generated text;
BEGIN
 IF clock_timestamp()>='{deadline}'::timestamptz THEN
  RAISE EXCEPTION 'Owner session expired';
 END IF;
 BEGIN
  generated:=encode(auth.gen_random_bytes(32),'hex');
  PERFORM set_config('wu1662.envelope',encode(auth.pgp_pub_encrypt('{tag}:'||generated,
   decode('{public}','hex'),'cipher-algo=aes256,compress-algo=0'),'hex'),true);
  EXECUTE format('ALTER ROLE experiences_runtime_dev PASSWORD %L',generated);
 EXCEPTION WHEN OTHERS THEN
  RAISE EXCEPTION 'Credential replacement failed. Roll back and reconcile.';
 END;
 INSERT INTO dojo.audit_log(actor_user_id,action,feature_key,request_id,effect,meta)
 VALUES ('3139edc3-2957-4804-aabc-814070eab5d2','experiences.credential.replacement.v1',
 'experiences.credential.replacement.v1','WU-1662:dev:136:recovery','success',
 jsonb_build_object('enabled',false,'baseline',136,'host','pending'));
END $replace$;
""" + checks + """SELECT current_setting('wu1662.envelope') AS recovery_envelope;
COMMIT;
"""


def install_verified(directory, gid, data, prove, unchanged):
    require(0 < len(data) <= 2048)
    prove(data)
    unchanged()
    with tempfile.NamedTemporaryFile(dir=directory, delete=False) as f:
        tmp = Path(f.name)
        try:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
            os.fchown(f.fileno(), 0, gid)
            os.fchmod(f.fileno(), 0o640)
            protected(tmp, 0o640, gid)
            require(tmp.read_bytes() == data)
            unchanged()
            os.replace(tmp, directory / "secret.json")
        finally:
            tmp.unlink(missing_ok=True)


@contextmanager
def session_directory(group, directory=Path("/tmp/wu1662-replacement")):
    # Exclusive mkdir rejects stale files, symlinks and a concurrent session.
    directory.mkdir(mode=0o700)
    try:
        os.chown(directory, 0, group)
        os.chmod(directory, 0o750)
        yield directory
    finally:
        for name in ("01-replace.sql",):
            (directory / name).unlink(missing_ok=True)
        directory.rmdir()


def publish(directory, name, sql, group):
    path = directory / name
    with path.open("x") as out:
        out.write(sql)
        out.flush()
        os.fchown(out.fileno(), 0, group)
        os.fchmod(out.fileno(), 0o440)
    print("Run the entire file in your development admin console:", path, flush=True)


def exchange(worker, baseline, service, unchanged, install):
    require(worker.parent == ROOT.parent)
    protected(worker, 0o444)
    require(hashlib.sha256(worker.read_bytes()).hexdigest() == WORKER)
    require(hashlib.sha256(baseline).hexdigest() == BASE)
    group = pwd.getpwnam("giannis").pw_gid
    tag = os.urandom(16).hex()
    with session_directory(group) as directory:
        r, w = os.pipe()
        with os.fdopen(r, "rb") as receiver, os.fdopen(w, "wb") as sender, subprocess.Popen(
                ["/usr/bin/python3", "-I", "-B", str(worker), str(w)], pass_fds=(w,),
                user=service.pw_uid, group=service.pw_gid, extra_groups=[], cwd="/",
                env={"PATH":"/usr/bin:/bin", "LANG":"C.UTF-8"},
                stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as child:
            sender.close()
            public = child.stdout.readline(8194).decode().strip()
            unchanged()
            publish(directory, "01-replace.sql", statement(baseline, tag, public), group)
            print("Within seven minutes run the whole file. Only after successful COMMIT copy recovery_envelope.")
            warnings.simplefilter("error", getpass.GetPassWarning)
            value = getpass.getpass("Encrypted envelope (hidden): ").strip()
            require(re.fullmatch("[0-9a-f]{512,4096}", value))
            unchanged()
            result, _ = child.communicate((tag + " " + value + "\n").encode(), timeout=60)
            require(child.returncode == 0 and not result)
            unchanged()
            install(receiver.read(2049))


def recover(verify, authorize):
    try:
        verify()
    except subprocess.CalledProcessError as error:
        if error.returncode != 42 or error.cmd[0] != str(ROOT / "node"):
            raise
        authorize()
        verify()


def main():
    require(os.geteuid() == 0 and sys.flags.isolated and sys.stdin.isatty() and len(sys.argv) == 4)
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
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

    def service_run(command, data=b""):
        subprocess.run(command, user=service.pw_uid, group=gid, extra_groups=[], cwd="/",
                       env={"PATH":"/usr/bin:/bin","LANG":"C.UTF-8"}, input=data, check=True, timeout=90)

    def install(data):
        nonlocal inode
        command = [str(ROOT / "node"), "--no-addons", "--disable-proto=throw", str(proof), "--replacement"]
        install_verified(PRIVATE, gid, data, lambda payload: service_run(command, payload), unchanged)
        os.fsync(lock)
        inode = protected(secret, 0o640, gid)
        print("Verified candidate installed. Checking stored login.")

    checks = Path(sys.argv[3])
    require(checks.parent == Path("/root"))
    protected(checks, 0o400)
    recover(lambda: verify_once(unchanged, service_run, proof),
            lambda: exchange(Path(sys.argv[2]), checks.read_bytes(), service, unchanged, install))
    print("Existing group authentication verified. Host and operations remain disabled.")


if __name__ == "__main__":
    try:
        main()
    except (Exception, KeyboardInterrupt):
        sys.exit("Stopped. Leave access disabled. Roll back any open recovery transaction. Reconcile before retry.")
