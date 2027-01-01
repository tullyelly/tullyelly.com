"""Generate the disabled owner-grant pair offline. Never connect to a database."""
from pathlib import Path
import hashlib
import re
import json
import sys

pins = {
    "collections_link_owner": "67a9f5187fc4a9ec5afafe7905e0e174bd1a9e339d85de0b9dc86f45a6b366cf",
    "collections_sets_owner": "cde1daeaf32dec5d556823662e77b35acc15b252c8da2266468f66209e230d41",
    "experiences_meal_owner": "c7b763a0196796e798c072ef398755d6b2b0b71d5b196d02f2433c21100062cc",
    "experiences_play_owner": "be1c460149b463c463dad62b523fface7ab10e7c3a0f8f0349ffc265dd367998",
    "collections_trade_owner": "ef1f46cbf1e3a9ebacf4bdf4b110b58a36568bf86e6a96b845ba92649bc95345",
    "experiences_listen_owner": "16d24de30c6a12ba2b8e276e02bb119e896bf8d8219f4c8b878a131a917b59ef",
    "experiences_antique_owner": "216e0891139f3b29ea2e4dbef9350b52002910ef73f1bd8f4623670156e8c490"
}
root = Path("db")
prior = (root/"operations/140_assertions.sql").read_text()
sha = hashlib.sha256((root/"migrations/140_grouped_capture.sql").read_bytes()).hexdigest()
base = prior.replace("\n ), actual AS", f",\n('140_grouped_capture.sql','{sha}')\n ), actual AS").replace(
    "filename<>'140_grouped_capture.sql'", "filename<>'141_group_owner_rights.sql'")
owners = ",".join(f"'{r}'" for r in pins)
rights = []
grants = []


def allow(kind, obj, privilege, cols=""):
    suffix = f"({cols})" if cols else ""
    grants.append(f"GRANT {privilege}{suffix} ON {kind} {obj} TO {owner};")
    rights.append(f"('{owner}','{kind}','{obj}','{privilege}','{cols}')")


def table(obj, read="", insert="", update=""):
    if "." not in obj:
        obj = "dojo." + obj
    for mode, cols in [("SELECT",read), ("INSERT",insert), ("UPDATE",update)]:
        if cols:
            allow("TABLE",obj,mode,cols)


