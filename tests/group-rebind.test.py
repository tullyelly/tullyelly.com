"""Offline simulations only. No installed files, service login or Neon calls."""
import datetime as dt
import json
import runpy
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

    def test_drift_or_interruption_never_retries(self):
        verify = module["verify_once"]
        for step in range(3):
            checked = Mock(side_effect=[None] * step + [RuntimeError()])
            runner = Mock()
            with self.assertRaises(RuntimeError):
                verify(checked, runner, "proof")
            self.assertEqual(runner.call_count, step)
        for step in range(2):
            runner = Mock(side_effect=[None] * step + [TimeoutError()])
            with self.assertRaises(TimeoutError):
                verify(Mock(), runner, "proof")
            self.assertEqual(runner.call_count, step + 1)

    def test_repeat_proof_never_installs_or_changes_credentials(self):
        checked, runner = Mock(), Mock()
        for _ in range(2):
            module["verify_once"](checked, runner, "proof")
        self.assertEqual(checked.call_count, 6)
        self.assertEqual(runner.call_args_list[:2], runner.call_args_list[2:])
        self.assertEqual(runner.call_args_list[0].args[0][-1], str(module["ROOT"] / "guard.py"))
        self.assertEqual(runner.call_args_list[1].args[0][-1], "proof")

    def test_owner_only(self):
        with patch("os.geteuid",return_value=1000), patch("subprocess.run") as run:
            with self.assertRaises(RuntimeError):
                module["main"]()
            run.assert_not_called()


if __name__ == "__main__":
    unittest.main()
