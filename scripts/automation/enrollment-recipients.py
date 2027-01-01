"""Read the public WU-1663 export only. Emit a SELECT with a nonsecret test packet."""
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import tempfile
import time

EXPORT = Path("/opt/tullyelly-automation/enrollment-143/recipients.json")
TARGETS = {"collections-dev", "collections-prod", "experiences-prod"}


def check(ok):
    if not ok:
        raise ValueError("Untrusted enrollment recipient")


def public_bytes():
    for parent in EXPORT.parents:
        state = parent.lstat()
        check(stat.S_ISDIR(state.st_mode) and state.st_uid == 0 and not state.st_mode & 0o022)
    with os.fdopen(os.open(EXPORT, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb") as stream:
        s = os.fstat(stream.fileno())
        check(stat.S_ISREG(s.st_mode) and s.st_uid == 0 and s.st_nlink == 1)
        check(stat.S_IMODE(s.st_mode) == 0o444 and 0 < s.st_size <= 16384)
        return stream.read(16385)


def inspect(target, item):
    check(target in TARGETS and set(item) == {"public", "fingerprint", "expires"})
    check(re.fullmatch("[a-f0-9]{1024,8192}", item["public"]))
    check(re.fullmatch("[A-F0-9]{40}", item["fingerprint"]))
    with tempfile.TemporaryDirectory() as home:
        output = subprocess.run(
            ["/usr/bin/gpg", "--homedir", home, "--batch", "--no-options",
             "--no-auto-key-retrieve", "--no-autostart", "--with-colons", "--show-keys"],
            input=bytes.fromhex(item["public"]), stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            check=True, timeout=10).stdout
    rows = [line.split(":") for line in output.decode("ascii").splitlines()]
    check([row[0] for row in rows if row[0] in ("pub","sub","sec","ssb")] == ["pub","sub"])
    check([r[9] for r in rows if r[0] == "uid"] == ["WU1663 " + target])
    keys = [r for r in rows if r[0] in ("pub","sub")]
    fingerprints = [r[9] for r in rows if r[0] == "fpr"]
    check(len(fingerprints) == 2 and fingerprints[0] == item["fingerprint"])
    check(all(r[2:4] == ["3072", "1"] and r[1] not in ("r", "e", "i", "d") for r in keys))
    check("e" in keys[1][11] and re.fullmatch("[A-F0-9]{16}", keys[1][4]))
    check(fingerprints[1].endswith(keys[1][4]))
    check(item["expires"] == min(int(r[6]) for r in keys))
    check(3600 < item["expires"] - time.time() <= 7 * 86400 + 60)
    return keys[1][4]


def query(raw):
    batch = json.loads(raw)
    check(set(batch) == TARGETS)
    check(raw == json.dumps(batch, sort_keys=True, separators=(",", ":")).encode() + b"\n")
    ids = {target: inspect(target,item) for target,item in batch.items()}
    check(len(set(ids.values())) == 3)
    check(len({item["fingerprint"] for item in batch.values()}) == 3)
    values = ",\n".join(
        f"('{target}','{item['public']}','{ids[target]}',{item['expires']})"
        for target,item in batch.items())
    return f"""WITH recipients(target,cert,key_id,expires) AS (VALUES {values})
SELECT current_setting('neon.branch_id') branch,current_database() db,
 '{hashlib.sha256(raw).hexdigest()}' manifest_sha256,
 count(*) recipients, bool_and(to_timestamp(expires)>clock_timestamp()+interval '1 hour'
 AND upper(auth.pgp_key_id(auth.pgp_pub_encrypt('WU1663 public format check',
 decode(cert,'hex'),'cipher-algo=aes256,compress-algo=0')))=key_id) compatible
FROM recipients;"""


if __name__ == "__main__":
    print(query(public_bytes()))
