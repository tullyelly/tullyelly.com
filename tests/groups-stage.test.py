"""Unprivileged temporary file fixtures. Never launch a runtime."""
import hashlib
import json
import os
from pathlib import Path
import runpy
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch


class StageTest(unittest.TestCase):
    def test_offline(self):
        mod = runpy.run_path("deployment/groups/stage.py")
        stage = mod["stage"]
        g = stage.__globals__
        with tempfile.TemporaryDirectory(dir="/tmp") as temp:
            root = Path(temp)
            dest = root/"groups-v1"
            accounts = {name:SimpleNamespace(pw_uid=0,pw_gid=0) for name in mod["TARGETS"]}
            def fake_stat(path):
                self.assertTrue(path.is_relative_to(root))
                s = os.lstat(path)
                return os.stat_result((*s[:4],0,0,*s[6:]))
            with patch.dict(g,ROOT=root,DEST=dest,RUNNER=hashlib.sha256(b"bundle").hexdigest(),
                            NODE_HASH=hashlib.sha256(b"node").hexdigest()), \
                 patch.object(Path,"lstat",autospec=True,side_effect=fake_stat), \
                 patch("os.chown"), patch("os.fchown"), patch("subprocess.run") as launch:
                with self.assertRaises(ValueError):
                    stage(accounts,1000,b"node",b"tampered")
                self.assertFalse(dest.exists())
                stage(accounts,1000,b"node",b"bundle")
                for target in accounts:
                    policy=dest/target/"policy.json"
                    p=json.loads(policy.read_bytes())
                    self.assertEqual(p["target"],target)
                    self.assertIs(p["enabled"],False)
                    self.assertIsNone(p["expiresAt"])
                    self.assertEqual(p["approvals"],{})
                audit=dest/"collections-dev/audit.jsonl"
                audit.write_bytes(b"preserve")
                stage(accounts,1000,b"node",b"bundle")
                self.assertEqual(audit.read_bytes(),b"preserve")
                policy.write_bytes(b"changed")
                with self.assertRaises(ValueError):
                    stage(accounts,1000,b"node",b"bundle")
                self.assertEqual(policy.read_bytes(),b"changed")
                launch.assert_not_called()


if __name__=="__main__":
    if os.geteuid()==0:
        raise SystemExit("Use an unprivileged account")
    unittest.main()
