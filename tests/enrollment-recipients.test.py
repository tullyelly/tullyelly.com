"""Offline disposable recipients only. No host staging or database connections."""
from pathlib import Path
import json
import os
import runpy
import tempfile
import unittest
from unittest.mock import patch

module = runpy.run_path("deployment/experiences/prepare-recipients.py")
functions = module["prepare"].__globals__


class RecipientTests(unittest.TestCase):
    def setUp(self):
        space = tempfile.TemporaryDirectory(prefix="wu143-test-", dir="/tmp")
        self.addCleanup(space.cleanup)
        self.root = Path(space.name)
        self.public = self.root / "exports"
        self.private = self.root / "private"
        override = patch.dict(functions, ROOT=self.root, PRIVATE=self.private,
                              PUBLIC=self.public, directory=self.check_directory, public_file=lambda path:path.read_bytes())
        override.start()
        self.addCleanup(override.stop)

    def check_directory(self, path, mode):
        self.assertTrue(path.is_relative_to(self.root))
        self.assertEqual(path.resolve(), path)
        self.assertEqual(path.stat().st_uid, os.getuid())
        self.assertEqual(path.stat().st_mode & 0o777, mode)

    def test_wrong_caller_cannot_stage(self):
        with self.assertRaises(ValueError):
            module["main"]()
        self.assertFalse(self.private.exists())

    def test_never_recreate_if_public_only(self):
        self.public.mkdir()
        with self.assertRaises(ValueError):
            module["prepare"]()
        self.assertFalse(self.private.exists())

    def test_duplicate_recipients_fail_before_publication(self):
        with patch.dict(functions, verify_key=lambda *args: {"fingerprint":"same","public":"same"}):
            with self.assertRaises(ValueError):
                module["prepare"]()
        self.assertFalse(self.public.exists())
        self.assertFalse(self.private.exists())

    def test_incomplete_private_set_preserved(self):
        self.private.mkdir(mode=0o700)
        marker = self.private / "other"
        marker.touch()
        with self.assertRaises(ValueError):
            module["prepare"]()
        self.assertTrue(marker.exists())
        self.assertFalse(self.public.exists())

    def test_delivery(self):
        import hashlib
        import subprocess
        ns = {"__name__": "fixture"}
        source = Path("deployment/experiences/prepare-recipients.py").read_text().split("if __name__ ==")[0]
        exec(source + Path("deployment/experiences/receive-143.py").read_text(), ns)
        ns.update(PRIVATE=self.private, DEST=self.root/"stage", directory=self.check_directory)
        self.private.mkdir(mode=0o700)
        manifest = json.loads(module["batch"](self.private, True))
        payloads = {}
        secrets = {}
        for client in ns["PINS"]:
            group, env = client.split("_runtime_")
            target = group + "-" + env
            secrets[client] = os.urandom(32).hex().encode()
            data = ("143:" + ns["BRANCH"][env] + ":" + client + ":").encode() + secrets[client]
            payloads[client] = subprocess.check_output([
                "/usr/bin/gpg","--homedir",str(self.private/target),"--batch","--trust-model","always",
                "--recipient",manifest[target]["fingerprint"],"--encrypt"],input=data)
        ns["PINS"] = {k: hashlib.sha256(v).hexdigest() for k,v in payloads.items()}
        lines = {env: ".".join(payloads[k].hex() for k in sorted(payloads) if k.endswith(env))
                 for env in ("dev","prod")}
        for line in (lines["dev"], ".".join(reversed(lines["prod"].split("."))),lines["prod"][:-2]):
            with self.assertRaises(ValueError):
                ns["packets"]("prod",line)
        received = {k:ns["unseal"](k,v) for env,line in lines.items()
                    for k,v in ns["packets"](env,line).items()}
        self.assertTrue(received == secrets)
        # Fixture files belong to the test user. Production requires root.
        with patch.object(Path, "lstat", autospec=True, side_effect=lambda p: os.stat_result(
                (*os.lstat(p)[:4],0,0,*os.lstat(p)[6:]))):
            ns["stage"](received)
            ns["stage"](received)
            path = ns["DEST"] / "collections_runtime_dev"
            path.write_bytes(b"0"*64)
            with self.assertRaises(ValueError):
                ns["stage"](received)
            self.assertTrue(path.read_bytes() == b"0"*64)

    def test_temporary_roundtrip(self):
        # Exercise GPG itself with random throwaway bytes and no real credential.
        with patch("builtins.print"):
            module["prepare"]()
            manifest = self.public / "recipients.json"
            original = manifest.read_bytes()
            records = json.loads(original)
            query = runpy.run_path("scripts/automation/enrollment-recipients.py")["query"]
            self.assertIn("auth.pgp_key_id", query(original))
            with self.assertRaises(ValueError):
                query(b"{}\n")
            self.assertEqual(set(records), {"collections-dev","collections-prod","experiences-prod"})
            for record in records.values():
                self.assertEqual(set(record), {"fingerprint","expires","public"})
                self.assertEqual(len(record["fingerprint"]),40)
            self.assertEqual(len({r["public"] for r in records.values()}),3)
            module["prepare"]()
            self.assertEqual(original,manifest.read_bytes())
            manifest.chmod(0o600)
            manifest.write_bytes(b"tampered")
            with patch.dict(functions,public_file=lambda path:path.read_bytes()):
                with self.assertRaises(ValueError):
                    module["prepare"]()
            self.assertEqual(manifest.read_bytes(),b"tampered")


if __name__ == "__main__":
    if os.geteuid() == 0:
        raise SystemExit("Run fixtures as a regular user.")
    unittest.main()
