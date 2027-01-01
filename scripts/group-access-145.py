"""Offline only. Bind the nine guarded APIs without changing operation decisions."""
from hashlib import sha256
from pathlib import Path
import subprocess
import sys

ops = Path("db/operations")
name = "145_group_access.sql"
header = (ops/"144_assertions.sql").read_text().split("DO $login_check$")[0]
prior = subprocess.check_output([sys.executable,"-I","-B","scripts/group-login-144.py","--after"],
                                text=True).strip().removesuffix(";")
groups = {"experiences": ["lcs","postal","meal","antique","play","listen"],
          "collections": ["trade","sets","link"]}
methods = {"ready":"","save":"uuid,jsonb,text","commit":"uuid,text","read":"uuid,jsonb"}
values = []
owners = []
commands = []
for group, operations in groups.items():
    schema = group + "_api"
    signatures = []
    for op in operations:
        owner = f"{group}_{op}_owner"
        owners.append(owner)
        for method,args in methods.items():
            sig = f"{schema}.{op}_{method}_v1({args})"
            values.append(f"('{group}','{sig}','{owner}')")
            signatures.append(sig)
    commands.append(f""" EXECUTE format('GRANT USAGE ON SCHEMA {schema} TO %I','{group}_runtime_'||env);
 EXECUTE format('GRANT EXECUTE ON FUNCTION {','.join(signatures)} TO %I','{group}_runtime_'||env);""")
owner_list = ",".join(owners)
change = f"""GRANT {owner_list} TO tullyelly_admin WITH INHERIT TRUE, SET FALSE GRANTED BY tullyelly_admin;
DO $access$
DECLARE env text := CASE current_setting('neon.branch_id')
 WHEN 'br-crimson-fog-ae22ws22' THEN 'dev' WHEN 'br-withered-snow-aea0yck6' THEN 'prod' END;
BEGIN
{chr(10).join(commands)}
END $access$;
REVOKE {owner_list} FROM tullyelly_admin GRANTED BY tullyelly_admin;
"""

# Only replace previous denials that become positive checks. Compare every
# runtime ACL row, grantor and grant option independently in both profiles.
def once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(old)
    return text.replace(old,new)


post = once(prior, "'144_group_login.sql'))", f"'144_group_login.sql','{name}'))")
# Limit this exception to the API inventory. Invoker ACLs stay unchanged.
start = post.index("WHERE p.oid IS NULL OR p.proowner<>owner_name::regrole")
end = post.index("OR (SELECT count(*) FROM pg_proc WHERE pronamespace", start)
api = once(post[start:end], "a.grantee<>p.proowner AND a.grantee NOT IN",
           """a.grantee<>p.proowner
 AND NOT EXISTS(SELECT FROM api_plan x WHERE x.fn=p.oid AND x.account=a.grantee)
 AND a.grantee NOT IN""")
post = post[:start] + api + post[end:]
post = once(post,"a.grantee<>n.nspowner AND a.grantee NOT IN",
            "a.grantee<>n.nspowner AND NOT EXISTS(SELECT FROM api_plan x WHERE x.ns=n.oid AND x.account=a.grantee) AND a.grantee NOT IN")
post = once(post,"aclexplode(n.nspacl) a WHERE a.grantee=principal_id)",
            "aclexplode(n.nspacl) a WHERE a.grantee=principal_id AND NOT EXISTS(SELECT FROM api_plan x WHERE x.ns=n.oid AND x.account=principal_id))")
post = once(post,"a.grantee=principal_id AND p.proowner<>principal_id",
            "a.grantee=principal_id AND p.proowner<>principal_id AND NOT EXISTS(SELECT FROM api_plan x WHERE x.fn=p.oid AND x.account=principal_id)")
post = once(post,"false) AS pilot_ok","true) AS pilot_ok")
post = once(post,"(false AND r.rolname=client AND p.oid IN (SELECT to_regprocedure(sig) FROM methods))",
            "EXISTS(SELECT FROM api_plan x WHERE x.account=r.oid AND x.fn=p.oid)")
post = once(post,"'experiences_api','USAGE') IS NOT DISTINCT FROM false",
            "'experiences_api','USAGE') IS NOT DISTINCT FROM true")
post = once(post,"AND has_schema_privilege(l.oid,n.oid,'USAGE,CREATE')",
            """AND (has_schema_privilege(l.oid,n.oid,'CREATE') OR has_schema_privilege(l.oid,n.oid,'USAGE')
 IS DISTINCT FROM EXISTS(SELECT FROM api_plan x WHERE x.account=l.oid AND x.ns=n.oid))""")
