"""Local dummy data only. No connection to a database or installed service."""
import os
import runpy
import subprocess
import tempfile
import unittest
from unittest.mock import Mock

worker = runpy.run_path("deployment/experiences/seal-development.py")


class Exchange(unittest.TestCase):
    def test_sealed_exchange(self):
        with tempfile.TemporaryDirectory(dir="/dev/shm") as home:
            gpg = worker["gpg"]
            try:
                public = worker["public_key"](home)
                self.assertTrue(512 < len(public) < 4096)
                tag, key = os.urandom(16).hex().encode(), os.urandom(32).hex().encode()
                envelope = gpg(home, "--trust-model", "always", "--recipient", "WU1662",
                               "--output", "-", "--encrypt", data=tag + b":" + key)
                read = Mock(return_value=b"offline fixture only")
                with self.assertRaises(ValueError):
                    worker["seal"](home, b"0"*32, envelope, read)
                read.assert_not_called()
                response = worker["seal"](home, tag, envelope, read)
                read.assert_called_once()
                self.assertNotIn(read.return_value, response)
                self.assertNotIn(b"SCRAM-SHA-256", response)
                raw = gpg(home, "--no-symkey-cache", "--passphrase-fd", "0", "--decrypt",
                          data=key + b"\n" + response)
                self.assertTrue(raw.startswith(b"SCRAM-SHA-256$"))
            finally:
                subprocess.run(["/usr/bin/gpgconf", "--homedir", home, "--kill", "gpg-agent"], check=True)


if __name__ == "__main__":
    unittest.main()