for owner in pins:
    group, key, _ = owner.split("_")
    private = group + "_private"
    grants.append(f"\n-- {owner}. UPDATE on one key column permits row locking only in the pinned code.")
    for schema in ("dojo",private,group+"_api"):
        allow("SCHEMA",schema,"USAGE")
    allow("FUNCTION",private+".result_guard_v1(text,boolean)","EXECUTE")
    allow("FUNCTION",f"dojo.xp_{key}_save_v1(uuid,jsonb,text)","EXECUTE")
    table(private+".enrollment","singleton,branch_id,login,actor,enabled,issued_at,expires_at", update="singleton")
    table(private+".operation","operation,enabled,approval,approved_at",update="operation")
    table(private+".result_audit","operation,request_id,caller,fingerprint,result_id",
          "operation,request_id,result_id,fingerprint,approval")
    table(f"xp_{key}_receipt","request_id,digest,response,recorded_at,caller","request_id,digest,response")
    if key != "link":
        table("xp_subject","id,kind,retired_at"+(",canonical,display_name" if key=="listen" else ""),
              "id,kind,canonical,display_name" if key=="listen" else "", "id")
        table("xp_event","id,subject,occurred_on,stop"+(",withdrawn_at" if key=="antique" else ""),
              "subject,kind,occurred_on,stop,actor","id" if key=="antique" else "")
    if key not in ("trade","link"):
        review = key in ("play","listen")
        table("xp_reviewer","id,identity_kind","id,identity_kind,label" if key in ("play","meal") else "")
        table("xp_opinion","id"+(",subject,kind,event,reviewer" if review else ""),
              "subject,kind,reviewer" if key=="play" else "subject,kind,event,reviewer","id" if key=="play" else "")
        table("xp_revision",("opinion,revision,effective_on,score,verdict"+(",assessment" if key=="listen" else "")) if review else "",
              "opinion,kind,revision,effective_on,actor,score"+("" if key=="sets" else ",verdict,answer_code,answer_version")
              +{"play":",reason","listen":",assessment"}.get(key,""))
        if key!="sets":
            table("xp_answer","opinion,revision,code,value" if review else "","opinion,revision,kind,code,version,value")
    if key=="meal":
        table("xp_meal","event,subject,day","event,subject,day,meal_type,cuisine_style,price_range,occasion")
        table("xp_diner","meal","meal,reviewer")
        table("xp_dish","meal","meal,line,dish,order_again")
        table("xp_meal_photo","meal","meal,asset")
    elif key=="antique":
        columns = "event,subject,day,specialty,purchased"
        table("xp_shopping",columns,columns)
        table("xp_booth",insert="visit,label")
        table("xp_find","visit,line,title,booth,acquired,price,currency",
              "visit,line,title,issue,condition,acquired,booth,specialty,price,currency","line")
        columns = "visit,line,linked_on,related,gallery"
        table("xp_find_link",columns,columns)
    elif key=="play":
        table("xp_game","subject")
        table("xp_run","id,run_key","game,run_key")
        columns = "event,subject,day,run,progress,minutes,platform,achievement,completed"
        table("xp_play",columns,columns)
        table("xp_play_companion","event,label","event,label")
    elif key=="listen":
        for obj,columns in [("xp_recording","subject,artist,release_key,edition"),
                            ("xp_subject_tag","subject,tag_id"),("xp_listen","event,subject,day,medium")]:
            table(obj,columns,columns)
    elif key=="trade":
        table("xp_trade","subject,trade_pk")
        table("tcdb_trade","id,trade_id,trade_partner_id")
        table("xp_milestone","event,subject,side","event,subject,day,side")
        table("xp_lot","id","receipt,lot_key,quantity")
        table("xp_processing","event,action","event,subject,day,action,notes,related")
    elif key=="sets":
        table("xp_card_set","subject,header")
        table("set_collector_header","id,total_cards,set_slug",update="id")
        table("set_collector_snapshot","id,set_collector_header_id,cards_owned,snapshot_date",
              "set_collector_header_id,snapshot_date,cards_owned,created_by","cards_owned,updated_at,updated_by")
        allow("SEQUENCE","dojo.set_collector_snapshot_id_seq","USAGE")
        table("xp_set_allocation","snapshot")
        table("xp_set_change","event,snapshot,previous_count,owned","event,snapshot,previous_count,owned,reason")
    elif key=="link":
        for family,source,cols in [
            ("set","set_collector_snapshot","set_collector_header_id,cards_owned,snapshot_date"),
            ("homie","homie_tcdb_snapshot","homie_id,card_count,ranking_at"),
            ("clan","clan_tcdb_snapshot","clan_id,card_count,ranking_at,sport"),
            ("category","card_category_snapshot","category_id,card_count,measured_on")]:
            table(source,"id,"+cols,update="id")
            table(f"xp_{family}_allocation","snapshot,batch","snapshot,batch,evidence")
        table("xp_lot","id,external_day,quantity,visit,receipt,lot_key","lot_key,external_kind,external_day","id")
        table("xp_event","id,occurred_on,withdrawn_at")
        table("xp_batch","id,lot,sorted_on,ordinal,assigned","lot,sorted_on,ordinal,assigned,sorting_confirmed")
    else:
        raise ValueError(owner)

