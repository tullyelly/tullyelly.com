"""Offline source for WU-1663 migration 140. Default to checking frozen files."""
from pathlib import Path
from hashlib import sha256
import sys
import re

def digest(s):
    return sha256(s.encode()).hexdigest()

def windows(s):
    return digest(s.replace('\n','\r\n'))

def migration(n):
    return next(Path('db/migrations').glob(f'{n}_*.sql')).read_text()

def quote(s):
    assert "'" not in s
    return "'" + s + "'"

def literals(names):
    return ','.join(map(quote, names))

groups = {
    'experiences': {'meal':118, 'antique':119, 'play':121, 'listen':123},
    'collections': {'trade':115, 'sets':116, 'link':117}
}
actor = '3139edc3-2957-4804-aabc-814070eab5d2'
dev, prod = 'br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6'
reads = Path('scripts/automation/card-capture.ts').read_text()
pilot = migration(132)
history = Path('db/operations/139_assertions.sql').read_text()
common = history.split('LOCK TABLE dojo.bricks_day')[0]
hist = history[history.index('DO $baseline$'):history.index(' OR (SELECT count(*) FROM experiences_private.operation)')]
hist = hist.replace('\n ), actual AS', f",\n('139_experience_catchup.sql','{digest(migration(139))}')\n ), actual AS").replace("filename<>'139_experience_catchup.sql'", "filename<>'140_grouped_capture.sql'")
pins = []
sources = []
changes = ''
effects = ''
principals = []
def routine(name, args, types, returns, body, owner='tullyelly_admin'):
    sig = f'{name}({types})'
    mode = 'INVOKER' if owner == 'tullyelly_admin' else 'DEFINER'
    pins.append(f"('{sig}','{owner}','{digest(body)}','{windows(body)}','{returns.split('(')[0].replace('TABLE','record')}',{str(mode=='DEFINER').lower()})")
    transfer = '' if mode == 'INVOKER' else f'ALTER FUNCTION {sig} OWNER TO {owner};\n'
    return f"""CREATE FUNCTION {name}({args}) RETURNS {returns}
LANGUAGE plpgsql SECURITY {mode} SET search_path=pg_catalog,pg_temp AS $body${body}$body$;
{transfer}REVOKE ALL ON FUNCTION {sig} FROM PUBLIC;
"""

