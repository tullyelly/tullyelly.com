-- Generated offline. James runs this complete file ONLY after the canonical migration succeeds.
-- Canonical: db/migrations/126_protected_dependencies.sql; SHA-256: bba31e02fc5db5b877589107602373e0913697b409e3e0bd6cbb8e24250f3773
-- This file verifies effects and records history; it never replays the migration.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration IN SHARE ROW EXCLUSIVE MODE;
DO $ledger_guard$
BEGIN
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename LIKE '126%' AND filename<>'126_protected_dependencies.sql') THEN
    RAISE EXCEPTION '126: migration number occupied';
  END IF;
  IF EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='126_protected_dependencies.sql' AND
    (checksum IS DISTINCT FROM 'bba31e02fc5db5b877589107602373e0913697b409e3e0bd6cbb8e24250f3773' OR checksum_algorithm IS DISTINCT FROM 'sha256' OR
     status IS DISTINCT FROM 'applied' OR applied_at IS NULL OR error_message IS NOT NULL)) THEN
    RAISE EXCEPTION '126: conflicting or failed ledger history; stop for review';
  END IF;
END;
$ledger_guard$;
-- Required effect checks run before any history is recorded, including on reruns.
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='30s';
SET LOCAL transaction_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
DO $target$
BEGIN
 IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin'
 OR coalesce(current_setting('neon.branch_id',true),'') NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')
 OR NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='125_lcs_audit_gate.sql'
   AND checksum='30ce41a0a546cf7986e40d37cce130d78cdb15373e4599977b64f84eb9ce57ba' AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
 OR EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '125#_%' ESCAPE '#' AND filename<>'125_lcs_audit_gate.sql')
 THEN RAISE EXCEPTION 'Wrong target, owner or predecessor'; END IF;
