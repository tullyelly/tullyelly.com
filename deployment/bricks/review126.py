"""Owner-only, fixed production manifest transition after 126. No credential access."""
import fcntl
import hashlib
import json
import os
from pathlib import Path
import stat
import sys
import tempfile

PINS = {
    "development": "eeffb9718da047031267d2d8eb2a90a80026dd26d5d64283597a1098f889d8d2",
    "production": "6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30",
}
PROFILES = {
    "bricks": (
        "/etc/tullyelly-automation/bricks.json",
        "c4d0f580244f7670c339937f457c0c7e53e52fc4797391a2337ebbcb0a418fdb",
        "17e5568ddf083a4b6a9aa2f865f30d21552af0d2b804cf2a3a5e9f874a507bd9",
        "cd643027c836b0cf7c6f81d86caeb990f3a2c2dfd680557f33ec9a556b5aa7f2",
        "e4087ecada909449666d5520ae6bb47c4ea7454fac1b92d4601cf6f5ad258b1c",
    ),
    "cardattack": (
        "/etc/tullyelly-cardattack/policy.json",
        "75da9773e583082fc9fbc85f2c96b1be5f956a4c2398e9d2b7902c5cbe855948",
        "6af80b8d634963a1d7002f464033b20dbe017dfb61d0da77014fb2ead4d81ea0",
        "e9839efaf87b5cb18bf0a652f52809b8533e708ea5b79eeb3797b698f947ae7f",
        "e94eb9f5605f2bc4d75ef5c3f8c2c6fd1fc7e90db5726cc922d67c0a6518e7b4",
    ),
}


def require(ok):
    if not ok:
        raise SystemExit("126 approval or protected file mismatch; stop and reconcile")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def candidate(domain, data):
    _, prior, lf, crlf, approved = PROFILES[domain]
    require(sha(data) in (prior, approved))
    manifest = json.loads(data)
    guard, = [f for f in manifest["functions"] if f["name"] == "issues_v1"]
    guard.update(bodySha=lf, bodyCrlfSha=crlf)
    manifest["definerPins"] = PINS
    result = (json.dumps(manifest, indent=2) + "\n").encode()
    require(sha(result) == approved)
    return result


def checked(path, mode=None):
    for parent in reversed(path.parents):
        info = parent.lstat()
        require(stat.S_ISDIR(info.st_mode) and info.st_uid == 0 and not info.st_mode & 0o022)
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_uid == 0 and info.st_nlink == 1)
    require(not info.st_mode & 0o022 and (mode is None or stat.S_IMODE(info.st_mode) == mode))
    require(not os.listxattr(path))
    return path.read_bytes()


def replace(path, mode, before, after):
    require(checked(path, mode) == before)
    if before == after:
        return
    info = path.lstat()
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        stage = Path(tmp.name)
        try:
            tmp.write(after)
            tmp.flush()
            os.fchown(tmp.fileno(), 0, info.st_gid)
            os.fchmod(tmp.fileno(), mode)
            os.fsync(tmp.fileno())
            require(checked(stage, mode) == after and checked(path, mode) == before)
            os.replace(stage, path)
        finally:
            stage.unlink(missing_ok=True)
    directory = os.open(path.parent, os.O_DIRECTORY)
    try:
        os.fsync(directory)
    finally:
        os.close(directory)
    require(checked(path, mode) == after)


def transition(domain):
    config, prior, _, _, approved = PROFILES[domain]
    root = Path("/opt/tullyelly-automation") / domain
    path = root / "manifest.json"
    data = checked(path, 0o444)
    updated = candidate(domain, data)
    manifest = json.loads(updated)
    for name, key in (("node", "nodeSha"), ("runner.cjs", "runnerSha"),
                      ("launcher.sh", "launcherSha"), ("guard.py", "guardSha"),
                      ("package-lock.json", "lockSha")):
        require(sha(checked(root / name)) == manifest[key])
    require(sha(checked(Path("/usr/local/sbin/tullyelly-" + domain))) == manifest["launcherSha"])
    policy = Path(config)
    original = checked(policy, 0o640)
    values = json.loads(original)
    require(values["environment"] == "production")
    old = values["manifestSha"]
    require(old == prior or (old == approved and data == updated))
    require(original.count(old.encode()) == 1)
    new = original.replace(old.encode(), approved.encode())
    require(json.loads(new) == dict(values, manifestSha=approved))
    return [(path, 0o444, data, updated), (policy, 0o640, original, new)]


if __name__ == "__main__":
    require(os.geteuid() == 0 and sys.flags.isolated and sys.argv[1:] == ["--approve-126"])
    require(Path(__file__).parent == Path("/root"))
    checked(Path(__file__))
    lock = os.open("/opt/tullyelly-automation", os.O_DIRECTORY | os.O_NOFOLLOW)
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    plans = [transition(domain) for domain in PROFILES]
    for plan in plans:
        for step in plan:
            replace(*step)
    for domain in PROFILES:
        require(all(old == new for _, _, old, new in transition(domain)))
    print("126 manifests verified. Operation readiness remains untested.")