# Project an exact grant set, including grantor, grant option and attribute.
acl = """WITH requested(who,kind,obj,priv,cols) AS (VALUES
""" + ",\n".join(rights) + """
), expected AS (
 SELECT who::regrole::oid grantee, kind,
 CASE kind WHEN 'SCHEMA' THEN to_regnamespace(obj)::oid
 WHEN 'FUNCTION' THEN to_regprocedure(obj)::oid ELSE to_regclass(obj)::oid END target,
 priv, field, 'tullyelly_admin'::regrole::oid grantor,false is_grantable
 FROM requested CROSS JOIN LATERAL unnest(string_to_array(coalesce(nullif(cols,''),'-'),',')) fields(field)
), inventory AS (
 SELECT 'SCHEMA' kind,n.oid target,'-' field,a.* FROM pg_namespace n CROSS JOIN LATERAL aclexplode(n.nspacl) a
 UNION ALL SELECT 'FUNCTION',p.oid,'-',a.* FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) a WHERE a.grantee<>p.proowner
 UNION ALL SELECT CASE WHEN c.relkind='S' THEN 'SEQUENCE' ELSE 'TABLE' END,c.oid,'-',a.*
 FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a
 UNION ALL SELECT 'TABLE',t.attrelid,t.attname::text,a.* FROM pg_attribute t CROSS JOIN LATERAL aclexplode(t.attacl) a
 WHERE t.attacl IS NOT NULL
), actual AS (
 SELECT grantee,kind,target,privilege_type priv,field,grantor,is_grantable
 FROM inventory WHERE grantee IN (SELECT grantee FROM expected)
), differences AS (
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual)
 UNION ALL (SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)
)
"""
# Preflight resolves every column, object and grantor before changing any ACL.
objects = acl.split("), inventory AS")[0] + """)
SELECT FROM expected e
 WHERE target IS NULL OR CASE kind
 WHEN 'FUNCTION' THEN NOT EXISTS(SELECT FROM pg_proc WHERE oid=target AND proowner=grantor)
 WHEN 'SCHEMA' THEN NOT EXISTS(SELECT FROM pg_namespace WHERE oid=target AND nspowner=grantor)
 ELSE NOT EXISTS(SELECT FROM pg_class c WHERE c.oid=target AND c.relowner=grantor AND NOT c.relrowsecurity
 AND ((kind='SEQUENCE' AND c.relkind='S') OR (kind='TABLE' AND c.relkind='r'
 AND EXISTS(SELECT FROM pg_attribute WHERE attrelid=c.oid AND attname=field AND attnum>0 AND NOT attisdropped)
 AND NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid=c.oid AND NOT convalidated)
 AND NOT EXISTS(SELECT FROM pg_index WHERE indrelid=c.oid AND NOT indisvalid)))) END"""
