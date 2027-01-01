"""No privileged actions, live credentials or database connections."""
import hashlib
import json
import os
from pathlib import Path
import runpy
import tempfile
import unittest
from unittest.mock import patch

m = runpy.run_path("deployment/experiences/install-143.py")
g = m["publish"].__globals__
hosts = {"dev":"development.invalid", "prod":"production.invalid"}


class Install(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(dir="/tmp")
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        mocked = patch.dict(g, ETC=self.root, PINS={k:hashlib.sha256(v.encode()).hexdigest() for k,v in hosts.items()})
        mocked.start()
        self.addCleanup(mocked.stop)

    def test_bindings(self):
        for target in m["TARGETS"]:
            group,env = target.split("-")
            data = m["config"](target, hosts, b"1"*64)
            self.assertEqual(json.loads(data["policy.json"]),dict(domain=target,enabled=False,operations=[]))
            cfg = json.loads(data["secret.json"])
            self.assertEqual(cfg["user"], group+"_runtime_"+env)
            self.assertEqual(cfg["host"], hosts[env])
            with self.assertRaises(ValueError):
                m["config"](target, dict.fromkeys(hosts,"wrong.invalid"), b"1"*64)
            with self.assertRaises(ValueError):
                m["config"](target, hosts, b"x"*64)
        with self.assertRaises(ValueError):
            m["config"]("experiences-dev", hosts, b"1"*64)

    def test_repeat_and_drift(self):
        gid = os.getgid()
        path = self.root/"test"
        data = m["config"]("collections-dev",hosts,b"1"*64)
        def fixture_stat(p):
            s = os.lstat(p)
            return os.stat_result((*s[:4],0,*s[5:]))
        with patch.object(Path,"lstat",autospec=True,side_effect=fixture_stat), \
                patch("os.chown") as chown, patch("os.fchown") as fchown:
            m["publish"](path,gid,data)
            m["publish"](path,gid,data)
            chown.assert_called_once()
            self.assertEqual(fchown.call_count,2)
            self.assertEqual(path.stat().st_mode & 0o777,0o750)
            file = path/"secret.json"
            self.assertEqual(file.stat().st_mode & 0o777,0o640)
            file.chmod(0o644)
            with self.assertRaises(ValueError):
                m["publish"](path,gid,data)
            file.chmod(0o640)
            file.write_bytes(b"changed")
            with self.assertRaises(ValueError):
                m["publish"](path,gid,data)
            self.assertEqual(file.read_bytes(),b"changed")
            file.unlink()
            file.symlink_to(path/"policy.json")
            with self.assertRaises(ValueError):
                m["publish"](path,gid,data)

    def test_unprivileged_caller(self):
        with patch("sys.argv",["installer","--install",json.dumps(hosts)]), patch("subprocess.run") as launch:
            with self.assertRaises(ValueError):
                m["main"]()
            launch.assert_not_called()


if __name__ == "__main__":
    if os.geteuid() == 0:
        raise SystemExit("Run unprivileged")
    unittest.main()