role_flags='NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS'
for group, domains in groups.items():
    private=group+'_private'
    api=group+'_api'
    ops={k:('experience.' if group=='experiences' else 'card.')+k+'.save.v1' for k in domains}
    owners={k:f'{group}_{k}_owner' for k in domains}
    principals.extend(owners.values())
    allowed=list(ops.values())
    login=f"CASE current_setting('neon.branch_id') WHEN '{dev}' THEN '{group}_runtime_dev' WHEN '{prod}' THEN '{group}_runtime_prod' END"
    if group=='collections':
        changes+=f"""
CREATE SCHEMA collections_private;
CREATE SCHEMA collections_api;
REVOKE ALL ON SCHEMA collections_private,collections_api FROM PUBLIC;
DO $identity$ BEGIN
 IF current_setting('neon.branch_id')='{dev}' THEN
  CREATE ROLE collections_runtime_dev {role_flags} CONNECTION LIMIT 2;
 ELSE
  CREATE ROLE collections_runtime_prod {role_flags} CONNECTION LIMIT 2;
 END IF;
END $identity$;
CREATE TABLE collections_private.enrollment(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 branch_id text NOT NULL, login name UNIQUE NOT NULL,
 actor uuid NOT NULL REFERENCES auth.users(id) CHECK(actor='{actor}'),
 enabled boolean NOT NULL DEFAULT false, issued_at timestamptz,expires_at timestamptz,
 CHECK((branch_id,login) IN (('{dev}','collections_runtime_dev'),('{prod}','collections_runtime_prod'))),
 CHECK((issued_at IS NULL AND expires_at IS NULL AND NOT enabled) OR
 (issued_at IS NOT NULL AND expires_at IS NOT NULL AND isfinite(issued_at) AND isfinite(expires_at)
 AND expires_at>issued_at AND expires_at-issued_at<=interval '2160 hours'))
);
INSERT INTO collections_private.enrollment(branch_id,login,actor)
SELECT current_setting('neon.branch_id'),{login},'{actor}';
CREATE TABLE collections_private.operation(
 operation text PRIMARY KEY CHECK(operation IN ({literals(allowed)})),
 enabled boolean NOT NULL DEFAULT false, approval uuid UNIQUE, approved_at timestamptz,
 CHECK((enabled AND approval IS NOT NULL AND approved_at IS NOT NULL) OR
 (NOT enabled AND approval IS NULL AND approved_at IS NULL))
);
REVOKE ALL ON collections_private.operation,collections_private.enrollment FROM PUBLIC;
"""
        changes+=routine('collections_private.drain_v1','','','trigger',f"""
BEGIN
 IF NEW.enabled THEN
  PERFORM pg_stat_clear_snapshot();
  IF OLD.enabled OR EXISTS(SELECT FROM pg_stat_activity WHERE usename IN ('collections_runtime_dev','collections_runtime_prod'))
  THEN RAISE EXCEPTION 'Drain Collections before approval'; END IF;
 END IF;
 RETURN NEW;
END;
""")
        changes+="""
CREATE TRIGGER drain_group BEFORE UPDATE ON collections_private.enrollment FOR EACH ROW EXECUTE FUNCTION collections_private.drain_v1();
CREATE TRIGGER drain_operation BEFORE UPDATE ON collections_private.operation FOR EACH ROW EXECUTE FUNCTION collections_private.drain_v1();
"""
        effects+=f"""
 IF (SELECT count(*) FROM collections_private.enrollment)<>1
 OR NOT EXISTS(SELECT FROM collections_private.enrollment e JOIN pg_roles r ON r.rolname=e.login
 WHERE singleton AND NOT enabled AND issued_at IS NULL AND expires_at IS NULL
 AND branch_id=current_setting('neon.branch_id') AND login={login} AND actor='{actor}'
 AND NOT (r.rolcanlogin OR r.rolinherit OR r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls)
 AND r.rolconnlimit=2 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid))
 OR (SELECT count(*) FROM pg_trigger WHERE tgrelid IN ('collections_private.enrollment'::regclass,'collections_private.operation'::regclass)
 AND tgfoid='collections_private.drain_v1()'::regprocedure AND tgenabled='O' AND tgtype=19)<>2
 THEN RAISE EXCEPTION 'Collections enrollment or drain mismatch'; END IF;
"""
    else:
        allowed+=['card.lcs.save.v1','experience.postal.save.v1']
        changes+=f"""
ALTER TABLE experiences_private.operation DROP CONSTRAINT operation_operation_check,
 ADD CONSTRAINT operation_operation_check CHECK(operation IN ({literals(allowed)}));
"""
    changes+=f"""
INSERT INTO {private}.operation(operation) VALUES {','.join('('+quote(x)+')' for x in ops.values())};
-- The result may identify a batch, opinion or event. Validate against the typed receipt.
CREATE TABLE {private}.result_audit(
 operation text NOT NULL REFERENCES {private}.operation CHECK(operation IN ({literals(ops.values())})),
 request_id uuid NOT NULL, result_id uuid NOT NULL, fingerprint text NOT NULL CHECK(fingerprint ~ '^[a-f0-9]{{64}}$'),
 approval uuid NOT NULL, actor uuid NOT NULL DEFAULT '{actor}' CHECK(actor='{actor}'),
 caller name NOT NULL DEFAULT session_user, recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(operation,request_id)
);
REVOKE ALL ON {private}.result_audit FROM PUBLIC;
"""
    mapping=','.join(f"('{owners[k]}','{ops[k]}')" for k in domains)
    guard=pilot.split('CREATE OR REPLACE FUNCTION experiences_private.guard_v1')[1].split('$body$')[1]
    guard=guard[guard.index(' IF writing THEN'):].replace('experiences_private',private)
    changes+=routine(private+'.result_guard_v1','op text,writing boolean','text,boolean','uuid',f"""
DECLARE token uuid;
BEGIN
 IF current_database()<>'tullyelly_db' OR session_user IS DISTINCT FROM ({login})::name
 OR current_setting('transaction_isolation')<>'read committed' OR op IS NULL
 OR (current_user,op) NOT IN ({mapping})
 THEN RAISE EXCEPTION 'WRONG_TARGET' USING ERRCODE='42501'; END IF;
{guard}""")
    effects+=f"""
 IF (SELECT count(*) FROM {private}.operation)<>{len(allowed)}
 OR EXISTS(SELECT FROM {private}.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL
 OR operation NOT IN ({literals(allowed)}))
 OR EXISTS(SELECT FROM {private}.result_audit)
 THEN RAISE EXCEPTION 'Unexpected {group} operation or audit state'; END IF;
"""
    for k,n in domains.items():
        op=ops[k]
        owner=owners[k]
        src=migration(n).split('$save$')[1]
        sources.append(f"('dojo.xp_{k}_save_v1(uuid,jsonb,text)','{digest(src)}','{windows(src)}')")
        read=reads.split(f'"{op}": {{')[1].split('read: `')[1].split('`')[0]
        assert f'xp_{k}_receipt' in read and read.startswith('SELECT r.response')
        name=f'{api}.{k}'
        guarded=f"{private}.result_guard_v1('{op}',"
        changes+=f"""
CREATE ROLE {owner} {role_flags};
GRANT {owner} TO tullyelly_admin WITH INHERIT TRUE, SET TRUE GRANTED BY tullyelly_admin;
GRANT USAGE,CREATE ON SCHEMA {api} TO {owner};
"""
        changes+=routine(name+'_ready_v1','','','uuid',f"""
BEGIN RETURN {guarded}false); END;
""",owner)
        changes+=routine(name+'_commit_v1','p_id uuid,p_hash text','uuid,text','boolean',f"""
BEGIN
 PERFORM {guarded}true);
 IF NOT EXISTS(SELECT FROM {private}.result_audit a JOIN dojo.xp_{k}_receipt r USING(request_id)
 WHERE a.operation='{op}' AND a.request_id=p_id AND a.caller=session_user AND r.caller=session_user
 AND a.fingerprint=p_hash AND r.response->>'fingerprint'=p_hash AND r.response->>'id'=a.result_id::text
 AND r.response->>'requestId'=p_id::text)
 THEN RAISE EXCEPTION 'COMMIT_DENIED' USING ERRCODE='42501'; END IF;
 PERFORM {guarded}true);
 RETURN true;
END;
""",owner)
        changes+=routine(name+'_read_v1','p_id uuid,p_input jsonb','uuid,jsonb','TABLE(receipt jsonb,verified boolean)',f"""
BEGIN
 PERFORM {guarded}false);
 IF EXISTS(SELECT FROM dojo.xp_{k}_receipt r WHERE r.request_id=p_id AND
 (r.caller<>session_user OR r.digest IS DISTINCT FROM sha256(convert_to(p_input::text,'UTF8'))))
 THEN RAISE EXCEPTION 'REQUEST_CONFLICT'; END IF;
 RETURN QUERY SELECT facts.receipt,coalesce(facts.verified,false) AND EXISTS(
 SELECT FROM {private}.result_audit a WHERE a.operation='{op}' AND a.request_id=p_id AND a.caller=session_user
 AND a.fingerprint=facts.receipt->>'fingerprint' AND a.result_id::text=facts.receipt->>'id'
 AND facts.receipt->>'requestId'=p_id::text)
 FROM (
{read}
 ) facts;
END;
""",owner)
        changes+=routine(name+'_save_v1','p_id uuid,p jsonb,p_hash text','uuid,jsonb,text','jsonb',f"""
DECLARE result jsonb; token uuid; replay boolean;
BEGIN
 token:={guarded}true);
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR octet_length(p::text)>16384
 OR p_hash IS NULL OR p_hash !~ '^[a-f0-9]{{64}}$'
 THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_{k}_save_v1:'||p_id,0));
 replay:=EXISTS(SELECT FROM dojo.xp_{k}_receipt WHERE request_id=p_id);
 IF replay THEN PERFORM {name}_commit_v1(p_id,p_hash); END IF;
 result:=dojo.xp_{k}_save_v1(p_id,p,p_hash);
 IF NOT replay THEN
  INSERT INTO {private}.result_audit(operation,request_id,result_id,fingerprint,approval)
  VALUES('{op}',p_id,(result->>'id')::uuid,p_hash,token);
 END IF;
 IF NOT EXISTS(SELECT FROM {name}_read_v1(p_id,p) x WHERE x.verified AND x.receipt=result)
 THEN RAISE EXCEPTION 'FACT_MISMATCH'; END IF;
 PERFORM {name}_commit_v1(p_id,p_hash);
 RETURN result;
END;
""",owner)
        changes+=f'REVOKE ALL ON SCHEMA {api} FROM {owner};\nREVOKE {owner} FROM tullyelly_admin GRANTED BY tullyelly_admin;\n'
        effects+=f" IF EXISTS(SELECT FROM dojo.xp_{k}_receipt) THEN RAISE EXCEPTION 'Unexpected {k} receipts'; END IF;\n"

