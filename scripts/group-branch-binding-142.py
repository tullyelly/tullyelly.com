"""Render and verify the closed Experiences transition offline."""
from hashlib import sha256
from pathlib import Path
import subprocess
import sys

db = Path("db")
name = "142_group_branch_binding.sql"
dev = "br-crimson-fog-ae22ws22"
prod = "br-withered-snow-aea0yck6"
actor = "3139edc3-2957-4804-aabc-814070eab5d2"
old_drain = "c58b5250f0923fbf32a4458e65dc3b09ae1ebef4022c236ed483c9f640d271c5"
old_guard = "53ddb32996c718f30f930567961d52e854dcac5564e6bb376e05afdfdb53dc62"
pilot = [
  [
    "lcs_commit_v1",
    "uuid, text",
    "aea33bba9e015a24465a2d304135d044485a8c674420a198ca782e18d9fc4346"
  ],
  [
    "lcs_read_v1",
    "uuid, jsonb",
    "e759bc86159b59e1b3ca1d5791eaa971d9005366653ea8b160540ae41efac4ec"
  ],
  [
    "lcs_ready_v1",
    "",
    "d5728ca7b2b0203b2ff75305fd9bcf1acbc29349bc8bbdb62cfa6c2378216203"
  ],
  [
    "lcs_save_v1",
    "uuid, jsonb, text",
    "5ce3d5e1046654ca2d3b73bb483b6bce3bdedb696bacc9c1031213c82ae731df"
  ],
  [
    "postal_commit_v1",
    "uuid, text",
    "d1413e511dda53575be99d7fc43892c29056f8b80039f983bf610f2d12898b09"
  ],
  [
    "postal_read_v1",
    "uuid, jsonb",
    "3e7539cd6037d75d0592de8b30b6c22b6b9efc09d044589b0bbc4ca7564352f1"
  ],
  [
    "postal_ready_v1",
    "",
    "a3f92fd7e8021a199972d7d820e1d8c5702096fb9885c0ce36585f883c01a758"
  ],
  [
    "postal_save_v1",
    "uuid, jsonb, text",
    "964a8f355582d15012a1bf6f2f20d651771c10c8eae649f971c43fe6c0709570"
  ]
]


def digest(text):
    return sha256(text.encode()).hexdigest()


def hashes(body):
    return (digest(body), digest(body.replace("\n", "\r\n")))


def fixed_replace(value, before, after):
    if value.count(before) != 1:
        raise ValueError("Unexpected source layout")
    return value.replace(before, after)


# Keep the locking, expiry, approval and session checks from the installed pilot.
source = (db / "migrations/132_experiences_session_guard.sql").read_text()
original = source.split("FUNCTION experiences_private.guard_v1(")[1].split("$body$")[1]
if old_guard not in hashes(original):
    raise ValueError("Guard source mismatch")
binding = f"""CASE current_setting('neon.branch_id',true)
 WHEN '{dev}' THEN 'experiences_runtime_dev'
 WHEN '{prod}' THEN 'experiences_runtime_prod' END"""
guard = fixed_replace(original, f"""session_user<>'experiences_runtime_dev'
 OR current_setting('neon.branch_id',true) IS DISTINCT FROM '{dev}'""",
                      f"""session_user IS DISTINCT FROM ({binding})::name
 OR op IS NULL OR writing IS NULL""")
drain = f"""
DECLARE expected_login name := {binding};
BEGIN
 IF NEW.enabled THEN
  PERFORM pg_stat_clear_snapshot();
  IF current_database()<>'tullyelly_db' OR expected_login IS NULL OR OLD.enabled
  OR EXISTS(SELECT FROM pg_stat_activity WHERE usename IN ('experiences_runtime_dev','experiences_runtime_prod'))
  THEN RAISE EXCEPTION 'Stop and drain Experiences before enabling'; END IF;
  IF TG_TABLE_NAME='enrollment' THEN
   IF NEW.login IS DISTINCT FROM expected_login OR NEW.branch_id IS DISTINCT FROM current_setting('neon.branch_id')
   OR NEW.actor IS DISTINCT FROM '{actor}'::uuid
   THEN RAISE EXCEPTION 'Invalid Experiences enrollment'; END IF;
  ELSIF TG_TABLE_NAME='operation' THEN
   IF NOT EXISTS(SELECT FROM experiences_private.enrollment e WHERE e.singleton AND e.enabled
    AND e.login=expected_login AND e.branch_id=current_setting('neon.branch_id')
    AND e.actor='{actor}' AND NEW.approved_at BETWEEN e.issued_at AND clock_timestamp()
    AND e.expires_at>clock_timestamp())
   THEN RAISE EXCEPTION 'Require active Experiences enrollment before operation approval'; END IF;
  ELSE RAISE EXCEPTION 'Wrong drain trigger target';
  END IF;
 END IF;
 RETURN NEW;
END;
"""
signatures = ",".join(f"experiences_api.{fn}({args})" for fn,args,_ in pilot)
parents = "experiences_lcs_owner,experiences_postal_owner"
# Use the same scoped membership mechanism as 130 and remove it before assertions.
change = f"""
GRANT {parents} TO tullyelly_admin WITH INHERIT TRUE, SET FALSE GRANTED BY tullyelly_admin;
DO $close$
DECLARE client name := {binding};
BEGIN
 EXECUTE format('REVOKE EXECUTE ON FUNCTION {signatures} FROM %I',client);
 EXECUTE format('REVOKE USAGE ON SCHEMA experiences_api FROM %I',client);
END $close$;
REVOKE {parents} FROM tullyelly_admin GRANTED BY tullyelly_admin;
ALTER TABLE experiences_private.enrollment DROP CONSTRAINT enrollment_check1,
 ADD CONSTRAINT enrollment_target_v1 CHECK (
 (branch_id='{dev}' AND login='experiences_runtime_dev')
 OR (branch_id='{prod}' AND login='experiences_runtime_prod'));
CREATE OR REPLACE FUNCTION experiences_private.drain_v1() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $body${drain}$body$;
CREATE OR REPLACE FUNCTION experiences_private.guard_v1(op text,writing boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $body${guard}$body$;
"""

