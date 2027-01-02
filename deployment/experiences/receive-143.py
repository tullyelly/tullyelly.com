"""Owner-only receipt of 143 packets. The pinned launcher prepends the recipient helpers."""
import getpass
import warnings
import hmac

DEST = Path("/var/lib/tullyelly-staged-143")
MANIFEST = "24ec5449188a4cc5ecf24c499c460c195938fd98a16972ac2fa8ab68508312c8"
PINS = {
    "collections_runtime_dev": "0ba2cefa87b95701c7b20addc048ddcfb1d38c5bca61e46914df25418b6d70b5",
    "collections_runtime_prod": "6b13766fb55cfc9cf9aae0be09a14aee421299bd514d4e12657d3177162e3044",
    "experiences_runtime_prod": "bf3641dc499f59487d53f2386be2715972dfa5e37130efb26b778cc4881d3dcc"
}
BRANCH = {"dev": "br-crimson-fog-ae22ws22", "prod": "br-withered-snow-aea0yck6"}


def packets(env, line):
    clients = sorted(name for name in PINS if name.endswith("_" + env))
    parts = line.strip().split(".")
    require(len(clients) == len(parts))
    result = {}
    for client, part in zip(clients, parts):
        require(re.fullmatch("[0-9a-f]{800,3000}", part))
        data = bytes.fromhex(part)
        require(hashlib.sha256(data).hexdigest() == PINS[client])
        result[client] = data
    return result


def unseal(client, data):
    group, env = client.split("_runtime_")
    home = PRIVATE / (group + "-" + env)
    directory(home, 0o700)
    try:
        raw = invoke(["/usr/bin/gpg", "--homedir", str(home), "--no-options", "--batch",
                      "--no-tty", "--no-auto-key-retrieve", "--max-output", "256", "--decrypt"], data)
        prefix = ("143:" + BRANCH[env] + ":" + client + ":").encode()
        require(raw.startswith(prefix) and re.fullmatch(b"[a-f0-9]{64}", raw[len(prefix):]))
        return raw[len(prefix):]
    finally:
        invoke(["/usr/bin/gpgconf", "--homedir", str(home), "--kill", "gpg-agent"])


def stage(values):
    require(set(values) == set(PINS) and len(set(values.values())) == 3)
    if not os.path.lexists(DEST):
        with tempfile.TemporaryDirectory(dir=DEST.parent, prefix=".delivery143-") as temp:
            new = Path(temp) / "batch"
            new.mkdir(mode=0o700)
            for client, value in values.items():
                with os.fdopen(os.open(new / client, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "wb") as out:
                    out.write(value)
                    out.flush()
                    os.fsync(out.fileno())
            new.rename(DEST)
    directory(DEST, 0o700)
    require(set(p.name for p in DEST.iterdir()) == set(PINS))
    for client, value in values.items():
        path = DEST / client
        info = path.lstat()
        require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and info.st_uid == info.st_gid == 0)
        require(stat.S_IMODE(info.st_mode) == 0o600 and info.st_size == 64 and not os.listxattr(path))
        require(hmac.compare_digest(path.read_bytes(), value))


def receive():
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    os.umask(0o077)
    warnings.simplefilter("error", getpass.GetPassWarning)
    require(os.geteuid() == 0 and sys.stdin.isatty())
    require(os.environ.get("SUDO_UID") == str(pwd.getpwnam("giannis").pw_uid))
    preflight()
    with GuardLock():
        directory(PUBLIC)
        manifest = public_file(PUBLIC / "recipients.json")
        require(hashlib.sha256(manifest).hexdigest() == MANIFEST and batch(PRIVATE, False) == manifest)
        incoming = {}
        for env in ("dev", "prod"):
            incoming.update(packets(env, getpass.getpass("Paste " + env + " encrypted cell and press Enter: ")))
        stage({client: unseal(client, data) for client, data in incoming.items()})
    print("Three credentials staged and verified. No login or writer enabled.")


if __name__ == "__main__":
    try:
        receive()
    except (Exception, KeyboardInterrupt):
        sys.exit("Stop. Delivery incomplete. Preserve keys and database state.")
