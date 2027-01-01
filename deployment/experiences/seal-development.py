"""Isolated service only. Return a public key and a transaction-sealed response on private pipes."""
import ctypes as c
import hashlib
import json
import os
from pathlib import Path
import pwd
import re
import resource
import select
import subprocess
import sys
import tempfile
import time

PIN = "75684ac23bd0fbdcfa6913526f1b7af97bbf7d8b0f9d65f9108664f1fdd74f77"
ROLE = "experiences_runtime_dev"
SERVICE = "tullyelly-experiences-dev"


def require(ok):
    if not ok:
        raise ValueError("Invalid recovery context")


def verifier(home, value):
    # libpq needs a PGconn object. Use an empty private Unix socket directory,
    # never a network endpoint, and specify SCRAM so libpq needs no SQL query.
    pq = c.CDLL("libpq.so.5")
    pq.PQconnectStart.restype = pq.PQencryptPasswordConn.restype = c.c_void_p
    conn = c.c_void_p(pq.PQconnectStart(f"host={home} passfile={home}/absent".encode()))
    require(conn.value)
    try:
        ptr = c.c_void_p(pq.PQencryptPasswordConn(conn, value, ROLE.encode(), b"scram-sha-256"))
        require(ptr.value)
        try:
            data = c.string_at(ptr)
            require(data.startswith(b"SCRAM-SHA-256$") and len(data) < 512)
            return data
        finally:
            pq.PQfreemem(ptr)
    finally:
        pq.PQfinish(conn)


def gpg(home, *args, data=b""):
    return subprocess.run(["/usr/bin/gpg", "--no-options", "--homedir", home, "--batch",
                           "--no-tty", "--pinentry-mode", "loopback", *args],
                          input=data, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                          check=True, timeout=45).stdout


def public_key(home):
    gpg(home, "--passphrase", "", "--quick-gen-key", "WU1662 development", "rsa3072", "cert", "1d")
    fp = next(line.split(":")[9] for line in gpg(home, "--with-colons", "--list-keys").decode().splitlines()
              if line.startswith("fpr:"))
    gpg(home, "--passphrase", "", "--quick-add-key", fp, "rsa3072", "encr", "1d")
    return gpg(home, "--export", fp)


def seal(home, tag, ciphertext, read_value):
    require(re.fullmatch(rb"[a-f0-9]{32}", tag))
    require(256 <= len(ciphertext) <= 2048)
    challenge = gpg(home, "--max-output", "160", "--decrypt", data=ciphertext)
    require(re.fullmatch(tag + rb":[a-f0-9]{64}", challenge))
    key = challenge.split(b":")[1]
    wrapped = verifier(home, read_value())
    return gpg(home, "--no-symkey-cache", "--passphrase-fd", "0", "--cipher-algo", "AES256",
               "--s2k-digest-algo", "SHA256", "--compress-algo", "none", "--output", "-", "--symmetric",
               data=key + b"\n" + wrapped)


def stored():
    raw = Path("/opt/tullyelly-automation/experiences-dev/manifest.json").read_bytes()
    require(hashlib.sha256(raw).hexdigest() == PIN)
    record = json.loads(Path("/etc/tullyelly-experiences-dev/secret.json").read_bytes())
    require(record["user"] == ROLE and record["database"] == "tullyelly_db" and record["port"] == 5432)
    require(hashlib.sha256(record["host"].encode()).hexdigest() in json.loads(raw)["hostPins"]["development"])
    value = record["password"].encode()
    require(16 <= len(value) <= 4096 and b"\0" not in value)
    return value


def main():
    require(sys.flags.isolated and len(sys.argv) == 1 and not sys.stdin.isatty() and not sys.stdout.isatty())
    require(os.geteuid() != 0 and pwd.getpwuid(os.geteuid()).pw_name == SERVICE)
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    os.umask(0o077)
    with tempfile.TemporaryDirectory(dir="/dev/shm") as home:
        try:
            print(public_key(home).hex(), flush=True)
            start = time.monotonic()
            require(select.select([sys.stdin], [], [], 480)[0])
            tag, challenge = sys.stdin.buffer.readline(4200).strip().split()
            require(time.monotonic() - start < 480)
            print(seal(home, tag, bytes.fromhex(challenge.decode()), stored).hex(), flush=True)
        finally:
            subprocess.run(["/usr/bin/gpgconf", "--homedir", home, "--kill", "gpg-agent"],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=10)


if __name__ == "__main__":
    try:
        main()
    except (KeyboardInterrupt, Exception):
        sys.exit(1)