prior = subprocess.check_output([sys.executable, "scripts/group-owner-rights-141.py", "--after"], text=True).strip()
baseline = fixed_replace(prior.rstrip(";"), "filename<>'141_group_owner_rights.sql'",
                         "filename NOT IN ('141_group_owner_rights.sql','142_group_branch_binding.sql')")
# The two legacy owners and the runtime have separate pinned native and definer checks.
legacy = (db / "operations/138_assertions.sql").read_text()
dependencies = legacy.split("DO $dependencies$ BEGIN\n IF NOT EXISTS(")[1].split("\n THEN RAISE")[0].rstrip()[:-1]
header = (db / "operations/141_assertions.sql").read_text().split("DO $baseline$")[0]
header += """LOCK TABLE collections_private.enrollment,collections_private.operation IN SHARE ROW EXCLUSIVE MODE;
"""
methods = ",\n".join(f"('experiences_api.{fn}({args})','experiences_{fn.split('_')[0]}_owner','{pin}')" for fn,args,pin in pilot)
original_check = """CHECK (((NOT enabled) OR ((branch_id = 'br-crimson-fog-ae22ws22'::text) AND (login = 'experiences_runtime_dev'::name))))"""
new_check = f"""CHECK ((((branch_id = '{dev}'::text) AND (login = 'experiences_runtime_dev'::name)) OR ((branch_id = '{prod}'::text) AND (login = 'experiences_runtime_prod'::name))))"""


