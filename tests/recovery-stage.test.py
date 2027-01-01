"""Offline fixtures. No sudo, protected host files or database connection."""
import contextlib
import hashlib
import os
from pathlib import Path
import runpy
import tempfile
import unittest
from unittest.mock import patch

root = Path("deployment/experiences")
stage = runpy.run_path(str(root / "stage-recovery.py"))
session = runpy.run_path(str(root / "rebind-development.py"))["session_directory"]


class RecoveryStaging(unittest.TestCase):
    def test_checked_inputs(self):
        with tempfile.TemporaryDirectory() as tmp:
            file = Path(tmp) / "fixture"
            file.write_bytes(b"body")
            file.chmod(0o644)
            digest = hashlib.sha256(b"body").hexdigest()
            read = stage["checked_bytes"]
            self.assertEqual(read(file, digest, os.getuid()), b"body")
            with self.assertRaises(ValueError):
                read(file, digest, os.getuid()+1)
            with self.assertRaises(ValueError):
                read(file, "changed", os.getuid())
            link = file.with_name("link")
            link.symlink_to(file)
            with self.assertRaises(OSError):
                read(link, digest, os.getuid())
            file.chmod(0o666)
            with self.assertRaises(ValueError):
                read(file, digest, os.getuid())

    def test_cleanup_on_failed_proof(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(TimeoutError), contextlib.ExitStack() as stack:
                path = Path(stage["stage"](stack, tmp, ".py", 0o444, b"fixture"))
                self.assertEqual(path.read_bytes(), b"fixture")
                self.assertEqual(path.stat().st_mode & 0o777, 0o444)
                raise TimeoutError()
            self.assertFalse(path.exists())

    def test_session_exclusive_cleanup(self):
        with tempfile.TemporaryDirectory() as tmp, patch("os.chown"):
            path = Path(tmp) / "session"
            with self.assertRaises(TimeoutError), session(1000, path):
                for name in ("01-authorize.sql", "02-restore.sql"):
                    (path / name).write_text("fixture")
                with self.assertRaises(FileExistsError), session(1000, path):
                    self.fail()
                self.assertEqual(len(list(path.iterdir())), 2)
                raise TimeoutError()
            self.assertFalse(path.exists())
            path.symlink_to(tmp)
            with self.assertRaises(FileExistsError), session(1000, path):
                self.fail()
            self.assertTrue(path.is_symlink())

    def test_one_interactive_sudo(self):
        lines = (root / "rebind-development.sh").read_text().splitlines()
        calls = [line for line in lines if "sudo" in line and not line.startswith("#")]
        self.assertEqual(len(calls), 1)
        self.assertTrue(calls[0].startswith("sudo /usr/bin/python3 -I -B -c "))
        self.assertFalse(any("--upgrade" in line for line in lines))


if __name__ == "__main__":
    unittest.main()
