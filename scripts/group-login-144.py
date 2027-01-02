"""Render the owner login-only transition. Never connect or execute SQL."""
from hashlib import sha256
from pathlib import Path
import subprocess
import sys

ops = Path("db/operations")
name = "144_group_login.sql"
dev = "br-crimson-fog-ae22ws22"
prod = "br-withered-snow-aea0yck6"
prior = subprocess.check_output([sys.executable, "-I", "-B", "scripts/group-enrollment-143.py", "--after"],
                                text=True).strip().removesuffix(";")
header = (ops / "143_assertions.sql").read_text().split("DO $check$")[0]


def once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(old)
    return text.replace(old, new)


post = once(prior, "'143_group_enrollment.sql'))", f"'143_group_enrollment.sql','{name}'))")
post = once(post, "AND NOT (r.rolcanlogin OR r.rolinherit", "AND r.rolcanlogin AND NOT (r.rolinherit")
post = once(post, "ELSE NOT r.rolcanlogin AND e.issued_at", "ELSE r.rolcanlogin AND e.issued_at")
post = once(post, "AND NOT r.rolcanlogin AND b.issued_at", "AND r.rolcanlogin AND b.issued_at")
targets = f"""VALUES
 ('{dev}','collections_runtime_dev','2027-04-01 07:47:08+00'::timestamptz),
 ('{prod}','collections_runtime_prod','2027-04-01 07:48:55+00'::timestamptz),
 ('{prod}','experiences_runtime_prod','2027-04-01 07:48:55+00'::timestamptz),
 ('{dev}','experiences_runtime_dev','2027-03-31 06:00:19.647403+00'::timestamptz)"""


def inspect(after, slot):
    expected = "true" if after else "t.client='experiences_runtime_dev'"
    return f"""WITH checked AS ({post if after else prior}), targets(branch,client,expiry) AS ({targets}),
 local_roles AS (SELECT t.*,r.oid FROM targets t JOIN pg_roles r ON r.rolname=t.client
 WHERE t.branch=current_setting('neon.branch_id') AND r.rolcanlogin=({expected})
 AND r.rolvaliduntil=t.expiry AND t.expiry>clock_timestamp() AND r.rolconnlimit=2
 AND r.rolconfig IS NULL AND NOT (r.rolsuper OR r.rolinherit OR r.rolcreaterole OR r.rolcreatedb
 OR r.rolreplication OR r.rolbypassrls) AND has_database_privilege(r.oid,current_database(),'CONNECT')
 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid OR (roleid=r.oid AND member<>'tullyelly_admin'::regrole))
 AND NOT EXISTS(SELECT FROM pg_db_role_setting WHERE setrole=r.oid))
SELECT checked.*,({slot}) AS slot_ok,
 (SELECT count(*) FROM local_roles)=2 AND NOT EXISTS(
 SELECT FROM local_roles l JOIN pg_namespace n ON n.nspname NOT IN ('pg_catalog','information_schema','public')
 WHERE n.nspname !~ '^pg_(temp|toast)' AND has_schema_privilege(l.oid,n.oid,'USAGE,CREATE')) AS isolation_ok,
 NOT EXISTS(SELECT FROM local_roles l CROSS JOIN pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname !~ '^pg_(temp|toast)'
 AND CASE WHEN c.relkind='S' THEN has_sequence_privilege(l.oid,c.oid,'USAGE,SELECT,UPDATE')
 WHEN c.relkind IN ('r','p','v','m','f') THEN has_table_privilege(l.oid,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
 OR has_any_column_privilege(l.oid,c.oid,'SELECT,INSERT,UPDATE,REFERENCES') ELSE false END) AS tables_ok,
 NOT EXISTS(SELECT FROM local_roles l CROSS JOIN pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('collections_api','experiences_api') AND has_function_privilege(l.oid,p.oid,'EXECUTE')) AS methods_ok
 FROM checked"""


def guard(query):
    return f"""DO $login_check$
DECLARE result record;
BEGIN
 PERFORM pg_stat_clear_snapshot();
 SELECT * INTO STRICT result FROM ({query}) checks;
 IF (result.closed_ok AND result.preserved_ok AND result.packet_ok AND result.recorded_ok
 AND result.slot_ok AND result.isolation_ok AND result.tables_ok AND result.methods_ok) IS NOT TRUE
 THEN RAISE EXCEPTION '144 profile mismatch %',row_to_json(result); END IF;
END $login_check$;
"""


unused = "NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '144%')"
before = inspect(False, unused)
change = f"""DO $login$
BEGIN
 CASE current_setting('neon.branch_id')
 WHEN '{dev}' THEN
  ALTER ROLE collections_runtime_dev LOGIN;
 WHEN '{prod}' THEN
  ALTER ROLE collections_runtime_prod LOGIN;
  ALTER ROLE experiences_runtime_prod LOGIN;
 ELSE RAISE EXCEPTION 'Unknown login target';
 END CASE;
END $login$;
"""
canonical = ("-- WU-1663. James only. Login with no writer grants or activation.\nBEGIN;\n" +
             header + guard(before) + change + guard(inspect(True, unused)) + "COMMIT;\n")
ledger = header + guard(inspect(True, unused[:-1] + f" AND filename<>'{name}')"))
digest = sha256(canonical.encode()).hexdigest()
recorded = f"""EXISTS(SELECT FROM dojo.schema_migration WHERE filename='{name}' AND checksum='{digest}'
 AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)"""
for path, data in [(Path("db/migrations") / name, canonical), (ops / "144_assertions.sql", ledger)]:
    if sys.argv[1:] == ["--generate"]:
        with path.open("x") as output:
            output.write(data)
    elif path.read_text() != data:
        raise ValueError(path)
if sys.argv[1:] == ["--before"]:
    print(before + ";")
elif sys.argv[1:] == ["--after"]:
    print(inspect(True, recorded) + ";")
elif sys.argv[1:] not in ([], ["--generate"]):
    raise ValueError("Unknown option")
