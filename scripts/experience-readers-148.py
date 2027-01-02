"""Offline shadow reader preparation. Keep all live consumers on their existing sources."""
from hashlib import sha256
from pathlib import Path
import subprocess
import sys

ops = Path("db/operations")
sources = Path("db/diagnostics/experiences")
name = "148_experience_readers.sql"
header = (ops/"147_assertions.sql").read_text().split("DO $links$")[0]
prior = subprocess.check_output([sys.executable,"-I","-B","scripts/experience-links-147.py","--after"],
                                text=True).strip().removesuffix(";")
tail = "'147_experience_links.sql'))"
if prior.count(tail)!=1:
    raise ValueError("Unexpected predecessor")
prior = prior.replace(tail,f"'147_experience_links.sql','{name}'))")
activity = (sources/"launch-activity.sql").read_text().split("), live AS (")[0]+") SELECT * FROM candidate"
ratings = (sources/"public-ratings.sql").read_text().strip().removesuffix(";")
visits = []
legacy = []
for kind,extension,detail,slug,title,city,url in [
    ("lcs","shop","visit","lcs_slug","lcs_name","city","url"),
    ("usps","office","postal","city_slug","city_name","NULL::text","NULL::text"),
]:
    visits.append(f"""SELECT s.kind,s.canonical slug,s.display_name title,
 {'x.city' if kind=='lcs' else city} city,x.state,{'s.url' if kind=='lcs' else url} url,
 h.score rating,v.occurred_on visit_date
 FROM dojo.xp_subject s JOIN dojo.xp_{extension} x ON x.subject=s.id
 LEFT JOIN dojo.xp_historical_score h ON h.subject=s.id AND h.source_table='{kind}_header'
 AND h.source_id=x.legacy_id AND h.attribution='undated'
 LEFT JOIN (SELECT e.subject,e.occurred_on FROM dojo.xp_event e
 JOIN dojo.xp_{detail} d ON d.event=e.id WHERE e.public AND e.withdrawn_at IS NULL) v ON v.subject=s.id
 WHERE s.kind='{kind}' AND s.public AND s.retired_at IS NULL""")
    legacy.append(f"""SELECT '{kind}'::text kind,h.{slug} slug,h.{title} title,
 {'h.city' if kind=='lcs' else city} city,h.state,{'h.url' if kind=='lcs' else url} url,h.rating,d.visit_date
 FROM dojo.{kind}_header h LEFT JOIN dojo.{kind}_day d ON d.{kind}_header_id=h.id""")

views = {"activity":activity,"visits":"\nUNION ALL\n".join(visits),"ratings":ratings}
names = ",".join(f"'v_experience_{key}'" for key in views)
expected = {"activity":"SELECT * FROM dojo.v_shaolin_site_activity",
            "visits":"\nUNION ALL\n".join(legacy),"ratings":ratings}
unused = "NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '148%')"
clear = unused[:-1]+f" AND filename<>'{name}')"


def inspect(after,slot):
    checks = []
    for key,sql in views.items():
        candidate = f"SELECT * FROM dojo.v_experience_{key}" if after else sql
        checks.append(f"""NOT EXISTS(WITH original AS ({expected[key]}), shadow AS ({candidate})
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS {key}_parity_ok""")
    compare = ",\n".join(checks)
    return f"""WITH previous AS ({prior})
SELECT previous.*,({slot}) AS readers_ledger_ok,
 (SELECT count(*)={len(views) if after else 0} AND coalesce(bool_and(
 c.relkind='v' AND c.relowner='tullyelly_admin'::regrole
 AND coalesce(c.reloptions @> ARRAY['security_invoker=true','security_barrier=true'],false)
 AND NOT EXISTS(SELECT FROM aclexplode(c.relacl) a WHERE a.grantee<>c.relowner)
 AND NOT EXISTS(SELECT FROM pg_attribute WHERE attrelid=c.oid AND attacl IS NOT NULL)),true)
 FROM pg_class c WHERE c.relnamespace='dojo'::regnamespace AND c.relname IN ({names})) AS views_ok,
 NOT EXISTS(SELECT FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) a
 WHERE defaclrole='tullyelly_admin'::regrole AND defaclobjtype='r'
 AND defaclnamespace IN (0,'dojo'::regnamespace) AND grantee<>defaclrole) AS defaults_acl_ok,
 {compare}
FROM previous"""


def guard(query):
    return f"""DO $readers$
DECLARE result record;
BEGIN
 PERFORM pg_stat_clear_snapshot();
 SELECT * INTO STRICT result FROM ({query}) snapshot;
 IF EXISTS(SELECT FROM jsonb_each(to_jsonb(result)) WHERE right(key,3)='_ok' AND value IS DISTINCT FROM 'true'::jsonb)
 THEN RAISE EXCEPTION '148 reader mismatch %',row_to_json(result); END IF;
END $readers$;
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
for path,data in [(Path("db/migrations")/name,canonical),(ops/"148_assertions.sql",ledger)]:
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
