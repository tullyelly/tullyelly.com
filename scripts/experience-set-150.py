"""Offline generation. Production needs this import before the unchanged 149 pair."""
from pathlib import Path
from hashlib import sha256
import subprocess
import sys

ops = Path("db/operations")
name = "150_experience_set_delta.sql"
header = (ops/"149_assertions.sql").read_text().split("DO $trade_readers$")[0]


def profile(stage):
    return subprocess.check_output([sys.executable,"-I","-B","scripts/experience-trade-readers-149.py",stage],
                                   text=True).strip().removesuffix(";")


before = profile("--before")
after = profile("--after")
pinned = """SELECT FROM dojo.set_collector_header h JOIN dojo.set_collector_snapshot s
 ON s.set_collector_header_id=h.id
 WHERE h.id=1106 AND s.id=1303 AND h.set_slug='2022-23-prizm-monopoly-starter'
 AND h.rating IS NULL AND s.tcdb_trade_id IS NULL
 AND encode(sha256(convert_to(to_jsonb(h)::text,'UTF8')),'hex')='946ec7f3de9505dda0b6057b0c47d2718f0ebd46f358b5f268706a36b7b422e0'
 AND encode(sha256(convert_to(to_jsonb(s)::text,'UTF8')),'hex')='fd90e3dab153025fcd222edebbaaf256993b38aec6ef0f55e8140b4ae6f28574'"""
change = """IF NOT EXISTS("""+pinned+""")
 OR EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '149%')
 OR EXISTS(SELECT FROM pg_trigger WHERE NOT tgisinternal AND tgrelid IN
 ('dojo.xp_subject'::regclass,'dojo.xp_alias'::regclass,'dojo.xp_card_set'::regclass,
 'dojo.xp_origin'::regclass,'dojo.xp_import_digest'::regclass))
 THEN RAISE EXCEPTION '150 changed sources, triggers or 149 history'; END IF;
 INSERT INTO dojo.xp_subject(kind,canonical,display_name,url,public)
 SELECT 'sets',set_slug,set_name,tcdb_set_url,true FROM dojo.set_collector_header WHERE id=1106
 RETURNING id INTO STRICT sid;
 INSERT INTO dojo.xp_alias(kind,namespace,token,subject,evidence)
 VALUES('sets','canonical','2022-23-prizm-monopoly-starter',sid,'original key');
 INSERT INTO dojo.xp_card_set(subject,header) VALUES(sid,1106);
"""
for table,key in [("set_collector_header",1106),("set_collector_snapshot",1303)]:
    change += f""" INSERT INTO dojo.xp_origin(relation_name,source_id,created_at,created_by,updated_at,updated_by)
 SELECT '{table}',id,created_at,created_by::text,updated_at,updated_by::text FROM dojo.{table} WHERE id={key};
 INSERT INTO dojo.xp_import_digest(relation_name,source_id,digest)
 SELECT '{table}',id,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.{table} src WHERE id={key};
"""
check = """IF (SELECT count(*) FROM jsonb_each(to_jsonb(result)) WHERE right(key,3)='_ok')<>33
 OR EXISTS(SELECT FROM jsonb_each(to_jsonb(result)) WHERE right(key,3)='_ok' AND value IS DISTINCT FROM 'true'::jsonb)
 THEN RAISE EXCEPTION '150 reconciliation failed %',row_to_json(result); END IF;"""
canonical = f"""-- WU-1663. Development validates 149. Production imports only the pinned missing set.
-- Production must complete 149 and its ledger before recording 150.
BEGIN;
{header}DO $delta$
DECLARE sid uuid; result record;
BEGIN
 IF EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '150%')
 THEN RAISE EXCEPTION '150 occupied'; END IF;
 PERFORM pg_stat_clear_snapshot();
 IF current_setting('neon.branch_id')='br-withered-snow-aea0yck6' THEN
 {change}
 SELECT * INTO STRICT result FROM ({before}) pre149;
 ELSE
 SELECT * INTO STRICT result FROM ({after}) post149;
 END IF;
 {check}
END $delta$;
COMMIT;
"""
tail = "'149_experience_trade_readers.sql'))"
if after.count(tail)!=1:
    raise ValueError("Unexpected 149 profile")
current = after.replace(tail,f"'149_experience_trade_readers.sql','{name}'))")
condition = f"""(current_setting('neon.branch_id')='br-crimson-fog-ae22ws22' OR EXISTS({pinned}))"""
ledger = f"""{header}DO $delta$
DECLARE result record;
BEGIN
 PERFORM pg_stat_clear_snapshot();
 IF NOT {condition} THEN RAISE EXCEPTION '150 source mismatch'; END IF;
 SELECT * INTO STRICT result FROM ({current}) post149;
 {check}
END $delta$;
"""
for path,data in [(Path("db/migrations")/name,canonical),(ops/"150_assertions.sql",ledger)]:
    if sys.argv[1:] == ["--generate"]:
        with path.open("x") as output:
            output.write(data)
    elif path.read_text()!=data:
        raise ValueError(path)
if sys.argv[1:] == ["--after"]:
    print(f"""SELECT v.*,({condition} AND EXISTS(SELECT FROM dojo.schema_migration WHERE filename='{name}'
 AND checksum='{sha256(canonical.encode()).hexdigest()}' AND status='applied' AND checksum_algorithm='sha256'
 AND error_message IS NULL AND applied_at IS NOT NULL)) AS delta_ok FROM ({current}) v;""")
elif sys.argv[1:] not in ([],["--generate"]):
    raise ValueError("Unknown option")
