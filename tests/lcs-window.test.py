"""Offline fixtures only. Never load private configuration or execute sudo."""
import datetime as dt
import hashlib
import io
import json
from pathlib import Path
import runpy
import tempfile
import unittest
from unittest.mock import Mock, patch

owner = runpy.run_path("deployment/experiences/rehearse-lcs.py")
helper = runpy.run_path("deployment/experiences/lcs-window.py")
source = Path("deployment/experiences/lcs-window.py").read_bytes()


class Proof(unittest.TestCase):
    def test_scoped(self):
        self.assertEqual(hashlib.sha256(source).hexdigest(), owner["PIN"])
        now = dt.datetime(2026, 12, 31, tzinfo=dt.timezone.utc)
        policy = dict(version=1, allowedUid=101, environment="development", approvals={},
                      actorId="3139edc3-2957-4804-aabc-814070eab5d2", manifestSha=helper["MANIFEST"],
                      expiresAt="2027-01-01T05:00:00Z", **dict.fromkeys(helper["SWITCHES"], False))
        def activate(**changes):
            return json.loads(helper["activate"](json.dumps({**policy, **changes}), 101, now))
        active = activate()
        self.assertEqual(active["expiresAt"], "2026-12-31T00:05:00.000Z")
        self.assertEqual(list(active["approvals"]), ["card.lcs.save.v1"])
        self.assertIn(active["approvals"]["card.lcs.save.v1"], Path("db/migrations/131_experiences_lcs_dev.sql").read_text())
        for change in [dict(environment="production"), dict(writeEnabled=True), dict(approvals={"x":1}),
                       dict(allowedUid=0), dict(manifestSha="bad"), dict(expiresAt=now.isoformat())]:
            with self.assertRaises(RuntimeError):
                activate(**change)

    def test_restore(self):
        with tempfile.TemporaryDirectory() as d:
            policy, launch = Path(d)/"policy", Path(d)/"launcher"
            policy.write_bytes(b"off")
            with patch.dict(helper["replace"].__globals__, PRIVATE=Path(d), POLICY=policy, LAUNCH=launch,
                            protected=lambda *args: None), patch("os.fchown"):
                for interrupt in [True, False]:
                    try:
                        with helper["window"](b"off", b"on", b"fixture", 101):
                            self.assertEqual(policy.read_bytes(), b"on")
                            if interrupt:
                                raise KeyboardInterrupt()
                    except KeyboardInterrupt:
                        pass
                    self.assertFalse(launch.exists())
                    self.assertEqual(policy.read_bytes(), b"off")
                launch.write_bytes(b"existing")
                with self.assertRaises(FileExistsError), helper["window"](b"off", b"on", b"fixture", 101):
                    self.fail()
                self.assertEqual(launch.read_bytes(), b"existing")

    def test_replay(self):
        for results in [[1,1],[1,2],[RuntimeError()]]:
            gate = Mock(stdin=io.BytesIO(), stdout=io.BytesIO(b"READY\nCLOSED\n"))
            gate.wait.return_value = 0
            call = Mock(side_effect=results)
            with patch("subprocess.Popen", return_value=gate), patch.dict(owner["rehearse"].__globals__, invoke=call):
                if results == [1,1]:
                    owner["rehearse"](source)
                else:
                    with self.assertRaises((RuntimeError,ValueError)):
                        owner["rehearse"](source)
                self.assertTrue(gate.stdin.closed)
                self.assertEqual(call.call_count, len(results))

    def test_safe_failure(self):
        for code, expected in [("OPERATION_DISABLED","OPERATION_DISABLED"), ("private detail","UNCLASSIFIED")]:
            result = Mock(returncode=1, stdout=json.dumps({"error": code}))
            with patch("subprocess.run", return_value=result), self.assertRaisesRegex(owner["RunnerFailure"], "^"+expected+"$"):
                owner["invoke"]()

    def test_result(self):
        req = owner["REQUEST"]
        receipt = dict(ok=True, outcome="saved", lot=None, on=req["input"]["on"], requestId=req["requestId"],
                       id=req["input"]["subject"], fingerprint=hashlib.sha256(owner["PAYLOAD"]).hexdigest())
        def result():
            return Mock(returncode=0, stdout=json.dumps(dict(receipt=receipt,database="saved",persisted=True)))
        with patch("subprocess.run",return_value=result()):
            self.assertEqual(owner["invoke"](), receipt)
        receipt["fingerprint"]="wrong"
        with patch("subprocess.run",return_value=result()), self.assertRaises(ValueError):
            owner["invoke"]()


if __name__=="__main__":
    unittest.main()