END $target$;
DO $check$
BEGIN
 IF (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('bricks_routine_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='bricks_routine_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) IS DISTINCT FROM (CASE current_setting('neon.branch_id',true)
 WHEN 'br-crimson-fog-ae22ws22' THEN 'eeffb9718da047031267d2d8eb2a90a80026dd26d5d64283597a1098f889d8d2'
 WHEN 'br-withered-snow-aea0yck6' THEN '6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30' END) THEN
 RAISE EXCEPTION '126 bricks dependency mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_auth_members WHERE member=current_user::regrole AND roleid='bricks_routine_owner'::regrole AND admin_option AND NOT inherit_option AND NOT set_option)
 OR EXISTS(SELECT FROM pg_auth_members WHERE member=current_user::regrole AND roleid='bricks_routine_owner'::regrole AND (grantor=current_user::regrole OR inherit_option OR set_option))
 OR NOT has_schema_privilege(current_user,'automation_private','CREATE')
 OR NOT EXISTS(SELECT FROM pg_proc WHERE oid='automation_private.issues_v1(name)'::regprocedure AND
 (SELECT array_agg(a.grantee::regrole::text ORDER BY a.grantee::regrole::text COLLATE "C") FROM aclexplode(proacl) a
 WHERE NOT a.is_grantable AND a.grantor=proowner) = ARRAY['bricks_routine_owner','neondb_owner','tullyelly_admin'] AND cardinality(proacl)=3)
 THEN RAISE EXCEPTION '126 bricks operator or guard ACL mismatch'; END IF;
END $check$;
DO $check$
BEGIN
 IF (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('cardattack_routine_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='cardattack_routine_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) IS DISTINCT FROM (CASE current_setting('neon.branch_id',true)
 WHEN 'br-crimson-fog-ae22ws22' THEN 'eeffb9718da047031267d2d8eb2a90a80026dd26d5d64283597a1098f889d8d2'
 WHEN 'br-withered-snow-aea0yck6' THEN '6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30' END) THEN
 RAISE EXCEPTION '126 cardattack dependency mismatch'; END IF;
 IF NOT EXISTS(SELECT FROM pg_auth_members WHERE member=current_user::regrole AND roleid='cardattack_routine_owner'::regrole AND admin_option AND NOT inherit_option AND NOT set_option)
 OR EXISTS(SELECT FROM pg_auth_members WHERE member=current_user::regrole AND roleid='cardattack_routine_owner'::regrole AND (grantor=current_user::regrole OR inherit_option OR set_option))
 OR NOT has_schema_privilege(current_user,'cardattack_private','CREATE')
 OR NOT EXISTS(SELECT FROM pg_proc WHERE oid='cardattack_private.issues_v1(name)'::regprocedure AND
 (SELECT array_agg(a.grantee::regrole::text ORDER BY a.grantee::regrole::text COLLATE "C") FROM aclexplode(proacl) a
 WHERE NOT a.is_grantable AND a.grantor=proowner) = ARRAY['cardattack_routine_owner','neondb_owner','tullyelly_admin'] AND cardinality(proacl)=3)
 THEN RAISE EXCEPTION '126 cardattack operator or guard ACL mismatch'; END IF;
END $check$;
DO $routines$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_private' AND proc.proname='issues_v1' AND proc.proargtypes::text='19' AND proc.prorettype=1009 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('17e5568ddf083a4b6a9aa2f865f30d21552af0d2b804cf2a3a5e9f874a507bd9','cd643027c836b0cf7c6f81d86caeb990f3a2c2dfd680557f33ec9a556b5aa7f2') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_private.issues_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_private' AND proc.proname='authorize_v1' AND proc.proargtypes::text='16' AND proc.prorettype=2950 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('c007a986dbb24718239122214804051d27e626ec0a1774369d392c823c4fee80','d7cb998416488036c0e2d705419c77ff7637ca20080068e9958a15c84f28658e') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_private.authorize_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='health_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('4eb4d48db7ac0f61c3dcaa894a52d2d2be060021501a14052296740741ba1e71','d47c216157e0cf651e608ceda01cebeaf0f0a6c33ac46cf2af6e49a54e17ef22') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.health_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='commit_check_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('6511e0431998373cf9a16291ea84d771b48966a7771e08303128d94ea875dead','97455342364d4a69201651a30091c44b52228df54c44d2ac3b16a536a0585a58') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.commit_check_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='bricks_read_v1' AND proc.proargtypes::text='25 1082 2950' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('a4f6bac9b83878eb502ccb799ee9d85edea9de0eb7ea9a36d6bdc8cdb658a13a','cd63c5aa1f306b8b0cac78b27aff38d3d02320a0de8cac4b253712cdd34aeffa') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.bricks_read_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='bricks_save_v1' AND proc.proargtypes::text='2950 3802' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('ee8571a8ad6ca8930889300a71c1bacb6154817a34b7cd8d38e766a5821c173b','32cd4bcd01cbee16fb7aee10a84a1221bc0897b67511fe2b287cc3b26202706a') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.bricks_save_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='development_verify_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('5b1e78246a8bbfca4c73dc3a038f60918eb58e4fcb5d57482ce3ab4fb868f192','a33df06b927219c5e0bc850163435c499ef9db1eff284ed25cbfed66e5c62e72') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.development_verify_v1'; END IF;
 IF (SELECT count(*) FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE namespace.nspname IN ('automation_api','automation_private'))<>7 OR EXISTS(SELECT 1 FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE namespace.nspname IN ('automation_api','automation_private') AND acl.grantee=0) THEN RAISE EXCEPTION 'routine surface drift'; END IF;
END $routines$;
DO $routines$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_private' AND proc.proname='issues_v1' AND proc.proargtypes::text='19' AND proc.prorettype=1009 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('6af80b8d634963a1d7002f464033b20dbe017dfb61d0da77014fb2ead4d81ea0','e9839efaf87b5cb18bf0a652f52809b8533e708ea5b79eeb3797b698f947ae7f') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_private.issues_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_private' AND proc.proname='valid_claim_v1' AND proc.proargtypes::text='3802' AND proc.prorettype=16 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('a13e427934ef0c77f1f4c946f77e795f79a651a580074e77436be2b6084db26f','bbf50384982ebfccbc596bebc88c661d64ccbcd38e84fdf2c9586ad97e90639b') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_private.valid_claim_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_private' AND proc.proname='authorize_v1' AND proc.proargtypes::text='16' AND proc.prorettype=2950 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('3feff3b944f851a483fe40cce2a79440612ceba8989566242d9c1b68b2af0ee6','ef66af51315d61db36f6419156afd2e7dc6525839db94a447cdf080f45679886') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_private.authorize_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='health_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('8208969b6a780f2b3ecafdf24176dcef00682d1ee367576a814b6b59d6a40914','7ec38400fecc35aa74bf9c1a9fae842e7cca56d58a01a0b211d69facc8af8635') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.health_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='commit_check_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('c85b5ead0d9e41efaa25e22c44fb20d47e8a43be1fd01745f5c3ab945f8dbfb9','6c57cd7f32c4187d708ca58b30fefdbf3135dfea9a13620e90fdd316cc1c68dd') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.commit_check_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='memberships_read_v1' AND proc.proargtypes::text='2950' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('9a369608f6cad331fcff85ba0603e8217d372b2ce17c7f53afa668560119d682','df47ffaab917b4551c9f3516adcb9703a8338caecc5babcf0296d42534177465') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.memberships_read_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='memberships_add_v1' AND proc.proargtypes::text='2950 3802' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('cb36b9ab1a846511c1ea514ce86643548c93288fc88390e868c10808265be138','a621a429599495bfddc549de84e2869bc8b314794d4d8d66ab4b9139f114491d') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.memberships_add_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='development_verify_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('6e5ca28684d9e39bfc7ac8f6cb1a3cf333abc9ed539b2b49de7b1201ce16c0bc','74dad735b1ab30c70bf6d326e3ca07e0448c80f1461f6bb71dd91944671bdad8') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.development_verify_v1'; END IF;
 IF (SELECT count(*) FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE namespace.nspname IN ('cardattack_api','cardattack_private'))<>8 OR EXISTS(SELECT 1 FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE namespace.nspname IN ('cardattack_api','cardattack_private') AND acl.grantee=0) THEN RAISE EXCEPTION 'routine surface drift'; END IF;
END $routines$;

INSERT INTO dojo.schema_migration
  (filename,checksum,checksum_algorithm,status,applied_at,attempted_at,execution_ms,error_message)
SELECT '126_protected_dependencies.sql','bba31e02fc5db5b877589107602373e0913697b409e3e0bd6cbb8e24250f3773','sha256','applied',now(),now(),NULL,NULL
WHERE NOT EXISTS(SELECT 1 FROM dojo.schema_migration WHERE filename='126_protected_dependencies.sql');
COMMIT;