trigger_rows = json.loads('[["collections_private","enrollment","drain_group",19,"O","",null,"collections_private","drain_v1",false,"tullyelly_admin","af29ce2c39bda6fc15b074874d2e1aba8a618e553335656842b9f686cc0c8472"],["collections_private","operation","drain_operation",19,"O","",null,"collections_private","drain_v1",false,"tullyelly_admin","af29ce2c39bda6fc15b074874d2e1aba8a618e553335656842b9f686cc0c8472"],["dojo","card_category_snapshot","trg_audit_card_category_snapshot",23,"O","",null,"dojo","audit_stamp_generic",false,"tullyelly_admin","a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"],["dojo","clan_tcdb_snapshot","trg_audit_clan_tcdb_snapshot",23,"O","",null,"dojo","audit_stamp_generic",false,"tullyelly_admin","a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"],["dojo","clan_tcdb_snapshot","trg_refresh_clan_tcdb_rankings_after_snapshot_row_write",29,"O","",null,"dojo","refresh_clan_tcdb_rankings_after_snapshot_write",true,"tullyelly_admin","105975c3f3f9abeddf7a52383ae404d690e8271766592b02ad9d0d0d6c07bdc5"],["dojo","clan_tcdb_snapshot","trg_refresh_clan_tcdb_rankings_after_snapshot_truncate",32,"O","",null,"dojo","refresh_clan_tcdb_rankings_after_snapshot_write",true,"tullyelly_admin","105975c3f3f9abeddf7a52383ae404d690e8271766592b02ad9d0d0d6c07bdc5"],["dojo","homie_tcdb_snapshot","trg_audit_homie_tcdb_snapshot",23,"O","",null,"dojo","audit_stamp_generic",false,"tullyelly_admin","a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"],["dojo","homie_tcdb_snapshot","trg_refresh_homie_tcdb_rankings_after_snapshot_row_write",29,"O","",null,"dojo","refresh_homie_tcdb_rankings_after_snapshot_write",true,"tullyelly_admin","369d722b0cdc044c73fbef31e512392c713b84275f5d85a696c4824099c2571a"],["dojo","homie_tcdb_snapshot","trg_refresh_homie_tcdb_rankings_after_snapshot_truncate",32,"O","",null,"dojo","refresh_homie_tcdb_rankings_after_snapshot_write",true,"tullyelly_admin","369d722b0cdc044c73fbef31e512392c713b84275f5d85a696c4824099c2571a"],["dojo","set_collector_header","trg_audit_set_collector_header",23,"O","",null,"dojo","audit_stamp_generic",false,"tullyelly_admin","a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"],["dojo","set_collector_header","trg_validate_set_collector_header_counts",23,"O","",null,"dojo","validate_set_collector_progress",false,"tullyelly_admin","6e1e7ee5d9b92a32fb1e7e25f7a1674954783834340351ef2af86c3d3a09274b"],["dojo","set_collector_snapshot","trg_audit_set_collector_snapshot",23,"O","",null,"dojo","audit_stamp_generic",false,"tullyelly_admin","a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"],["dojo","set_collector_snapshot","trg_validate_set_collector_snapshot_counts",23,"O","",null,"dojo","validate_set_collector_progress",false,"tullyelly_admin","6e1e7ee5d9b92a32fb1e7e25f7a1674954783834340351ef2af86c3d3a09274b"],["dojo","tcdb_trade","trg_audit_tcdb_trade",23,"O","",null,"dojo","audit_stamp_generic",false,"tullyelly_admin","a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"],["experiences_private","enrollment","drain_group",19,"O","",null,"experiences_private","drain_v1",false,"tullyelly_admin","c58b5250f0923fbf32a4458e65dc3b09ae1ebef4022c236ed483c9f640d271c5"],["experiences_private","operation","drain_operation",19,"O","",null,"experiences_private","drain_v1",false,"tullyelly_admin","c58b5250f0923fbf32a4458e65dc3b09ae1ebef4022c236ed483c9f640d271c5"]]')
triggers = """SELECT jsonb_agg(jsonb_build_array(ns.nspname,c.relname,t.tgname,t.tgtype,t.tgenabled,t.tgattr::text, t.tgqual::text,fn.nspname,p.proname,p.prosecdef,
 pg_get_userbyid(p.proowner),encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')) ORDER BY ns.nspname,c.relname,t.tgname)
 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_proc p ON p.oid=t.tgfoid
 JOIN pg_namespace ns ON ns.oid=c.relnamespace JOIN pg_namespace fn ON fn.oid=p.pronamespace
 WHERE NOT t.tgisinternal AND t.tgrelid IN (SELECT target FROM expected WHERE kind='TABLE')"""
deps = objects.split("SELECT FROM expected e")[0] + triggers
guard = f"""DO $dependencies$ BEGIN
 IF EXISTS({objects}) OR ({deps}) IS DISTINCT FROM '{json.dumps(trigger_rows)}'::jsonb
 OR pg_get_serial_sequence('dojo.set_collector_snapshot','id')::regclass IS DISTINCT FROM 'dojo.set_collector_snapshot_id_seq'::regclass
 THEN RAISE EXCEPTION '141 grant target, trigger, sequence, index or ownership mismatch'; END IF;
END $dependencies$;
"""
# Preserve the 140 checks. Only the enumerated owner grants may differ.
post = base
for obj in ("p.proowner","c.relowner","n.nspowner"):
    test = "a.grantee<>"+obj
    post=post.replace(test+")",test+f" AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ({owners})))")
post=post.replace("WHERE attrelid=c.oid AND attacl IS NOT NULL",
    f"CROSS JOIN LATERAL aclexplode(attacl) a WHERE attrelid=c.oid AND attacl IS NOT NULL AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ({owners}))")
