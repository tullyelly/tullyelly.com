"""Offline generation and read-only inspection for WU-1663."""
from hashlib import sha256
from pathlib import Path
import subprocess
import sys

ops = Path("db/operations")
name = "146_experience_public.sql"
legacy = (ops/"139_assertions.sql").read_text()
header = (ops/"145_assertions.sql").read_text().split("DO $verify_access$")[0]
header += "\n".join(legacy.splitlines()[12:14]) + """
LOCK TABLE dojo.xp_opinion,dojo.xp_revision,dojo.xp_reviewer IN SHARE ROW EXCLUSIVE MODE;
"""
parity = legacy.split(" INTO failed FROM (")[1].split(" ) checks WHERE differences<>0")[0]
prior = subprocess.check_output([sys.executable,"-I","-B","scripts/group-access-145.py","--after"],
                                text=True).strip().removesuffix(";")
tail = "'145_group_access.sql'))"
if prior.count(tail) != 1 or parity.count(" AS differences") != 27:
    raise ValueError("Unexpected predecessor")
prior = prior.replace(tail, f"'145_group_access.sql','{name}'))")
unused = "NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '146%')"


def inspect(public, slot):
    flag = str(public).lower()
    return f"""WITH profile AS ({prior}), comparisons AS ({parity})
SELECT profile.*,({slot}) AS publication_ledger_ok,
 (SELECT count(*)=27 AND bool_and(differences=0) FROM comparisons) AS parity_ok,
 (SELECT count(*)=3 FROM pg_attrdef d JOIN pg_attribute a
 ON a.attrelid=d.adrelid AND a.attnum=d.adnum
 WHERE d.adrelid IN ('dojo.xp_subject'::regclass,'dojo.xp_event'::regclass,'dojo.xp_revision'::regclass)
 AND a.attname='public' AND a.attnotnull AND pg_get_expr(d.adbin,d.adrelid)='{flag}') AS defaults_ok,
 (NOT EXISTS(SELECT FROM pg_trigger WHERE NOT tgisinternal AND tgrelid IN
 ('dojo.xp_subject'::regclass,'dojo.xp_event'::regclass,'dojo.xp_revision'::regclass))
 AND NOT EXISTS(SELECT FROM dojo.xp_subject WHERE public IS DISTINCT FROM {flag} OR retired_at IS NOT NULL)
 AND NOT EXISTS(SELECT FROM dojo.xp_event WHERE public IS DISTINCT FROM {flag} OR withdrawn_at IS NOT NULL
 OR source_id IS NULL OR source_table NOT IN ('bricks_day','lcs_day','usps_day','tcdb_trade_day'))
 AND NOT EXISTS(SELECT FROM dojo.xp_opinion) AND NOT EXISTS(SELECT FROM dojo.xp_revision)
 AND (SELECT count(*)=1 AND bool_and(identity_kind='owner') FROM dojo.xp_reviewer)) AS imported_ok
FROM profile"""


def guard(query):
    return f"""DO $visibility$
DECLARE result record;
BEGIN
 PERFORM pg_stat_clear_snapshot();
 SELECT * INTO STRICT result FROM ({query}) snapshot;
 IF EXISTS(SELECT FROM jsonb_each(to_jsonb(result)) WHERE right(key,3)='_ok' AND value IS DISTINCT FROM 'true'::jsonb)
 THEN RAISE EXCEPTION '146 publication mismatch %',row_to_json(result); END IF;
END $visibility$;
"""


before = inspect(False,unused)
change = """ALTER TABLE dojo.xp_subject ALTER COLUMN public SET DEFAULT true;
ALTER TABLE dojo.xp_event ALTER COLUMN public SET DEFAULT true;
ALTER TABLE dojo.xp_revision ALTER COLUMN public SET DEFAULT true;
UPDATE dojo.xp_subject SET public=true WHERE NOT public AND retired_at IS NULL;
UPDATE dojo.xp_event SET public=true WHERE NOT public AND withdrawn_at IS NULL AND source_id IS NOT NULL;
"""
canonical = ("-- WU-1663. James only. Publish imported collection facts. Preserve consent and access.\nBEGIN;\n"
             + header + guard(before) + change + guard(inspect(True,unused)) + "COMMIT;\n")
clear = unused[:-1]+f" AND filename<>'{name}')"
ledger = header + guard(inspect(True,clear))
digest = sha256(canonical.encode()).hexdigest()
recorded = f"""{clear} AND EXISTS(SELECT FROM dojo.schema_migration WHERE filename='{name}'
 AND checksum='{digest}' AND checksum_algorithm='sha256' AND status='applied'
 AND applied_at IS NOT NULL AND error_message IS NULL)"""
for path,data in [(Path("db/migrations")/name,canonical),(ops/"146_assertions.sql",ledger)]:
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
