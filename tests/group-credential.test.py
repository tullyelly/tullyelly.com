"""Offline only. Use a generated fixture, no host policy or real credential."""
import datetime as dt
import json
from pathlib import Path
import runpy
import tempfile
import unittest
from unittest.mock import patch

module = runpy.run_path("deployment/experiences/store-development.py")


class PrivateSetup(unittest.TestCase):
    def test_disabled_only(self):
        now = dt.datetime.now(dt.timezone.utc)
        policy = dict(manifestSha="fixture", approvals={}, environment="development",
                      allowedUid=1000, actorId="3139edc3-2957-4804-aabc-814070eab5d2",
                      readEnabled=False, writeEnabled=False, developmentProofEnabled=False,
                      expiresAt=(now + dt.timedelta(days=1)).isoformat())
        validate = module["validate_policy"]
        validate(policy, 1000, "fixture")
        for change in [dict(approvals={"unknown":"x"}), dict(environment="production"), dict(readEnabled=True), dict(writeEnabled=True),
                       dict(developmentProofEnabled=True), dict(manifestSha="unknown"), dict(allowedUid=0),
                       dict(expiresAt=now.isoformat()), dict(expiresAt=(now + dt.timedelta(days=91)).isoformat())]:
            with self.assertRaises(SystemExit):
                validate({**policy, **change}, 1000, "fixture")

    def test_resume_without_opening_secret(self):
        exists = module["already_stored"]
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            self.assertFalse(exists(directory, 900))
            secret = directory / "secret.json"
            secret.symlink_to(directory / "missing")
            with self.assertRaises(SystemExit):
                exists(directory, 900)
            secret.unlink()
            secret.touch()
            with patch.dict(exists.__globals__, check=lambda *args: None), patch("builtins.open", side_effect=AssertionError):
                self.assertTrue(exists(directory, 900))

    def test_create_only(self):
        store = module["store"]
        with tempfile.TemporaryDirectory() as tmp, patch("os.fchown"), patch.dict(store.__globals__, check=lambda *args: None):
            directory = Path(tmp)
            with self.assertRaises(SystemExit):
                store(directory, 900, "fixture.invalid", "short")
            store(directory, 900, "fixture.invalid", "x" * 32)
            dest = directory / "secret.json"
            before = dest.read_bytes()
            self.assertEqual(json.loads(before)["user"], "experiences_runtime_dev")
            self.assertEqual(dest.stat().st_mode & 0o777, 0o640)
            with self.assertRaises(FileExistsError):
                store(directory, 900, "fixture.invalid", "y" * 32)
            self.assertEqual(before, dest.read_bytes())
            self.assertEqual(list(directory.iterdir()), [dest])


if __name__ == "__main__":
    unittest.main()