def inspect(after, recorded=False):
    previous = baseline
    if after:
        # Only the drain body changes in the 141 trigger manifest. Its digest
        # is independently checked below for both DataGrip newline encodings.
        previous = previous.replace(old_drain, "' || (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='experiences_private.drain_v1()'::regprocedure) || '")
        previous = fixed_replace(previous, "IS DISTINCT FROM '[[", "IS DISTINCT FROM ('[[")
        previous = fixed_replace(previous, "]]'::jsonb", "]]')::jsonb")
    expected = "false" if after else "true"
    condition = new_check if after else original_check
    constraint = "enrollment_target_v1" if after else "enrollment_check1"
    slot = "NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '142%')"
    if recorded:
        slot = f"""EXISTS(SELECT FROM dojo.schema_migration WHERE filename='{name}'
 AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL
 AND checksum_algorithm='sha256' AND checksum='{digest(canonical)}')"""
    return f"""WITH prior AS ({previous}),
 target AS (SELECT ({binding})::name client),
 methods(sig,owner_name,hash) AS (VALUES {methods}),
 checks AS (
 SELECT prior.branch,prior.db,prior.failures AS prior_failures,
 prior.checks=20 AND prior.failures IS NULL AND prior.db='tullyelly_db' AND client IS NOT NULL AS history_ok,
 {slot} AS ledger_ok,
 EXISTS({dependencies}) AS dependencies_ok,
 EXISTS(SELECT FROM pg_constraint WHERE conrelid='experiences_private.enrollment'::regclass
 AND conname='{constraint}' AND convalidated AND pg_get_constraintdef(oid)=$binding${condition}$binding$) AS binding_ok,
 EXISTS(SELECT FROM experiences_private.enrollment e JOIN pg_roles r ON r.rolname=e.login
 WHERE e.login=client AND e.actor='{actor}' AND NOT e.enabled AND r.rolconnlimit=2
 AND NOT (r.rolsuper OR r.rolinherit OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls)
 AND r.rolconfig IS NULL AND CASE WHEN client='experiences_runtime_dev'
 THEN r.rolcanlogin AND e.issued_at IS NOT NULL AND r.rolvaliduntil=e.expires_at
 ELSE NOT r.rolcanlogin AND e.issued_at IS NULL AND e.expires_at IS NULL AND r.rolvaliduntil IS NULL END) AS enrollment_ok,
 NOT EXISTS(SELECT FROM pg_roles r WHERE r.rolname IN (client,'experiences_lcs_owner','experiences_postal_owner')
 AND (EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid)
 OR EXISTS(SELECT FROM pg_db_role_setting WHERE setrole=r.oid)
 OR (r.rolname<>client AND (r.rolcanlogin OR r.rolinherit OR r.rolsuper OR r.rolbypassrls OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication))
 OR NOT EXISTS(SELECT FROM pg_auth_members WHERE roleid=r.oid AND member='tullyelly_admin'::regrole)
 OR EXISTS(SELECT FROM pg_auth_members WHERE roleid=r.oid AND (member<>'tullyelly_admin'::regrole
 OR grantor<>'cloud_admin'::regrole OR NOT admin_option OR set_option OR inherit_option)))) AS membership_ok,
 NOT EXISTS(SELECT FROM methods m LEFT JOIN pg_proc p ON p.oid=to_regprocedure(m.sig)
 WHERE p.oid IS NULL OR p.proowner<>m.owner_name::regrole OR NOT p.prosecdef OR p.proacl IS NULL
 OR p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, pg_temp']
 OR encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')<>m.hash
 OR EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner AND
 (a.grantee<>client::regrole OR a.grantor<>p.proowner OR a.is_grantable))
 OR has_function_privilege(client,p.oid,'EXECUTE') IS DISTINCT FROM {expected}) AS pilot_ok,
 NOT EXISTS(SELECT FROM pg_proc p CROSS JOIN pg_roles r
 WHERE p.pronamespace IN ('experiences_api'::regnamespace,'collections_api'::regnamespace)
 AND r.rolname ~ '^(experiences|collections)_runtime_(dev|prod)$'
 AND has_function_privilege(r.oid,p.oid,'EXECUTE') IS DISTINCT FROM
 ({expected} AND r.rolname=client AND p.oid IN (SELECT to_regprocedure(sig) FROM methods)))
 AND has_schema_privilege(client,'experiences_api','USAGE') IS NOT DISTINCT FROM {expected}
 AND NOT has_schema_privilege(client,'experiences_api','CREATE')
 AND NOT has_schema_privilege(client,'experiences_api','USAGE WITH GRANT OPTION') AS scope_ok,
 (SELECT count(*)=2 AND bool_and(p.proowner='tullyelly_admin'::regrole AND NOT p.prosecdef
 AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND p.proacl IS NOT NULL
 AND NOT EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner
 AND (p.proname<>'guard_v1' OR a.grantee NOT IN ('experiences_lcs_owner'::regrole,'experiences_postal_owner'::regrole) OR a.is_grantable))
 AND CASE WHEN p.proname='guard_v1' THEN
 has_function_privilege('experiences_lcs_owner',p.oid,'EXECUTE')
 AND has_function_privilege('experiences_postal_owner',p.oid,'EXECUTE')
 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN {hashes(guard) if after else "('"+old_guard+"')"}
 ELSE encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN {hashes(drain) if after else "('"+old_drain+"')"} END)
 FROM pg_proc p WHERE p.oid IN ('experiences_private.guard_v1(text,boolean)'::regprocedure,
 'experiences_private.drain_v1()'::regprocedure)) AS guards_ok
 FROM prior CROSS JOIN target)
SELECT * FROM checks"""


def assertions(after):
    phase = "effects" if after else "preconditions"
    return f"""DO $verify$
DECLARE result record;
BEGIN
 PERFORM pg_stat_clear_snapshot();
 SELECT * INTO STRICT result FROM ({inspect(after)}) validation;
 IF result.history_ok IS NOT TRUE OR result.ledger_ok IS NOT TRUE
 OR result.dependencies_ok IS NOT TRUE OR result.binding_ok IS NOT TRUE
 OR result.enrollment_ok IS NOT TRUE OR result.membership_ok IS NOT TRUE
 OR result.pilot_ok IS NOT TRUE OR result.scope_ok IS NOT TRUE OR result.guards_ok IS NOT TRUE
 THEN RAISE EXCEPTION '142 {phase} failed: %',row_to_json(result); END IF;
END $verify$;
"""


canonical = ("-- WU-1663. Close the pilot and bind both environments. No activation or credential change.\n"
             + "BEGIN;\n" + header + assertions(False) + change + assertions(True) + "COMMIT;\n")
# The standard ledger verifies the exact checksum on a matching rerun.
ledger = header + fixed_replace(assertions(True), "WHERE filename LIKE '142%'",
                                 f"WHERE filename LIKE '142%' AND filename<>'{name}'")
files = {db/"migrations"/name:canonical, db/"operations/142_assertions.sql":ledger}
for path, text in files.items():
    if sys.argv[1:] == ["--generate"]:
        with path.open("x") as output:
            output.write(text)
    elif path.read_text() != text:
        raise ValueError(path)
if sys.argv[1:] in (["--before"], ["--after"]):
    after = sys.argv[1] == "--after"
    print(inspect(after, after) + ";")
elif sys.argv[1:] not in ([], ["--generate"]):
    raise ValueError("Unknown option")
