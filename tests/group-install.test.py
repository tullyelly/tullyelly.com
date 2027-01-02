"""Exercise staging in a temporary directory with simulated users and commands."""
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import patch

SCRIPT = Path("deployment/bricks/install.py").read_text()


class DisabledInstall(unittest.TestCase):
    def run_stage(self, change=None, flag=True, unsafe=False):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            source = base / "source"
            source.mkdir()
            for parent in ("etc/sudoers.d", "opt", "usr/local/sbin", "var/log", "var/lib", "root"):
                (base / parent).mkdir(parents=True)
            (base / "var/log").chmod(0o775)
            if unsafe:
                (base / "var/lib").chmod(0o775)
            script = base / "root/install.py"
            script.write_text(SCRIPT)
            manifest = dict(domain="experiences-dev", version=1, sourceDirty=False,groupVersion=1,operations=["card.lcs.save.v1","experience.postal.save.v1"],
                            hostPins={"development": ["a" * 64]})
            for name, key in (("node", "nodeSha"), ("runner.cjs", "runnerSha"),
                              ("launcher.sh", "launcherSha"), ("guard.py", "guardSha"),
                              ("package-lock.json", "lockSha")):
                (source / name).write_bytes(b"fixture")
                manifest[key] = hashlib.sha256(b"fixture").hexdigest()
            manifest.update(change or {})
            raw = json.dumps(manifest).encode()
            (source / "manifest.json").write_bytes(raw)
            args = [str(script), str(source), hashlib.sha256(raw).hexdigest()]
            if flag:
                args.append("--stage-experiences-dev")
            owner = SimpleNamespace(pw_uid=1000, pw_gid=1000, pw_name="giannis")
            service = SimpleNamespace(pw_uid=999, pw_gid=999, pw_shell="/usr/sbin/nologin")
            created = []

            def lookup(name):
                if name == "giannis":
                    return owner
                if not created:
                    raise KeyError(name)
                return service

            def command(cmd, **kwargs):
                if cmd[0] == "/usr/bin/sudo":
                    return SimpleNamespace(stdout="")
                if cmd[0] == "/usr/bin/cat":
                    self.assertEqual(kwargs["user"], 1000)
                    kwargs["stdout"].write(Path(cmd[-1]).read_bytes())
                    return
                self.assertEqual(cmd[0], "/usr/sbin/useradd")
                created.append(cmd[-1])

            code = SCRIPT
            for prefix in ["/var", "/etc", "/opt", "/root", "/usr/local"]:
                code = code.replace("'" + prefix, "'" + tmp + prefix)
            # Simulate root ownership only inside the fixture.
            code = code.replace(".st_uid!=0", ".st_uid!=os.getuid()")
            with patch.object(sys, "argv", args), patch.dict(os.environ, SUDO_UID="1000"), \
                    patch("os.geteuid", return_value=0), patch("os.umask"), patch("os.chown"), \
                    patch("os.getgrouplist", side_effect=lambda name, gid: [gid]), \
                    patch("pwd.getpwnam", side_effect=lookup), patch("grp.getgrnam", side_effect=KeyError), \
                    patch("grp.getgrgid", return_value=SimpleNamespace(gr_mem=[])), \
                    patch("subprocess.run", side_effect=command), self.assertRaises(SystemExit) as result:
                exec(compile(code, str(script), "exec"), {"__file__": str(script)})
            self.assertFalse(list((base / "etc/sudoers.d").iterdir()))
            self.assertFalse(list((base / "usr/local/sbin").iterdir()))
            if change or not flag or unsafe:
                self.assertFalse(created)
                self.assertNotEqual(result.exception.code, 0)
                return
            self.assertEqual(result.exception.code, 0)
            self.assertEqual(created, ["tullyelly-experiences-dev"])
            self.assertFalse(list((base / "var/log").iterdir()))
            audit = base / "var/lib/tullyelly-experiences-dev/attempts.jsonl"
            self.assertEqual(audit.read_bytes(), b"")
            self.assertEqual(audit.stat().st_mode & 0o777, 0o600)
            private = base / "etc/tullyelly-experiences-dev"
            self.assertEqual(list(private.iterdir()), [private / "policy.json"])
            policy = json.loads((private / "policy.json").read_text())
            self.assertEqual(policy["approvals"], {})
            self.assertEqual(policy["environment"], "development")
            for key in ["readEnabled", "writeEnabled", "developmentProofEnabled"]:
                self.assertIs(policy[key], False)

    def test_stage(self):
        self.run_stage()

    def test_denials(self):
        self.run_stage(unsafe=True)
        self.run_stage(flag=False)
        for change in [{"domain":"lcs-dev"},{"operations":["bricks.save.v1"]},{"sourceDirty": True}, {"domain": "bricks"}, {"nodeSha": "bad"},
                       {"hostPins": {"production": ["b" * 64]}}]:
            self.run_stage(change)


if __name__ == "__main__":
    unittest.main()