common+=hist+f"""
 OR EXISTS(SELECT FROM experiences_private.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL)
 OR EXISTS(SELECT FROM experiences_private.audit)
 OR EXISTS(SELECT FROM pg_stat_activity WHERE usename IN ('experiences_runtime_dev','experiences_runtime_prod','collections_runtime_dev','collections_runtime_prod'))
 THEN RAISE EXCEPTION 'Require closed, drained groups'; END IF;
END $baseline$;
"""
invokers=f"""WITH expected(sig,hash,crlf) AS (VALUES
{','.join(sources)})
 SELECT FROM expected e LEFT JOIN pg_proc p ON p.oid=to_regprocedure(sig)
 WHERE p.oid IS NULL OR p.proowner<>'tullyelly_admin'::regrole OR p.prosecdef OR p.prokind<>'f'
 OR p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, pg_temp']
 OR encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') NOT IN (hash,crlf)
 OR p.proacl IS NULL OR EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner)"""
common+=f"""DO $inputs$ BEGIN
 IF EXISTS({invokers}) THEN RAISE EXCEPTION 'Unexpected underlying save implementation or access'; END IF;
END $inputs$;
"""
pre=f"""DO $unused$ BEGIN
 IF EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '140%')
 OR EXISTS(SELECT FROM pg_roles WHERE rolname IN ({literals(principals)}) OR left(rolname,12)='collections_')
 OR EXISTS(SELECT FROM pg_namespace WHERE nspname IN ('collections_api','collections_private'))
 OR (SELECT count(*) FROM experiences_private.operation)<>2
 OR EXISTS(SELECT FROM experiences_private.operation WHERE operation NOT IN ('card.lcs.save.v1','experience.postal.save.v1'))
 OR (SELECT count(*) FROM pg_proc WHERE pronamespace='experiences_api'::regnamespace)<>8
 THEN RAISE EXCEPTION 'Slot, role, operation or schema conflict'; END IF;
END $unused$;
"""
pins_sql=',\n'.join(pins)
reference=Path('db/operations/138_assertions.sql').read_text().split(') native,(')[1]
native,dep=reference.split(') lcs,(')[0].replace("'experiences_lcs_owner'","principal_name").split(') lcs_native,(')
runtime="CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'collections_runtime_dev' ELSE 'collections_runtime_prod' END"
post=f"""LOCK TABLE collections_private.enrollment,collections_private.operation IN SHARE ROW EXCLUSIVE MODE;
DO $effects$ BEGIN
{effects}
 IF (SELECT count(*) FROM pg_roles WHERE rolname IN ({literals(principals)}))<>7
 OR EXISTS(SELECT FROM pg_roles r WHERE r.rolname IN ({literals(principals)}) AND
 (r.rolcanlogin OR r.rolinherit OR r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls
 OR EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid OR (roleid=r.oid AND member<>'tullyelly_admin'::regrole))
 OR EXISTS(SELECT FROM pg_namespace n WHERE n.nspname IN ('experiences_api','collections_api','collections_private','experiences_private')
 AND has_schema_privilege(r.oid,n.oid,'CREATE'))))
 THEN RAISE EXCEPTION 'Unexpected owner privileges'; END IF;
 IF EXISTS(WITH expected(sig,owner_name,hash,crlf,ret,definer) AS (VALUES
{pins_sql})
 SELECT FROM expected e LEFT JOIN pg_proc p ON p.oid=to_regprocedure(sig)
 WHERE p.oid IS NULL OR p.proowner<>owner_name::regrole OR p.prosecdef<>definer OR p.prokind<>'f'
 OR p.prorettype<>ret::regtype OR p.proretset<>(ret='record') OR p.prolang<>(SELECT oid FROM pg_language WHERE lanname='plpgsql')
 OR p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, pg_temp']
 OR encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') NOT IN (hash,crlf)
 OR p.proacl IS NULL OR EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner))
 OR (SELECT count(*) FROM pg_proc WHERE pronamespace IN ('experiences_api'::regnamespace,'collections_api'::regnamespace))<>36
 THEN RAISE EXCEPTION 'Unexpected grouped API or access'; END IF;
 IF EXISTS(SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE ((n.nspname='collections_private' AND c.relkind='r') OR (n.nspname='experiences_private' AND c.relname='result_audit'))
 AND (c.relowner<>current_user::regrole OR c.relrowsecurity OR EXISTS(SELECT FROM aclexplode(c.relacl) a WHERE a.grantee<>c.relowner)
 OR EXISTS(SELECT FROM pg_attribute WHERE attrelid=c.oid AND attacl IS NOT NULL)
 OR EXISTS(SELECT FROM pg_constraint WHERE conrelid=c.oid AND NOT convalidated)
 OR EXISTS(SELECT FROM pg_index WHERE indrelid=c.oid AND NOT indisvalid)))
 OR EXISTS(SELECT FROM pg_namespace n WHERE n.nspname IN ('collections_private','collections_api') AND
 (n.nspowner<>current_user::regrole OR EXISTS(SELECT FROM aclexplode(n.nspacl) a WHERE a.grantee<>n.nspowner)))
 THEN RAISE EXCEPTION 'Unexpected private grants or objects'; END IF;
END $effects$;
-- These disabled principals have platform defaults and no application grants.
DO $isolated$
DECLARE principal_name name; principal_id oid;
BEGIN
 FOREACH principal_name IN ARRAY ARRAY[{literals(principals)},{runtime}] LOOP
  SELECT oid INTO STRICT principal_id FROM pg_roles WHERE rolname=principal_name AND rolconfig IS NULL;
  IF NOT EXISTS(SELECT FROM pg_auth_members WHERE roleid=principal_id AND member='tullyelly_admin'::regrole
    AND grantor='cloud_admin'::regrole AND admin_option AND NOT inherit_option AND NOT set_option)
  OR EXISTS(SELECT FROM pg_auth_members WHERE member=principal_id OR (roleid=principal_id AND
   (member<>'tullyelly_admin'::regrole OR grantor<>'cloud_admin'::regrole OR inherit_option OR set_option)))
  OR EXISTS(SELECT FROM pg_db_role_setting WHERE setrole=principal_id)
  OR EXISTS(SELECT FROM pg_database d CROSS JOIN LATERAL aclexplode(d.datacl) a WHERE a.grantee=principal_id)
  OR EXISTS(SELECT FROM pg_namespace n CROSS JOIN LATERAL aclexplode(n.nspacl) a WHERE a.grantee=principal_id)
  OR EXISTS(SELECT FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a WHERE a.grantee=principal_id)
  OR EXISTS(SELECT FROM pg_attribute t CROSS JOIN LATERAL aclexplode(t.attacl) a WHERE t.attacl IS NOT NULL AND a.grantee=principal_id)
  OR EXISTS(SELECT FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) a WHERE a.grantee=principal_id AND p.proowner<>principal_id)
  THEN RAISE EXCEPTION 'Unexpected group role grants for %',principal_name; END IF;
  IF ({native}) IS DISTINCT FROM '793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319'
  OR ({dep}) IS DISTINCT FROM '6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30'
  THEN RAISE EXCEPTION 'Unexpected native or application dependencies for %',principal_name; END IF;
 END LOOP;
END $isolated$;
"""
files={'db/migrations/140_grouped_capture.sql':'-- WU-1663. Disabled methods only. No credentials, runtime grants or data writes.\nBEGIN;\n'+common+pre+changes+post+'COMMIT;\n',
       'db/operations/140_assertions.sql':common+post}