start=post.index("  OR EXISTS(SELECT FROM pg_namespace n CROSS JOIN LATERAL")
end=post.index("  THEN RAISE EXCEPTION 'Unexpected group role grants",start)
post=post[:start]+"  OR (principal_name NOT IN ("+owners+") AND (\n"+post[start+5:end].strip()+"))\n"+post[end:]
case="CASE principal_name\n"+"".join(f" WHEN '{owner}' THEN '{pin}'\n" for owner,pin in pins.items())
old="'6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30'"
post=post.replace(old,"("+case+" ELSE "+old+" END)").replace(
    "These disabled principals have platform defaults and no application grants.",
    "Retain the platform defaults and verify the exact new application grants separately.")
post += guard + f"""
DO $rights$ BEGIN
 IF EXISTS({acl} SELECT FROM differences)
 THEN RAISE EXCEPTION '141 owner permission mismatch'; END IF;
END $rights$;
"""
pre=base+f"""
DO $pre$ BEGIN
 IF EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '141%')
 THEN RAISE EXCEPTION '141 slot unavailable'; END IF;
END $pre$;
""" + guard
# Reuse the same transaction and locked control rows for both checks.
canonical = "-- WU-1663. Disabled NOLOGIN owners only. No runtime grants or enrollment changes.\nBEGIN;\n"+pre+"DO $grant$ BEGIN\n"+"\n".join(grants)+"\nEND $grant$;\nDO $baseline$"+post.split("DO $baseline$",1)[1]+"COMMIT;\n"
filename="141_group_owner_rights.sql"
files={root/"migrations"/filename:canonical,root/"operations/141_assertions.sql":post}
for path,content in files.items():
    if sys.argv[1:]==['--generate']:
        with path.open('x') as output:
            output.write(content)
    elif path.read_text()!=content:
        raise ValueError(path)

def inspection(after):
    # Reuse each predicate under the exact operator identity. No role switching.
    source=(post if after else pre).split("DO $baseline$")[1]
    head,tail=source.split("DO $isolated$")
    role,rest=tail.split("END $isolated$;")
    expressions=lambda block: re.findall(r"\n +IF (.*?)\s+THEN RAISE EXCEPTION",block,re.S)
    checks=expressions(head)+expressions(rest)
    grants_check,hash_check=expressions(role)
    subjects=role.split('FOREACH principal_name IN ARRAY ')[1].split(' LOOP')[0]
    checks.append(f"""EXISTS(SELECT FROM unnest({subjects}) u(principal_name)
 LEFT JOIN (SELECT oid principal_id,rolname,rolconfig FROM pg_roles) r ON r.rolname=u.principal_name
 WHERE principal_id IS NULL OR rolconfig IS NOT NULL OR ({grants_check}) OR ({hash_check}))""")
    if after:
        checksum=hashlib.sha256(canonical.encode()).hexdigest()
        checks.append(f"""NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename='{filename}'
 AND checksum='{checksum}' AND status='applied' AND checksum_algorithm='sha256' AND applied_at IS NOT NULL AND error_message IS NULL)""")
    if len(checks)!=(20 if after else 19) or any(";" in expr for expr in checks):
        raise ValueError("Unexpected assertion layout")
    rows=",\n".join(f"({i},({expr}))" for i,expr in enumerate(checks,1))
    rows=rows.replace("current_user::regrole","'tullyelly_admin'::regrole")
    return f"""WITH checks(idx,failed) AS (VALUES {rows})
 SELECT current_database() db,current_setting('neon.branch_id') branch,count(*) checks,
 array_agg(idx ORDER BY idx) FILTER(WHERE failed IS NOT FALSE) failures FROM checks;"""


if sys.argv[1:] in (["--before"],["--after"]):
    print(inspection(sys.argv[1]=="--after"))
elif sys.argv[1:] not in ([],["--generate"]):
    raise ValueError("Unknown option")
