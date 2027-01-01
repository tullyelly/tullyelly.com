"""Offline rendering. Only the owner runs the resulting DataGrip files."""
from hashlib import sha256
from pathlib import Path
import json
import subprocess
import sys

ops = Path("db/operations")
raw = (ops / "143_public.json").read_bytes()
pin = "24ec5449188a4cc5ecf24c499c460c195938fd98a16972ac2fa8ab68508312c8"
raw = json.dumps(json.loads(raw), sort_keys=True, separators=(",", ":")).encode() + b"\n"
if sha256(raw).hexdigest() != pin:
    raise ValueError("Wrong recipients")
name = "143_group_enrollment.sql"
dev = "br-crimson-fog-ae22ws22"
prod = "br-withered-snow-aea0yck6"
actor = "3139edc3-2957-4804-aabc-814070eab5d2"
table = "collections_private.delivery_143"
header = (ops / "142_assertions.sql").read_text().split("DO $verify$")[0]
prior = subprocess.check_output([sys.executable,"-I","-B","scripts/group-branch-binding-142.py","--after"],text=True).strip().removesuffix(";")
rows = []
for target, item in json.loads(raw).items():
    group, env = target.split("-")
    branch = dev if env == "dev" else prod
    rows.append(f"('{branch}','{group}_runtime_{env}','{item['public']}',{item['expires']})")
targets = "WITH recipients(branch,client,cert,deadline) AS (VALUES " + ",\n".join(rows) + """),
 selected AS (SELECT * FROM recipients WHERE branch=current_setting('neon.branch_id'))"""
closed = """history_ok AND ledger_ok AND dependencies_ok AND binding_ok AND enrollment_ok
 AND membership_ok AND pilot_ok AND scope_ok AND guards_ok"""
operation = 'groups.credential.stage.v1'
audit = f"""SELECT FROM dojo.audit_log WHERE request_id LIKE 'WU-1663:143:%'"""
preserved = f"""(current_setting('neon.branch_id')<>'{dev}' OR EXISTS(
 SELECT FROM experiences_private.enrollment WHERE login='experiences_runtime_dev'
 AND issued_at='2027-01-01 01:30:05.746746+00'::timestamptz
 AND expires_at='2027-03-31 06:00:19.647403+00'::timestamptz AND expires_at>clock_timestamp()))"""
before = f"""{targets}, baseline AS ({prior})
SELECT branch,db,({closed}) AS closed_ok,{preserved} AS preserved_ok,
 to_regclass('{table}') IS NULL AND NOT EXISTS({audit})
 AND NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '143%') AS unused_ok,
 current_setting('log_statement')='none' AND current_setting('transaction_isolation')='read committed'
 AND (SELECT count(*) FROM selected)=CASE WHEN branch='{dev}' THEN 1 ELSE 2 END
 AND NOT EXISTS(SELECT FROM selected s LEFT JOIN pg_roles r ON r.rolname=s.client
 WHERE r.oid IS NULL OR r.rolcanlogin OR r.rolvaliduntil IS NOT NULL
 OR to_timestamp(deadline)<=clock_timestamp()+interval '1 hour') AS ready_ok FROM baseline"""


def replace(text, old, new):
    if text.count(old) != 1:
        raise ValueError(old)
    return text.replace(old,new)


post = replace(prior,"'142_group_branch_binding.sql'))","'142_group_branch_binding.sql','"+name+"'))")
post = replace(post,"AND issued_at IS NULL AND expires_at IS NULL",
               "AND issued_at IS NOT NULL AND expires_at=r.rolvaliduntil")
post = replace(post,"e.issued_at IS NULL AND e.expires_at IS NULL AND r.rolvaliduntil IS NULL",
               "e.issued_at IS NOT NULL AND e.expires_at=r.rolvaliduntil")
