"""Offline authorization, interruption and owner SQL checks. No host or database access."""
from pathlib import Path
import runpy
import subprocess
import unittest
from unittest.mock import Mock

helper = runpy.run_path("deployment/experiences/rebind-development.py")
recover = helper["recover"]
node = str(helper["ROOT"] / "node")
baseline = Path("db/operations/136_assertions.sql").read_bytes()
inputs = (baseline, "a"*32, "c"*2048, "d"*512)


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
        first, second = helper["statements"](*inputs)
        self.assertNotIn("ALTER ROLE", first)
        self.assertNotIn("COMMIT;", first)
        self.assertNotIn("LOCK TABLE", first)
        self.assertIn("auth.pgp_pub_encrypt", first)
        self.assertIn("convert_from(auth.pgp_sym_decrypt_bytea(", second)
        for sql in first, second:
            self.assertIn("IS DISTINCT FROM 'br-crimson-fog-ae22ws22'", sql)
            self.assertIn("136_experiences_dev_login.sql", sql)
            self.assertIn("WU-1662:dev:136:recovery", sql)
            self.assertIn("Drain Experiences sessions", sql)
            self.assertNotIn("INSERT INTO dojo.schema_migration", sql)
            self.assertNotIn("UPDATE experiences_private", sql)
            self.assertNotIn("VALID UNTIL", sql)
        self.assertEqual(second.count("ALTER ROLE"), 1)
        self.assertIn("ALTER ROLE experiences_runtime_dev PASSWORD %L", second)
        self.assertTrue(second.endswith("COMMIT;\n"))
        self.assertIn("interval '8 minutes'", second)
        self.assertIn("a"*32, second)
        self.assertLess(second.index("LOCK TABLE"), second.index("ALTER ROLE"))

    def test_reject_changed_input(self):
        for i in range(4):
            invalid = list(inputs)
            invalid[i] += b" " if i == 0 else "'"
            with self.assertRaises(RuntimeError):
                helper["statements"](*invalid)


if __name__ == "__main__":
    unittest.main()
