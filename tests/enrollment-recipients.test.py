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