change = f"""CREATE TABLE {table}(
 client name PRIMARY KEY, issued timestamptz NOT NULL, packet bytea NOT NULL);
REVOKE ALL ON {table} FROM PUBLIC;
DO $stage$
DECLARE s record; secret text; stamp timestamptz; envelope bytea;
BEGIN
 FOR s IN {targets} SELECT * FROM selected ORDER BY client LOOP
  stamp:=date_trunc('second',clock_timestamp());
  BEGIN
   secret:=encode(auth.gen_random_bytes(32),'hex');
   envelope:=auth.pgp_pub_encrypt('143:'||s.branch||':'||s.client||':'||secret,
    decode(s.cert,'hex'),'cipher-algo=aes256,compress-algo=0');
   EXECUTE format('ALTER ROLE %I NOLOGIN PASSWORD %L VALID UNTIL %L',
    s.client,secret,stamp+interval '2160 hours');
   secret:=NULL;
  EXCEPTION WHEN OTHERS THEN
   RAISE EXCEPTION '143 credential staging failed. Stop and reconcile.';
  END;
  IF s.client='experiences_runtime_prod' THEN
   UPDATE experiences_private.enrollment SET issued_at=stamp,expires_at=stamp+interval '2160 hours'
    WHERE login=s.client AND NOT enabled AND issued_at IS NULL;
  ELSE
   UPDATE collections_private.enrollment SET issued_at=stamp,expires_at=stamp+interval '2160 hours'
    WHERE login=s.client AND NOT enabled AND issued_at IS NULL;
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION '143 missing enrollment'; END IF;
  INSERT INTO {table} VALUES(s.client,stamp,envelope);
  INSERT INTO dojo.audit_log(actor_user_id,action,feature_key,request_id,effect,meta)
  VALUES ('{actor}','{operation}','{operation}','WU-1663:143:'||s.client,'success',
   jsonb_build_object('enabled',false,'host','pending','sha256',encode(sha256(envelope),'hex')));
 END LOOP;
END $stage$;
"""
after = f"""{targets}, baseline AS ({post}), bindings AS (
 SELECT login,issued_at,expires_at FROM collections_private.enrollment
 UNION ALL SELECT login,issued_at,expires_at FROM experiences_private.enrollment)
SELECT branch,db,({closed}) AS closed_ok,{preserved} AS preserved_ok,
 (SELECT count(*) FROM {table})=(SELECT count(*) FROM selected)
 AND (SELECT count(*) FROM dojo.audit_log WHERE request_id LIKE 'WU-1663:143:%')=(SELECT count(*) FROM selected)
 AND EXISTS(SELECT FROM pg_class c WHERE oid='{table}'::regclass AND relowner='tullyelly_admin'::regrole
 AND relkind='r' AND NOT relrowsecurity AND NOT EXISTS(SELECT FROM aclexplode(c.relacl) WHERE grantee<>c.relowner)
 AND NOT EXISTS(SELECT FROM pg_attribute WHERE attrelid=c.oid AND attacl IS NOT NULL)
 AND NOT EXISTS(SELECT FROM pg_trigger WHERE tgrelid=c.oid))
 AND NOT EXISTS(SELECT FROM selected s WHERE NOT EXISTS(
 SELECT FROM {table} d JOIN bindings b ON b.login=d.client JOIN pg_roles r ON r.rolname=b.login
 JOIN dojo.audit_log a ON a.request_id='WU-1663:143:'||s.client
 WHERE d.client=s.client AND NOT r.rolcanlogin AND b.issued_at=d.issued AND b.expires_at=r.rolvaliduntil
 AND b.expires_at=d.issued+interval '2160 hours' AND b.expires_at>clock_timestamp()
 AND auth.pgp_key_id(d.packet)=auth.pgp_key_id(decode(s.cert,'hex'))
 AND a.actor_user_id='{actor}' AND a.action='{operation}' AND a.feature_key='{operation}' AND a.effect='success'
 AND a.meta=jsonb_build_object('enabled',false,'host','pending','sha256',encode(sha256(d.packet),'hex')))) AS packet_ok
 FROM baseline"""


def guard(query):
    return f"""DO $check$
DECLARE result record;
BEGIN
 PERFORM pg_stat_clear_snapshot();
 SELECT * INTO STRICT result FROM ({query}) checks;
 IF EXISTS(SELECT FROM jsonb_each(to_jsonb(result)) WHERE key LIKE '%#_ok' ESCAPE '#' AND value IS DISTINCT FROM 'true'::jsonb)
 THEN RAISE EXCEPTION '143 checks failed %',row_to_json(result); END IF;
END $check$;
"""


canonical = "-- WU-1663. James only. Encrypted staging. Keep NOLOGIN. Never replay.\nBEGIN;\n"+header+guard(before)+change+guard(after)+"COMMIT;\n"
checksum = sha256(canonical.encode()).hexdigest()
recorded = after.replace(" AS packet_ok",f""" AS packet_ok,
 EXISTS(SELECT FROM dojo.schema_migration WHERE filename='{name}' AND checksum='{checksum}'
 AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL) AS recorded_ok""")
for path, data in [(Path("db/migrations")/name,canonical),(ops/"143_assertions.sql",header+guard(after))]:
    if sys.argv[1:] == ["--generate"]:
        with path.open("x") as output:
            output.write(data)
    elif path.read_text() != data:
        raise ValueError(path)
if sys.argv[1:] == ["--before"]:
    print(before+";")
elif sys.argv[1:] == ["--after"]:
    print(recorded+";")
elif sys.argv[1:] not in ([],["--generate"]):
    raise ValueError("Unknown option")
