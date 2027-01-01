"""Offline simulations only. No installed files, service login or Neon calls."""
import datetime as dt
import json
from pathlib import Path
import runpy
import tempfile
import unittest
from unittest.mock import Mock, patch

module = runpy.run_path("deployment/experiences/rebind-development.py")


class Rebind(unittest.TestCase):
    def test_disabled_policy(self):
        now = dt.datetime.now(dt.timezone.utc)
        policy = dict(version=1, manifestSha=module["PIN"], environment="development", allowedUid=1000,
                      actorId="3139edc3-2957-4804-aabc-814070eab5d2", approvals={}, readEnabled=False,
                      writeEnabled=False, developmentProofEnabled=False, expiresAt=(now + dt.timedelta(days=1)).isoformat())
        check = module["disabled"]
        check(json.dumps(policy), 1000)
        for change in [dict(allowedUid=1),dict(manifestSha="old"),dict(environment="production"),
                       dict(approvals={"postal":"x"}),dict(readEnabled=True),dict(writeEnabled=True),
                       dict(developmentProofEnabled=True),dict(expiresAt=now.isoformat()),
                       dict(expiresAt=(now+dt.timedelta(days=91)).isoformat())]:
            with self.assertRaises(RuntimeError):
                check(json.dumps(policy | change),1000)

    def exercise(self, stage):
        commit = module["commit_verified"]
        with tempfile.TemporaryDirectory() as tmp, patch("os.fchown"), patch.dict(commit.__globals__, protected=Mock()):
            directory = Path(tmp)
            secret = directory / "secret.json"
            secret.write_bytes(b"original")
            events = []

            def prove(data):
                self.assertEqual(data, b"fixture")
                self.assertEqual(list(directory.iterdir()), [secret])
                events.append("proof")
                if stage == "proof":
                    raise RuntimeError()

            def unchanged():
                self.assertEqual(secret.read_bytes(), b"original")
                events.append("policy")
                if stage == "policy":
                    raise RuntimeError()

            if stage:
                with self.assertRaises(RuntimeError):
                    commit(directory, 900, b"fixture", prove, unchanged)
                self.assertEqual(secret.read_bytes(), b"original")
            else:
                commit(directory, 900, b"fixture", prove, unchanged)
                self.assertEqual(secret.read_bytes(), b"fixture")
                self.assertEqual(secret.stat().st_mode & 0o777, 0o640)
            self.assertEqual(events, ["proof"] if stage=="proof" else ["proof","policy"])
            self.assertEqual(list(directory.iterdir()), [secret])

    def test_failed_login(self):
        self.exercise("proof")

    def test_policy_drift(self):
        self.exercise("policy")

    def test_verified_replacement(self):
        self.exercise(None)


if __name__ == "__main__":
    unittest.main()
