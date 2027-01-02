"""Offline shadow reader preparation. Keep all live consumers on their existing sources."""
from hashlib import sha256
from pathlib import Path
import subprocess
import sys

ops = Path("db/operations")
name = "149_experience_trade_readers.sql"
header = (ops/"148_assertions.sql").read_text().split("DO $readers$")[0]
prior = subprocess.check_output([sys.executable,"-I","-B","scripts/experience-readers-148.py","--after"],
                                text=True).strip().removesuffix(";")
tail = "'148_experience_readers.sql'))"
if prior.count(tail)!=1:
    raise ValueError("Unexpected predecessor")
prior = prior.replace(tail,f"'148_experience_readers.sql','{name}'))")
views = {
    "trade": """SELECT t.id,t.trade_id,t.trade_partner_id,t.sent,t.received
 FROM dojo.tcdb_trade t JOIN dojo.xp_trade x ON x.trade_pk=t.id
 JOIN dojo.xp_subject s ON s.id=x.subject AND s.canonical=t.trade_id
 WHERE s.kind='trade' AND s.public AND s.retired_at IS NULL""",
    "trade_day": """SELECT e.id,s.canonical trade_id,e.occurred_on trade_date,m.side
 FROM dojo.xp_subject s JOIN dojo.xp_event e ON e.subject=s.id
 JOIN dojo.xp_milestone m ON m.event=e.id
 WHERE s.kind='trade' AND s.public AND s.retired_at IS NULL
 AND e.public AND e.withdrawn_at IS NULL"""
}
expected = {"trade":"SELECT id,trade_id,trade_partner_id,sent,received FROM dojo.tcdb_trade",
            "trade_day":"SELECT trade_id,trade_date,side FROM dojo.tcdb_trade_day"}
for suffix in ("card_traffic_trade","card_traffic_day","hall_of_fame_induction","hall_of_famer","partner_summary"):
    key = "trade_"+suffix
    original = "dojo.v_tcdb_"+key
    source = Path("db/schema/views",original[5:]+".sql").read_text().strip()
    prefix = "CREATE OR REPLACE VIEW "+original+" AS"
    if not source.startswith(prefix) or not source.endswith(";"):
        raise ValueError(original)
    views[key] = (source[len(prefix):-1].strip()
                  .replace("dojo.tcdb_trade_day ","dojo.v_experience_trade_day ")
                  .replace("dojo.tcdb_trade ","dojo.v_experience_trade ")
                  .replace("dojo.v_tcdb_trade_","dojo.v_experience_trade_"))
    expected[key] = "SELECT * FROM "+original
names = ",".join(f"'v_experience_{key}'" for key in views)
unused = "NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '149%')"
clear = unused[:-1]+f" AND filename<>'{name}')"


def inspect(after,slot):
    checks = []
    definitions = []
    for key,sql in views.items():
        definitions.append(f"v_experience_{key} AS ({sql.replace('dojo.v_experience_', 'v_experience_')})")
        fields = "trade_id,trade_date,side" if key=="trade_day" else "*"
        schema = "dojo." if after else ""
        candidate = f"SELECT {fields} FROM {schema}v_experience_{key}"
        checks.append(f"""NOT EXISTS(WITH original AS ({expected[key]}), shadow AS ({candidate})
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS {key}_parity_ok""")
    compare = ",\n".join(checks)
    ctes = "" if after else "," + ",\n".join(definitions)
    return f"""WITH previous AS ({prior}){ctes}
SELECT previous.*,({slot}) AS trade_ledger_ok,
 (SELECT count(*)={len(views) if after else 0} AND coalesce(bool_and(
 c.relkind='v' AND c.relowner='tullyelly_admin'::regrole
 AND coalesce(c.reloptions @> ARRAY['security_invoker=true','security_barrier=true'],false)
 AND NOT EXISTS(SELECT FROM aclexplode(c.relacl) a WHERE a.grantee<>c.relowner)
 AND NOT EXISTS(SELECT FROM pg_attribute WHERE attrelid=c.oid AND attacl IS NOT NULL)),true)
 FROM pg_class c WHERE c.relnamespace='dojo'::regnamespace AND c.relname IN ({names})) AS trade_views_ok,
 NOT EXISTS(SELECT FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) a
 WHERE defaclrole='tullyelly_admin'::regrole AND defaclobjtype='r'
 AND defaclnamespace IN (0,'dojo'::regnamespace) AND grantee<>defaclrole) AS trade_acl_ok,
 {compare}
FROM previous"""


def guard(query):
    return f"""DO $trade_readers$
DECLARE result record;
BEGIN
 PERFORM pg_stat_clear_snapshot();
 SELECT * INTO STRICT result FROM ({query}) snapshot;
 IF EXISTS(SELECT FROM jsonb_each(to_jsonb(result)) WHERE right(key,3)='_ok' AND value IS DISTINCT FROM 'true'::jsonb)
 THEN RAISE EXCEPTION '149 reader mismatch %',row_to_json(result); END IF;
END $trade_readers$;
"""


before = inspect(False,unused)
change = "".join(f"""CREATE VIEW dojo.v_experience_{key} WITH (security_invoker=true,security_barrier=true) AS
{sql};
REVOKE ALL ON dojo.v_experience_{key} FROM PUBLIC;
""" for key,sql in views.items())
canonical = ("-- WU-1663. James only. Add isolated candidate readers without routing changes.\nBEGIN;\n"
             + header + guard(before) + change + guard(inspect(True,unused)) + "COMMIT;\n")
ledger = header + guard(inspect(True,clear))
digest = sha256(canonical.encode()).hexdigest()
recorded = f"""{clear} AND EXISTS(SELECT FROM dojo.schema_migration WHERE filename='{name}'
 AND checksum='{digest}' AND checksum_algorithm='sha256' AND status='applied'
 AND applied_at IS NOT NULL AND error_message IS NULL)"""
for path,data in [(Path("db/migrations")/name,canonical),(ops/"149_assertions.sql",ledger)]:
    if sys.argv[1:] == ["--generate"]:
        with path.open("x") as output:
            output.write(data)
    elif path.read_text()!=data:
        raise ValueError(path)
if sys.argv[1:] == ["--before"]:
    print(before+";")
elif sys.argv[1:] == ["--after"]:
    print(inspect(True,recorded)+";")
elif sys.argv[1:] not in ([],["--generate"]):
    raise ValueError("Unknown option")