for path,sql in files.items():
    if sys.argv[1:]==['--generate']:
        if Path(path).exists():
            raise FileExistsError(path)
        Path(path).write_text(sql)
    elif Path(path).read_text()!=sql:
        raise ValueError(path)

def conditions(block, expected):
    expressions = re.findall(r"\n +IF (.*?)\s+THEN RAISE EXCEPTION", block, re.S)
    if len(expressions) != expected or any(';' in e for e in expressions):
        raise ValueError("Unexpected assertion format")
    return expressions


def inspect(after):
    tests = conditions(common.split('DO $baseline$')[1], 3)
    if after:
        tests += conditions(post.split('DO $isolated$')[0], 13)
        grants, platform = conditions(post.split('DO $isolated$')[1], 2)
        tests.append(f"""EXISTS(
 SELECT FROM unnest(ARRAY[{literals(principals)},{runtime}]) AS u(principal_name)
 LEFT JOIN (SELECT oid principal_id,rolname,rolconfig FROM pg_roles) r ON r.rolname=u.principal_name
 WHERE principal_id IS NULL OR rolconfig IS NOT NULL OR ({grants}) OR ({platform}))""")
        checksum = digest(files['db/migrations/140_grouped_capture.sql'])
        tests.append(f"""NOT EXISTS(SELECT FROM dojo.schema_migration
 WHERE filename='140_grouped_capture.sql' AND checksum='{checksum}'
 AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)""")
    else:
        tests += conditions(pre, 1)
        tests += [f'EXISTS(SELECT FROM dojo.xp_{k}_receipt)' for domains in groups.values() for k in domains]
    # The connector differs from the DataGrip operator. Pin the same owner
    # required by the migration's target guard, never the inspection login.
    tests = [expr.replace("current_user::regrole", "'tullyelly_admin'::regrole") for expr in tests]
    checks = ',\n'.join(f"({i+1},({expr}))" for i,expr in enumerate(tests))
    return f"""WITH checks(idx,failed) AS (VALUES {checks})
SELECT current_setting('neon.branch_id') branch,current_database() db,count(*) checks,
 array_agg(idx ORDER BY idx) FILTER(WHERE failed IS NOT FALSE) failures FROM checks;"""


if sys.argv[1:] in (['--before'], ['--after']):
    print(inspect(sys.argv[1]=='--after'))
elif sys.argv[1:] not in ([],['--generate']):
    raise ValueError("Use --before or --after for read-only output")
