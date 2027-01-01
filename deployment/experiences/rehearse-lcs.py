"""James only. One development fixture, two verified calls, no standing host access."""
import base64
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import uuid

PIN = "e7ca66aaf55a4ae6f038f3522aa7dd4a23778bdf142579215ba1aed3b4fa4ee9"
LOADER = """import sys,base64,hashlib
source=base64.b64decode(sys.stdin.buffer.readline(32768).strip(),validate=True)
if hashlib.sha256(source).hexdigest()!='""" + PIN + """':sys.exit(1)
exec(compile(source,'lcs-window.py','exec'))
"""
SERVICE = "tullyelly-experiences-dev"
REQUEST = {"operation": "card.lcs.save.v1", "requestId": "7c51af02-c41d-4a91-92ac-df7a94684ad8",
           "input": {"on": "2026-12-31", "subject": "7126c17e-2783-40aa-ad15-1a1c3680b4e5",
                     "stop": 1, "venue": "hobby", "reference": "WU-1662 development fixture only"}}
POSTAL = {"operation": "experience.postal.save.v1", "requestId": "29a6ca96-901a-4af5-abf1-e333d580fc00",
          "input": {"on": "2026-12-31", "subject": "cb22b18d-fe1f-48ca-b8db-d684dec8ab87",
                    "stop": 1, "citySlug": "menasha", "state": "WI", "trades": []}}
PAYLOAD = json.dumps(REQUEST, separators=(",", ":")).encode()


class RunnerFailure(RuntimeError):
    pass


def invoke(postal=False):
    request = POSTAL if postal else REQUEST
    payload = json.dumps(request, separators=(",", ":")).encode()
    result = subprocess.run(["/usr/bin/sudo", "-u", SERVICE, "--", "/usr/local/sbin/" + SERVICE],
                            input=payload + b"\n", stdout=subprocess.PIPE, timeout=100, check=False)
    try:
        out = json.loads(result.stdout)
    except ValueError:
        raise RunnerFailure("NO_VALID_RESPONSE") from None
    if result.returncode != 0 or "error" in out:
        code = out.get("error")
        safe = {"GROUP_POLICY_MISMATCH", "OPERATION_DISABLED", "WRONG_TARGET", "GROUP_COMMIT_DENIED",
                "READBACK_MISMATCH", "RECONCILE", "SQL_42501", "SQL_23505", "SQL_23503", "SQL_23514",
                "SQL_42702", "SQL_P0001", "SQL_55P03", "SQL_57014", "AUTOMATION_UNAVAILABLE",
                "ARTIFACT_TAMPERED", "PRIVATE_ACL_CHECK_FAILED", "OWNER_DISABLED_OR_REVOKED",
                "OS_ISOLATION_DRIFT", "PROTECTED_IDENTITY_REQUIRED", "COMMITTED_READBACK_UNAVAILABLE",
                "COMMIT_UNCERTAIN_READ_UNAVAILABLE"}
        raise RunnerFailure(code if isinstance(code, str) and code in safe else "UNCLASSIFIED")

    r = out["receipt"]
    if not (out["database"] == "saved" and out["persisted"] is True and r["ok"] is True
            and r["outcome"] == "saved" and r["lot"] is None and r["on"] == request["input"]["on"]
            and r["requestId"] == request["requestId"] and str(uuid.UUID(r["id"])) == r["id"]
            and r["fingerprint"] == hashlib.sha256(payload).hexdigest()):
        raise ValueError()
    return r


def rehearse(source, postal=False):
    gate = subprocess.Popen(["/usr/bin/sudo", "/usr/bin/python3", "-I", "-c", LOADER] + (["--postal"] if postal else []),
                            stdin=subprocess.PIPE, stdout=subprocess.PIPE, cwd="/")
    try:
        gate.stdin.write(base64.b64encode(source) + b"\n")
        gate.stdin.flush()
        if gate.stdout.readline() != b"READY\n":
            raise RuntimeError()
        first = invoke(postal)
        if first != invoke(postal):
            raise ValueError()
    finally:
        gate.stdin.close()
        if gate.wait(timeout=15) != 0 or gate.stdout.readline() != b"CLOSED\n":
            sys.exit("Host closure unconfirmed. Stop and reconcile.")
        print("Disabled host policy restored.")
    print(("USPS" if postal else "LCS") + " save, readback and identical replay verified.")


def main():
    source = Path(__file__).with_name("lcs-window.py").read_bytes()
    if hashlib.sha256(source).hexdigest() != PIN:
        sys.exit("Unexpected helper. Stop.")
    if sys.argv[1:] == ["--check"]:
        print("Owner helper digest matches.")
        return
    if sys.argv[1:] not in ([], ["--upgrade"], ["--postal"]) or not sys.flags.isolated or not sys.stdin.isatty() or os.getuid() == 0:
        sys.exit("Run as James with isolated Python from a terminal.")
    if sys.argv[1:] == ["--upgrade"]:
        directory = Path(__file__).resolve().parents[2] / ".cache/experiences-dev-artifact"
        parts = [source, (directory / "manifest.json").read_bytes(), (directory / "runner.cjs").read_bytes()]
        subprocess.run(["/usr/bin/sudo", "/usr/bin/python3", "-I", "-c", LOADER, "--upgrade"],
                       cwd="/", input=b"".join(base64.b64encode(x) + b"\n" for x in parts), check=True)
        return
    sys.exit("Fresh rehearsal approvals required after reset.")


if __name__ == "__main__":
    try:
        main()
    except RunnerFailure as failure:
        sys.exit("Stop. Verify policy and receipt before retry. Runner category " + str(failure))
    except (Exception, KeyboardInterrupt):
        sys.exit("Stop. Verify the host policy and receipt before any retry.")
