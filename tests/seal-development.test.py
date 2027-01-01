"""Local dummy data only. No connection to a database or installed service."""
import os
import runpy
import subprocess
import tempfile
import unittest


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
                with self.assertRaises(ValueError):
                    worker["candidate"](home, b"0"*32, envelope)
                self.assertTrue(worker["candidate"](home, tag, envelope) == key)
                self.assertNotIn(key, envelope)
            finally:
                subprocess.run(["/usr/bin/gpgconf", "--homedir", home, "--kill", "gpg-agent"], check=True)


if __name__ == "__main__":
    unittest.main()