post = once(post,"has_function_privilege(l.oid,p.oid,'EXECUTE')) AS methods_ok",
            """has_function_privilege(l.oid,p.oid,'EXECUTE') IS DISTINCT FROM
 EXISTS(SELECT FROM api_plan x WHERE x.account=l.oid AND x.fn=p.oid)) AS methods_ok""")

plan = """WITH clients(domain,account) AS (
 SELECT 'experiences',login::regrole::oid FROM experiences_private.enrollment
 UNION ALL SELECT 'collections',login::regrole::oid FROM collections_private.enrollment),
 api_plan AS (SELECT account,(domain||'_api')::regnamespace::oid ns,sig::regprocedure::oid fn,
 owner_name::regrole::oid owner_id FROM clients JOIN (VALUES
 """ + ",\n ".join(values) + """) v(domain,sig,owner_name) USING(domain)),
 inventory AS (
 SELECT 'schema' kind,n.oid obj,a.* FROM pg_namespace n CROSS JOIN LATERAL aclexplode(n.nspacl) a
 UNION ALL SELECT 'function',p.oid,a.* FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) a),
 observed AS (SELECT * FROM inventory WHERE grantee IN (SELECT account FROM clients)),
 planned AS (
 SELECT DISTINCT 'schema'::text kind,ns obj,'tullyelly_admin'::regrole::oid grantor,account grantee,'USAGE'::text privilege_type,false is_grantable FROM api_plan
 UNION ALL SELECT 'function',fn,owner_id,account,'EXECUTE',false FROM api_plan)"""


def inspect(after, slot):
    expected = "planned" if after else "(SELECT * FROM planned WHERE false) empty_plan"
    return f"""{plan}, delta AS (
 (SELECT * FROM observed EXCEPT ALL SELECT * FROM {expected})
 UNION ALL (SELECT * FROM {expected} EXCEPT ALL SELECT * FROM observed)),
 base AS ({post if after else prior})
 SELECT base.*,({slot}) AS access_ledger_ok,
 (SELECT count(*) FROM planned)=38 AND NOT EXISTS(SELECT FROM delta)
 AND NOT EXISTS(SELECT FROM api_plan x JOIN pg_proc p ON p.oid=x.fn JOIN pg_namespace n ON n.oid=x.ns
 WHERE p.proowner<>x.owner_id OR p.pronamespace<>x.ns OR NOT p.prosecdef OR n.nspowner<>'tullyelly_admin'::regrole
 OR EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner AND a.grantee<>x.account))
 AND NOT EXISTS(SELECT FROM clients c CROSS JOIN pg_class t CROSS JOIN LATERAL aclexplode(t.relacl) a WHERE a.grantee=c.account)
 AND NOT EXISTS(SELECT FROM clients c CROSS JOIN pg_attribute t CROSS JOIN LATERAL aclexplode(t.attacl) a WHERE t.attacl IS NOT NULL AND a.grantee=c.account)
 AS access_ok FROM base"""


def guard(q):
    return f"""DO $verify_access$
DECLARE result record;
BEGIN
 PERFORM pg_stat_clear_snapshot();
 SELECT * INTO STRICT result FROM ({q}) profile;
 IF (result.closed_ok AND result.preserved_ok AND result.packet_ok AND result.recorded_ok
 AND result.slot_ok AND result.isolation_ok AND result.tables_ok AND result.methods_ok
 AND result.access_ledger_ok AND result.access_ok) IS NOT TRUE
 THEN RAISE EXCEPTION '145 access mismatch %',row_to_json(result); END IF;
END $verify_access$;
"""


unused = "NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '145%')"
before = inspect(False,unused)
canonical = ("-- WU-1663. James only. Grant guarded API access. All approvals stay disabled.\nBEGIN;\n"+
             header+guard(before)+change+guard(inspect(True,unused))+"COMMIT;\n")
ledger = header+guard(inspect(True,unused[:-1]+f" AND filename<>'{name}')"))
digest = sha256(canonical.encode()).hexdigest()
recorded = f"""EXISTS(SELECT FROM dojo.schema_migration WHERE filename='{name}' AND checksum='{digest}'
 AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)"""
for path,data in [(Path("db/migrations")/name,canonical),(ops/"145_assertions.sql",ledger)]:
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
