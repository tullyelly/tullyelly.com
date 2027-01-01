"""Offline authorization, interruption and owner SQL checks. No host or database access."""
from pathlib import Path
import runpy
import subprocess
import unittest
from unittest.mock import Mock, patch
import tempfile

helper = runpy.run_path("deployment/experiences/rebind-development.py")
recover = helper["recover"]
node = str(helper["ROOT"] / "node")
baseline = Path("db/operations/136_assertions.sql").read_bytes()
inputs = (baseline, "a"*32, "c"*2048)


class Recovery(unittest.TestCase):
    def test_healthy_noop(self):
        probe, owner = Mock(), Mock()
        recover(probe, owner)
        probe.assert_called_once()
        owner.assert_not_called()

    def test_fail_closed(self):
        for error in [TimeoutError(), subprocess.CalledProcessError(1, [node]),
                      subprocess.CalledProcessError(42, ["/usr/bin/python3"])]:
            owner = Mock()
            with self.assertRaises(type(error)):
                recover(Mock(side_effect=error), owner)
            owner.assert_not_called()

    def test_rejected_requires_owner_then_fresh_verification(self):
        for failure in (None, TimeoutError(), subprocess.CalledProcessError(42, [node])):
            probe = Mock(side_effect=[subprocess.CalledProcessError(42, [node]), failure])
            owner = Mock()
            if failure is None:
                recover(probe, owner)
            else:
                with self.assertRaises(type(failure)):
                    recover(probe, owner)
            owner.assert_called_once()
            self.assertEqual(probe.call_count, 2)

    def test_interrupted_owner_action_never_retries(self):
        probe = Mock(side_effect=subprocess.CalledProcessError(42, [node]))
        owner = Mock(side_effect=TimeoutError())
        with self.assertRaises(TimeoutError):
            recover(probe, owner)
        owner.assert_called_once()
        probe.assert_called_once()

    def test_single_session_no_privilege_or_deadline_changes(self):
        sql = helper["statement"](*inputs)
        for check in ("IS DISTINCT FROM 'br-crimson-fog-ae22ws22'", "136_experiences_dev_login.sql",
                      "WU-1662:dev:136:recovery", "Drain Experiences sessions", "auth.gen_random_bytes(32)",
                      "auth.pgp_pub_encrypt", "log_statement", "SET LOCAL search_path", "recovery_envelope"):
            self.assertIn(check, sql)
        for forbidden in ("SCRAM-SHA-256", "pgp_sym_decrypt", "UPDATE experiences_private",
                          "INSERT INTO dojo.schema_migration", "VALID UNTIL", "SELECT generated"):
            self.assertNotIn(forbidden, sql)
        self.assertEqual(sql.count("ALTER ROLE"), 1)
        self.assertIn("ALTER ROLE experiences_runtime_dev PASSWORD %L", sql)
        self.assertTrue(sql.endswith("COMMIT;\n"))
        self.assertLess(sql.index("LOCK TABLE"),sql.index("ALTER ROLE"))
        self.assertLess(sql.index("auth.pgp_pub_encrypt"),sql.index("ALTER ROLE"))
        self.assertLess(sql.index("ALTER ROLE"),sql.index("INSERT INTO dojo.audit_log"))

    def test_install_only_after_proof_and_stable_policy(self):
        install = helper["install_verified"]
        with tempfile.TemporaryDirectory() as directory, patch("os.fchown"), patch.dict(install.__globals__,protected=Mock()):
            directory = Path(directory)
            target = directory / "secret.json"
            target.write_bytes(b"original")
            for failure in range(3):
                step = Mock(side_effect=[None]*failure+[RuntimeError()])
                with self.assertRaises(RuntimeError):
                    install(directory, 900, b"fixture", step, step)
                self.assertEqual(list(directory.iterdir()), [target])
                self.assertEqual(target.read_bytes(), b"original")
            prove = Mock()
            install(directory, 900, b"fixture", prove, Mock())
            prove.assert_called_once_with(b"fixture")
            self.assertEqual(target.read_bytes(),b"fixture")
            self.assertEqual(target.stat().st_mode & 0o777,0o640)

    def test_reject_changed_input(self):
        for i in range(3):
            invalid = list(inputs)
            invalid[i] += b" " if i == 0 else "'"
            with self.assertRaises(RuntimeError):
                helper["statement"](*invalid)


if __name__ == "__main__":
    unittest.main()
