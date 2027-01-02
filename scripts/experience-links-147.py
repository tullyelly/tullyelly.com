"""Verify the imported Chronicle bytes and emit offline checks for cited links."""
from hashlib import sha256
from pathlib import Path
import re
import subprocess
import sys

ops = Path("db/operations")
name = "147_experience_links.sql"
header = (ops/"146_assertions.sql").read_text().split("DO $visibility$")[0]
header += """LOCK TABLE dojo.xp_passage,dojo.xp_passage_subject,dojo.xp_citation,dojo.xp_fragment IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE dojo.tcdb_trade_partner IN SHARE MODE;
"""
prior = subprocess.check_output([sys.executable,"-I","-B","scripts/experience-public-146.py","--after"],
                                text=True).strip().removesuffix(";")
tail = "'146_experience_public.sql'))"
if prior.count(tail)!=1 or prior.count("m.file_hash,'held'")!=1:
    raise ValueError("Unexpected predecessor")
prior = prior.replace(tail,f"'146_experience_public.sql','{name}'))")
activity = Path("db/diagnostics/experiences/launch-activity.sql").read_text().strip().removesuffix(";")
sections = re.findall(r"^\('([\w-]+)',.*?,(\d+),'(\w{64})','(\w{64})',(\d+),(\d+)\),?$",prior,re.M)
if len(sections)!=16:
    raise ValueError("Unexpected import manifest")
for slug,ordinal,file_hash,section_hash,start,end in sections:
    data = Path("content/chronicles",slug+".mdx").read_bytes()
    if (sha256(data).hexdigest()!=file_hash or
        sha256(data[int(start):int(end)]).hexdigest()!=section_hash or
        b"draft: false" not in data.split(b"---",2)[1].splitlines()):
        raise ValueError(f"Review source changed: {slug} section {ordinal}")

unused = "NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '147%')"
clear = unused[:-1]+f" AND filename<>'{name}')"


def inspect(after,slot):
    base = prior.replace("m.file_hash,'held'","m.file_hash,'published'") if after else prior
    projection = activity if after else activity.replace("p.verified AND d.status='published'",
                                                       "NOT p.verified AND d.status='held'")
    return f"""WITH baseline AS ({base}), comparison AS ({projection})
SELECT b.*,({slot}) AS links_ledger_ok,
 (a.live_rows=a.projected_rows AND a.missing_rows=0 AND a.extra_rows=0) AS activity_ok,
 (NOT EXISTS(SELECT FROM pg_trigger WHERE NOT tgisinternal
 AND tgrelid IN ('dojo.xp_document'::regclass,'dojo.xp_passage'::regclass))
 AND (SELECT count(*)=15 FROM dojo.xp_document)
 AND (SELECT count(*)=15 AND count(DISTINCT passage)=15 FROM dojo.xp_citation)
 AND (SELECT count(*)=16 AND bool_and(p.verified=({str(after).lower()} AND EXISTS(
 SELECT FROM dojo.xp_citation c WHERE c.passage=p.id))) FROM dojo.xp_passage p)) AS links_ok
FROM baseline b CROSS JOIN comparison a"""


def guard(query):
    return f"""DO $links$
DECLARE result record;
BEGIN
 PERFORM pg_stat_clear_snapshot();
 SELECT * INTO STRICT result FROM ({query}) snapshot;
 IF EXISTS(SELECT FROM jsonb_each(to_jsonb(result)) WHERE right(key,3)='_ok' AND value IS DISTINCT FROM 'true'::jsonb)
 THEN RAISE EXCEPTION '147 link mismatch %',row_to_json(result); END IF;
END $links$;
"""


before = inspect(False,unused)
change = """UPDATE dojo.xp_document d SET status='published'
 WHERE status='held' AND EXISTS(SELECT FROM dojo.xp_passage p JOIN dojo.xp_citation c ON c.passage=p.id
 WHERE p.document=d.id);
UPDATE dojo.xp_passage p SET verified=true WHERE EXISTS(SELECT FROM dojo.xp_citation c WHERE c.passage=p.id);
"""
canonical = ("-- WU-1663. James only. Mirror published Chronicle citations. No writer changes.\nBEGIN;\n"
             + header + guard(before) + change + guard(inspect(True,unused)) + "COMMIT;\n")
ledger = header + guard(inspect(True,clear))
digest = sha256(canonical.encode()).hexdigest()
recorded = f"""{clear} AND EXISTS(SELECT FROM dojo.schema_migration WHERE filename='{name}'
 AND checksum='{digest}' AND checksum_algorithm='sha256' AND status='applied'
 AND applied_at IS NOT NULL AND error_message IS NULL)"""
for path,data in [(Path("db/migrations")/name,canonical),(ops/"147_assertions.sql",ledger)]:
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
