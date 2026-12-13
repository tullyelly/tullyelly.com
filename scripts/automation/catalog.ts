/** Fixed catalog inspection only. Never accepts a user SQL expression. */
const head = `SELECT pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.jsonb_build_object(
 'version',pg_catalog.current_setting('server_version_num'),
 'functions',(SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('oid',p.oid::integer,'name',p.proname,'args',p.proargtypes::text,'returns',p.prorettype::integer,'volatile',p.provolatile,'definer',p.prosecdef,'body',p.prosrc) ORDER BY p.oid)
 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='pg_catalog' AND `;
const tail = `))::text,'UTF8')),'hex') AS hash`;
export const nativePolicySql =
  head +
  `pg_catalog.has_function_privilege(session_user,p.oid,'EXECUTE')` +
  tail;
export const baselineNativePolicySql =
  head +
  `EXISTS(SELECT 1 FROM pg_catalog.aclexplode(coalesce(p.proacl,pg_catalog.acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE') AND p.proname NOT IN ('lo_create','lo_creat','lo_from_bytea','lo_put','lo_unlink','lo_import','lo_export','pg_notify','pg_logical_emit_message')` +
  tail;
