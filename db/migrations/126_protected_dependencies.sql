-- WU-1662. Preserve both named operations. Pause callers for coordinated host replacement.
BEGIN;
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
DO $prepare$ BEGIN
 IF EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '126%') THEN RAISE EXCEPTION '126 occupied'; END IF;
 PERFORM set_config('migration.lcs_existing',(SELECT encode(sha256(convert_to(jsonb_build_array(
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY singleton) FROM automation_private.control c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY singleton) FROM cardattack_private.control c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY login) FROM automation_private.client c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY login) FROM cardattack_private.client c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY request_id) FROM automation_private.receipt c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY request_id) FROM cardattack_private.receipt c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY oid) FROM pg_roles c WHERE rolname ~ '^(bricks|cardattack)_'),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY oid) FROM pg_auth_members c WHERE roleid::regrole::text ~ '^(bricks|cardattack)_')
 )::text,'UTF8')),'hex')),true);

END $prepare$;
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
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_private' AND proc.proname='issues_v1' AND proc.proargtypes::text='19' AND proc.prorettype=1009 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('86691f893a7779920927e1d60b934bbb59001fcbe9da5781e250a61b2b451915','94cd34d2d3f8fedc89e7de68c25d13ed9385888fa2d854a930950af5d6f7d0d7') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_private.issues_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_private' AND proc.proname='authorize_v1' AND proc.proargtypes::text='16' AND proc.prorettype=2950 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('c007a986dbb24718239122214804051d27e626ec0a1774369d392c823c4fee80','d7cb998416488036c0e2d705419c77ff7637ca20080068e9958a15c84f28658e') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_private.authorize_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='health_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('4eb4d48db7ac0f61c3dcaa894a52d2d2be060021501a14052296740741ba1e71','d47c216157e0cf651e608ceda01cebeaf0f0a6c33ac46cf2af6e49a54e17ef22') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.health_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='commit_check_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('6511e0431998373cf9a16291ea84d771b48966a7771e08303128d94ea875dead','97455342364d4a69201651a30091c44b52228df54c44d2ac3b16a536a0585a58') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.commit_check_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='bricks_read_v1' AND proc.proargtypes::text='25 1082 2950' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('a4f6bac9b83878eb502ccb799ee9d85edea9de0eb7ea9a36d6bdc8cdb658a13a','cd63c5aa1f306b8b0cac78b27aff38d3d02320a0de8cac4b253712cdd34aeffa') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.bricks_read_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='bricks_save_v1' AND proc.proargtypes::text='2950 3802' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('ee8571a8ad6ca8930889300a71c1bacb6154817a34b7cd8d38e766a5821c173b','32cd4bcd01cbee16fb7aee10a84a1221bc0897b67511fe2b287cc3b26202706a') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.bricks_save_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='automation_api' AND proc.proname='development_verify_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('5b1e78246a8bbfca4c73dc3a038f60918eb58e4fcb5d57482ce3ab4fb868f192','a33df06b927219c5e0bc850163435c499ef9db1eff284ed25cbfed66e5c62e72') AND pg_get_userbyid(proc.proowner)='bricks_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: automation_api.development_verify_v1'; END IF;
 IF (SELECT count(*) FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE namespace.nspname IN ('automation_api','automation_private'))<>7 OR EXISTS(SELECT 1 FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE namespace.nspname IN ('automation_api','automation_private') AND acl.grantee=0) THEN RAISE EXCEPTION 'routine surface drift'; END IF;
END $routines$;
DO $routines$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_private' AND proc.proname='issues_v1' AND proc.proargtypes::text='19' AND proc.prorettype=1009 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('ab697489eb0b1f8305f65abe73521a00e9799628f4b955210a3605b77b5b3764','7e3a28a26639eb072971d35ba6a495b5040bc5eb35d22be2b26af3316e9072b9') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_private.issues_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_private' AND proc.proname='valid_claim_v1' AND proc.proargtypes::text='3802' AND proc.prorettype=16 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('a13e427934ef0c77f1f4c946f77e795f79a651a580074e77436be2b6084db26f','bbf50384982ebfccbc596bebc88c661d64ccbcd38e84fdf2c9586ad97e90639b') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_private.valid_claim_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_private' AND proc.proname='authorize_v1' AND proc.proargtypes::text='16' AND proc.prorettype=2950 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('3feff3b944f851a483fe40cce2a79440612ceba8989566242d9c1b68b2af0ee6','ef66af51315d61db36f6419156afd2e7dc6525839db94a447cdf080f45679886') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_private.authorize_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='health_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('8208969b6a780f2b3ecafdf24176dcef00682d1ee367576a814b6b59d6a40914','7ec38400fecc35aa74bf9c1a9fae842e7cca56d58a01a0b211d69facc8af8635') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.health_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='commit_check_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('c85b5ead0d9e41efaa25e22c44fb20d47e8a43be1fd01745f5c3ab945f8dbfb9','6c57cd7f32c4187d708ca58b30fefdbf3135dfea9a13620e90fdd316cc1c68dd') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.commit_check_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='memberships_read_v1' AND proc.proargtypes::text='2950' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('9a369608f6cad331fcff85ba0603e8217d372b2ce17c7f53afa668560119d682','df47ffaab917b4551c9f3516adcb9703a8338caecc5babcf0296d42534177465') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.memberships_read_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='memberships_add_v1' AND proc.proargtypes::text='2950 3802' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('cb36b9ab1a846511c1ea514ce86643548c93288fc88390e868c10808265be138','a621a429599495bfddc549de84e2869bc8b314794d4d8d66ab4b9139f114491d') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.memberships_add_v1'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace JOIN pg_catalog.pg_language language ON language.oid=proc.prolang WHERE namespace.nspname='cardattack_api' AND proc.proname='development_verify_v1' AND proc.proargtypes::text='' AND proc.prorettype=3802 AND encode(sha256(convert_to(proc.prosrc,'UTF8')),'hex') IN ('6e5ca28684d9e39bfc7ac8f6cb1a3cf333abc9ed539b2b49de7b1201ce16c0bc','74dad735b1ab30c70bf6d326e3ca07e0448c80f1461f6bb71dd91944671bdad8') AND pg_get_userbyid(proc.proowner)='cardattack_routine_owner' AND proc.prosecdef AND proc.proconfig=ARRAY['search_path=pg_catalog, pg_temp']::text[] AND language.lanname='plpgsql' AND proc.provolatile='v' AND proc.proparallel='u' AND NOT proc.proleakproof AND proc.prokind='f') THEN RAISE EXCEPTION 'routine definition/policy drift: cardattack_api.development_verify_v1'; END IF;
 IF (SELECT count(*) FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE namespace.nspname IN ('cardattack_api','cardattack_private'))<>8 OR EXISTS(SELECT 1 FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE namespace.nspname IN ('cardattack_api','cardattack_private') AND acl.grantee=0) THEN RAISE EXCEPTION 'routine surface drift'; END IF;
END $routines$;
GRANT bricks_routine_owner TO tullyelly_admin WITH INHERIT TRUE, SET TRUE GRANTED BY tullyelly_admin;
CREATE OR REPLACE FUNCTION automation_private.issues_v1(p_login name) RETURNS text[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $issues$
DECLARE
 v_issues text[]:='{}'; v_runtime_role record; v_hash text; v_owner_hash text; v_dependencies text;
 v_expected name; v_column record; v_permission text; v_allowed boolean; v_actual boolean;
BEGIN
 v_expected:=CASE current_setting('neon.branch_id',true)
  WHEN 'br-crimson-fog-ae22ws22' THEN 'bricks_runtime_dev'
  WHEN 'br-withered-snow-aea0yck6' THEN 'bricks_runtime_prod' END;
 IF current_database()<>'tullyelly_db' OR v_expected IS NULL OR p_login IS DISTINCT FROM v_expected THEN
  RETURN ARRAY['ENVIRONMENT_IDENTITY'];
 END IF;
 SELECT * INTO v_runtime_role FROM pg_catalog.pg_roles WHERE rolname=p_login;
 IF NOT FOUND THEN RETURN ARRAY['ROLE_MISSING']; END IF;
 IF v_runtime_role.rolsuper OR v_runtime_role.rolinherit OR v_runtime_role.rolcreatedb OR
    v_runtime_role.rolcreaterole OR v_runtime_role.rolreplication OR v_runtime_role.rolbypassrls OR
    v_runtime_role.rolconnlimit NOT BETWEEN 1 AND 2 OR
    (v_runtime_role.rolvaliduntil IS NOT NULL AND v_runtime_role.rolvaliduntil<=clock_timestamp()) THEN
  v_issues:=array_append(v_issues,'ROLE_FLAGS');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members membership WHERE membership.member=v_runtime_role.oid) THEN
  v_issues:=array_append(v_issues,'ROLE_MEMBERSHIP');
 END IF;
 -- Pin incoming administration too: an unexpected ADMIN/SET grant can bypass
 -- a NOLOGIN owner even when the runtime itself has no outgoing membership.
 IF (SELECT coalesce(jsonb_agg(jsonb_build_array(pg_get_userbyid(membership.member),pg_get_userbyid(membership.grantor),membership.admin_option,membership.inherit_option,membership.set_option) ORDER BY pg_get_userbyid(membership.member),pg_get_userbyid(membership.grantor)),'[]'::jsonb)
   FROM pg_catalog.pg_auth_members membership WHERE membership.roleid=(SELECT oid FROM pg_catalog.pg_roles WHERE rolname='bricks_routine_owner')) IS DISTINCT FROM
   '[["neondb_owner","tullyelly_admin",true,false,true],["tullyelly_admin","cloud_admin",true,false,false]]'::jsonb OR
   (SELECT coalesce(jsonb_agg(jsonb_build_array(pg_get_userbyid(membership.member),pg_get_userbyid(membership.grantor),membership.admin_option,membership.inherit_option,membership.set_option) ORDER BY pg_get_userbyid(membership.member),pg_get_userbyid(membership.grantor)),'[]'::jsonb)
   FROM pg_catalog.pg_auth_members membership WHERE membership.roleid=v_runtime_role.oid) IS DISTINCT FROM
   '[["neondb_owner","tullyelly_admin",true,false,false],["tullyelly_admin","cloud_admin",true,false,false]]'::jsonb THEN
  v_issues:=array_append(v_issues,'DELEGATION_MEMBERSHIP_DRIFT');
 END IF;
 -- Exact reviewed platform permissions, including PUBLIC; not a category exemption.
 SELECT platform.hash INTO v_hash FROM (
WITH subject AS (SELECT p_login::name AS login),
functions AS (
 SELECT jsonb_agg(jsonb_build_object(
  'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,
  'args',p.proargtypes::text,'returns',p.prorettype::integer,
  'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
  'volatile',p.provolatile,'config',p.proconfig,
  'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
  'execute',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE')
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE') END,
  'grant',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE' AND acl.is_grantable)
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE WITH GRANT OPTION') END,
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)), '[]'::jsonb) END
 ) ORDER BY n.nspname,p.oid) AS value
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema')
),
databases AS (
 SELECT jsonb_agg(jsonb_build_object('name',d.datname,'owner',pg_get_userbyid(d.datdba),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_database_privilege(s.login,d.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_database_privilege(s.login,d.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['CONNECT','TEMPORARY','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
    -- A duplicate explicit target CONNECT is part of the existing operation grant.
      AND NOT(d.datname='tullyelly_db' AND acl.privilege_type='CONNECT' AND NOT acl.is_grantable)
  ), '[]'::jsonb) END
 ) ORDER BY d.datname) AS value
 FROM pg_database d CROSS JOIN subject s WHERE d.datallowconn
),
schemas AS (
 SELECT jsonb_agg(jsonb_build_object('name',n.nspname,'owner',pg_get_userbyid(n.nspowner),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_schema_privilege(s.login,n.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_schema_privilege(s.login,n.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['USAGE','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ), '[]'::jsonb) END
 ) ORDER BY n.nspname) AS value
 FROM pg_namespace n CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema','public')
),
relations AS (
 SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,
  'kind',c.relkind,'owner',pg_get_userbyid(c.relowner),
  'public',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl WHERE acl.grantee=0),'[]'::jsonb),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ),'[]'::jsonb) END,
  'columns',coalesce((SELECT jsonb_agg(jsonb_build_array(a.attname,
    (SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable,acl.grantee=0) ORDER BY acl.privilege_type,acl.grantee)
     FROM aclexplode(a.attacl) acl WHERE acl.grantee=0 OR acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login))) ORDER BY a.attnum)
    FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped AND a.attacl IS NOT NULL),'[]'::jsonb)
 ) ORDER BY n.nspname,c.relname) AS value
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema') AND c.relkind IN ('r','p','v','m','f','S')
)
SELECT encode(sha256(convert_to(jsonb_build_object(
 'major',current_setting('server_version_num')::integer/10000,
 'functions',functions.value,'databases',databases.value,
 'schemas',schemas.value,'relations',relations.value)::text,'UTF8')),'hex') AS hash
FROM functions,databases,schemas,relations) platform;
 SELECT platform.hash INTO v_owner_hash FROM (
WITH subject AS (SELECT 'bricks_routine_owner'::name AS login),
functions AS (
 SELECT jsonb_agg(jsonb_build_object(
  'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,
  'args',p.proargtypes::text,'returns',p.prorettype::integer,
  'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
  'volatile',p.provolatile,'config',p.proconfig,
  'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
  'execute',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE')
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE') END,
  'grant',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE' AND acl.is_grantable)
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE WITH GRANT OPTION') END,
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)), '[]'::jsonb) END
 ) ORDER BY n.nspname,p.oid) AS value
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema')
),
databases AS (
 SELECT jsonb_agg(jsonb_build_object('name',d.datname,'owner',pg_get_userbyid(d.datdba),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_database_privilege(s.login,d.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_database_privilege(s.login,d.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['CONNECT','TEMPORARY','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
    -- A duplicate explicit target CONNECT is part of the existing operation grant.
      AND NOT(d.datname='tullyelly_db' AND acl.privilege_type='CONNECT' AND NOT acl.is_grantable)
  ), '[]'::jsonb) END
 ) ORDER BY d.datname) AS value
 FROM pg_database d CROSS JOIN subject s WHERE d.datallowconn
),
schemas AS (
 SELECT jsonb_agg(jsonb_build_object('name',n.nspname,'owner',pg_get_userbyid(n.nspowner),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_schema_privilege(s.login,n.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_schema_privilege(s.login,n.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['USAGE','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ), '[]'::jsonb) END
 ) ORDER BY n.nspname) AS value
 FROM pg_namespace n CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema','public')
),
relations AS (
 SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,
  'kind',c.relkind,'owner',pg_get_userbyid(c.relowner),
  'public',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl WHERE acl.grantee=0),'[]'::jsonb),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ),'[]'::jsonb) END,
  'columns',coalesce((SELECT jsonb_agg(jsonb_build_array(a.attname,
    (SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable,acl.grantee=0) ORDER BY acl.privilege_type,acl.grantee)
     FROM aclexplode(a.attacl) acl WHERE acl.grantee=0 OR acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login))) ORDER BY a.attnum)
    FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped AND a.attacl IS NOT NULL),'[]'::jsonb)
 ) ORDER BY n.nspname,c.relname) AS value
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema') AND c.relkind IN ('r','p','v','m','f','S')
)
SELECT encode(sha256(convert_to(jsonb_build_object(
 'major',current_setting('server_version_num')::integer/10000,
 'functions',functions.value,'databases',databases.value,
 'schemas',schemas.value,'relations',relations.value)::text,'UTF8')),'hex') AS hash
FROM functions,databases,schemas,relations) platform;
 SELECT dependencies.hash INTO v_dependencies FROM (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('bricks_routine_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='bricks_routine_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) dependencies;
 IF v_dependencies IS DISTINCT FROM (CASE current_setting('neon.branch_id',true)
 WHEN 'br-crimson-fog-ae22ws22' THEN 'eeffb9718da047031267d2d8eb2a90a80026dd26d5d64283597a1098f889d8d2'
 WHEN 'br-withered-snow-aea0yck6' THEN '6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30' END) THEN v_issues:=array_append(v_issues,'DEFINER_DEPENDENCY_DRIFT'); END IF;
 IF v_hash IS DISTINCT FROM '793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319' OR v_owner_hash IS DISTINCT FROM '793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319' THEN
  v_issues:=array_append(v_issues,'NATIVE_POLICY_DRIFT');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_roles roles WHERE roles.rolname='bricks_routine_owner' AND
   (roles.rolcanlogin OR roles.rolsuper OR roles.rolinherit OR roles.rolcreatedb OR roles.rolcreaterole OR roles.rolreplication OR roles.rolbypassrls)) OR
   EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members membership JOIN pg_catalog.pg_roles roles ON roles.oid=membership.member WHERE roles.rolname='bricks_routine_owner') THEN
  v_issues:=array_append(v_issues,'DEFINER_DRIFT');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace
  CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl
  WHERE namespace.nspname IN ('automation_api','automation_private') AND acl.grantee=0) THEN
  v_issues:=array_append(v_issues,'PUBLIC_EXECUTE');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace
  WHERE namespace.nspname IN ('automation_api','automation_private') AND has_function_privilege(p_login,proc.oid,'EXECUTE WITH GRANT OPTION')) THEN
  v_issues:=array_append(v_issues,'GRANT_OPTION');
 END IF;
 -- Catch explicit authority on every other object class (parameters, foreign
 -- servers, types, defaults, tablespaces, etc.), not only table/function grants.
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_shdepend dependency JOIN pg_catalog.pg_roles principal ON principal.oid=dependency.refobjid
  WHERE dependency.refclassid='pg_catalog.pg_authid'::regclass AND principal.rolname IN (p_login,'bricks_routine_owner') AND dependency.deptype IN ('a','o','i') AND NOT (
   (dependency.classid='pg_catalog.pg_database'::regclass AND dependency.objid=(SELECT oid FROM pg_catalog.pg_database WHERE datname=current_database()) AND dependency.deptype='a') OR
   (dependency.dbid=(SELECT oid FROM pg_catalog.pg_database WHERE datname=current_database()) AND (
    (dependency.classid='pg_catalog.pg_namespace'::regclass AND dependency.deptype='a' AND dependency.objid IN (SELECT oid FROM pg_catalog.pg_namespace WHERE
      (principal.rolname=p_login AND nspname='automation_api') OR (principal.rolname='bricks_routine_owner' AND nspname IN ('dojo','auth','automation_api','automation_private')))) OR
    (dependency.classid='pg_catalog.pg_proc'::regclass AND dependency.objid IN (SELECT proc.oid FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE
      (principal.rolname='bricks_routine_owner' AND namespace.nspname IN ('automation_api','automation_private') AND dependency.deptype='o') OR
      (principal.rolname=p_login AND dependency.deptype='a' AND namespace.nspname='automation_api' AND (proc.oid IN ('automation_api.health_v1()'::regprocedure,'automation_api.commit_check_v1()'::regprocedure,'automation_api.bricks_read_v1(text,date,uuid)'::regprocedure,'automation_api.bricks_save_v1(uuid,jsonb)'::regprocedure) OR (p_login='bricks_runtime_dev' AND proc.oid='automation_api.development_verify_v1()'::regprocedure))))) OR
    (principal.rolname='bricks_routine_owner' AND dependency.classid='pg_catalog.pg_class'::regclass AND dependency.deptype='a' AND dependency.objid IN (SELECT relation.oid FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace WHERE
      (namespace.nspname='dojo' AND relation.relname IN ('bricks_header','bricks_day','audit_log','bricks_header_id_seq','bricks_day_id_seq','audit_log_id_seq')) OR
      (namespace.nspname='auth' AND relation.relname='users') OR (namespace.nspname='automation_private' AND relation.relname IN ('control','client','receipt')))))
   ))) THEN v_issues:=array_append(v_issues,'OBJECT_AUTHORITY_DRIFT'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_parameter_acl parameter CROSS JOIN LATERAL aclexplode(parameter.paracl) acl WHERE acl.grantee=0 OR acl.grantee IN (SELECT oid FROM pg_catalog.pg_roles WHERE rolname IN (p_login,'bricks_routine_owner'))) OR
    EXISTS(SELECT 1 FROM pg_catalog.pg_foreign_server server WHERE has_server_privilege(p_login,server.oid,'USAGE') OR has_server_privilege('bricks_routine_owner',server.oid,'USAGE')) THEN
  v_issues:=array_append(v_issues,'UNRELATED_SERVER_AUTHORITY');
 END IF;
 -- Only this backend temporary namespace has implicit CREATE from the already
 -- fingerprinted TEMP capability; explicit grants/owned objects still fail below.
 -- Public native schemas are fingerprinted above. Application and other schemas
 -- are individually checked, including otherwise-unusable CREATE grants.
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_namespace namespace WHERE namespace.nspname NOT IN ('pg_catalog','information_schema','public') AND namespace.oid<>pg_catalog.pg_my_temp_schema()
  AND
  (has_schema_privilege(p_login,namespace.oid,'CREATE') OR
   (namespace.nspname<>'automation_api' AND has_schema_privilege(p_login,namespace.oid,'USAGE')) OR
   has_schema_privilege('bricks_routine_owner',namespace.oid,'CREATE') OR
   (namespace.nspname NOT IN ('dojo','auth','automation_api','automation_private') AND has_schema_privilege('bricks_routine_owner',namespace.oid,'USAGE')))) THEN
  v_issues:=array_append(v_issues,'SCHEMA_ACCESS');
 END IF;
 IF NOT has_schema_privilege(p_login,'automation_api','USAGE') THEN v_issues:=array_append(v_issues,'API_USAGE_MISSING'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema')
  AND CASE WHEN relation.relkind IN ('r','p','v','m','f') THEN
   has_table_privilege(p_login,relation.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') OR
   has_any_column_privilege(p_login,relation.oid,'SELECT,INSERT,UPDATE,REFERENCES') ELSE false END) THEN
  v_issues:=array_append(v_issues,'DIRECT_TABLE_ACCESS');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema')
  AND CASE WHEN relation.relkind='S' THEN has_sequence_privilege(p_login,relation.oid,'USAGE,SELECT,UPDATE') ELSE false END) THEN
  v_issues:=array_append(v_issues,'DIRECT_SEQUENCE_ACCESS');
 END IF;
 -- Check every effective definer column privilege, rather than allowing whole
 -- classes of tables or arbitrary new fields in auth/audit.
 FOR v_column IN SELECT namespace.nspname AS schema_name,relation.relname AS table_name,relation.oid AS table_oid,attribute.attnum,attribute.attname
  FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace
  JOIN pg_catalog.pg_attribute attribute ON attribute.attrelid=relation.oid
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema')
    AND relation.relkind IN ('r','p','v','m','f') AND attribute.attnum>0 AND NOT attribute.attisdropped LOOP
  FOREACH v_permission IN ARRAY ARRAY['SELECT','INSERT','UPDATE','REFERENCES'] LOOP
   v_allowed:=CASE v_permission
    WHEN 'SELECT' THEN (v_column.schema_name='dojo' AND v_column.table_name IN ('bricks_header','bricks_day')) OR
     (v_column.schema_name='automation_private' AND v_column.table_name IN ('control','client','receipt')) OR
     (v_column.schema_name='auth' AND v_column.table_name='users' AND v_column.attname IN ('id','email'))
    WHEN 'INSERT' THEN (v_column.schema_name='dojo' AND v_column.table_name='bricks_header' AND v_column.attname IN ('subset','lego_id','set_name','tag','piece_count','review_score')) OR
     (v_column.schema_name='dojo' AND v_column.table_name='bricks_day' AND v_column.attname IN ('bricks_header_id','build_date','bags')) OR
     (v_column.schema_name='dojo' AND v_column.table_name='audit_log' AND v_column.attname IN ('action','actor_user_id','feature_key','effect','request_id','meta')) OR
     (v_column.schema_name='automation_private' AND v_column.table_name='receipt')
    WHEN 'UPDATE' THEN (v_column.schema_name='dojo' AND v_column.table_name='bricks_header' AND v_column.attname='lego_id') OR
     (v_column.schema_name='dojo' AND v_column.table_name='bricks_day' AND v_column.attname='bags') OR
     (v_column.schema_name='automation_private' AND v_column.table_name IN ('control','client') AND v_column.attname='revision')
    ELSE false END;
   v_actual:=has_column_privilege('bricks_routine_owner',v_column.table_oid,v_column.attnum,v_permission);
   IF v_actual IS DISTINCT FROM v_allowed OR has_column_privilege('bricks_routine_owner',v_column.table_oid,v_column.attnum,v_permission||' WITH GRANT OPTION') THEN
    v_issues:=array_append(v_issues,'DEFINER_COLUMN_DRIFT'); EXIT;
   END IF;
  END LOOP;
  IF 'DEFINER_COLUMN_DRIFT'=ANY(v_issues) THEN EXIT; END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema')
  AND CASE WHEN relation.relkind IN ('r','p','v','m','f') THEN
   has_table_privilege('bricks_routine_owner',relation.oid,'DELETE,TRUNCATE,TRIGGER,REFERENCES,MAINTAIN') OR pg_get_userbyid(relation.relowner)='bricks_routine_owner'
   WHEN relation.relkind='S' THEN
    has_sequence_privilege('bricks_routine_owner',relation.oid,'SELECT,UPDATE') OR
    (has_sequence_privilege('bricks_routine_owner',relation.oid,'USAGE') IS DISTINCT FROM
      (namespace.nspname='dojo' AND relation.relname IN ('bricks_header_id_seq','bricks_day_id_seq','audit_log_id_seq'))) OR
    has_sequence_privilege('bricks_routine_owner',relation.oid,'USAGE WITH GRANT OPTION') ELSE false END) THEN
  v_issues:=array_append(v_issues,'DEFINER_TABLE_DRIFT');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema') AND (
    (has_schema_privilege(p_login,namespace.oid,'USAGE') AND has_function_privilege(p_login,proc.oid,'EXECUTE') AND NOT(namespace.nspname='automation_api' AND
      (proc.oid IN ('automation_api.health_v1()'::regprocedure,'automation_api.commit_check_v1()'::regprocedure,
       'automation_api.bricks_read_v1(text,date,uuid)'::regprocedure,'automation_api.bricks_save_v1(uuid,jsonb)'::regprocedure) OR
       (p_login='bricks_runtime_dev' AND proc.oid='automation_api.development_verify_v1()'::regprocedure)))) OR
    (has_schema_privilege('bricks_routine_owner',namespace.oid,'USAGE') AND has_function_privilege('bricks_routine_owner',proc.oid,'EXECUTE') AND namespace.nspname NOT IN ('automation_api','automation_private') AND NOT(namespace.nspname IN ('dojo','auth') AND EXISTS(SELECT 1 FROM aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE') AND (NOT proc.prosecdef OR proc.prorettype=2279))))) THEN
  v_issues:=array_append(v_issues,'OTHER_CALLABLE_ROUTINES');
 END IF;
 IF (SELECT count(*) FROM pg_catalog.pg_trigger WHERE tgrelid IN ('dojo.bricks_header'::regclass,'dojo.bricks_day'::regclass) AND NOT tgisinternal AND tgenabled='O' AND tgfoid='dojo.audit_stamp_generic()'::regprocedure)<>2 OR
    (SELECT count(*) FROM pg_catalog.pg_trigger WHERE tgrelid IN ('dojo.bricks_header'::regclass,'dojo.bricks_day'::regclass) AND NOT tgisinternal)<>2 THEN v_issues:=array_append(v_issues,'TRIGGER_DRIFT'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class WHERE oid IN ('dojo.bricks_header'::regclass,'dojo.bricks_day'::regclass) AND (relrowsecurity OR relforcerowsecurity)) THEN v_issues:=array_append(v_issues,'RLS_CHANGED'); END IF;
 RETURN v_issues;
END $issues$;
REVOKE bricks_routine_owner FROM tullyelly_admin GRANTED BY tullyelly_admin;
GRANT cardattack_routine_owner TO tullyelly_admin WITH INHERIT TRUE, SET TRUE GRANTED BY tullyelly_admin;
CREATE OR REPLACE FUNCTION cardattack_private.issues_v1(p_login name) RETURNS text[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $issues$
DECLARE
 v_issues text[]:='{}'; v_runtime_role record; v_hash text; v_owner_hash text; v_dependencies text;
 v_expected name; v_column record; v_permission text; v_allowed boolean; v_actual boolean;
BEGIN
 v_expected:=CASE current_setting('neon.branch_id',true)
  WHEN 'br-crimson-fog-ae22ws22' THEN 'cardattack_runtime_dev'
  WHEN 'br-withered-snow-aea0yck6' THEN 'cardattack_runtime_prod' END;
 IF current_database()<>'tullyelly_db' OR v_expected IS NULL OR p_login IS DISTINCT FROM v_expected THEN
  RETURN ARRAY['ENVIRONMENT_IDENTITY'];
 END IF;
 SELECT * INTO v_runtime_role FROM pg_catalog.pg_roles WHERE rolname=p_login;
 IF NOT FOUND THEN RETURN ARRAY['ROLE_MISSING']; END IF;
 IF v_runtime_role.rolsuper OR v_runtime_role.rolinherit OR v_runtime_role.rolcreatedb OR
    v_runtime_role.rolcreaterole OR v_runtime_role.rolreplication OR v_runtime_role.rolbypassrls OR
    v_runtime_role.rolconnlimit NOT BETWEEN 1 AND 2 OR
    (v_runtime_role.rolvaliduntil IS NOT NULL AND v_runtime_role.rolvaliduntil<=clock_timestamp()) THEN
  v_issues:=array_append(v_issues,'ROLE_FLAGS');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members membership WHERE membership.member=v_runtime_role.oid) THEN
  v_issues:=array_append(v_issues,'ROLE_MEMBERSHIP');
 END IF;
 -- Pin incoming administration too: an unexpected ADMIN/SET grant can bypass
 -- a NOLOGIN owner even when the runtime itself has no outgoing membership.
 IF (SELECT coalesce(jsonb_agg(jsonb_build_array(pg_get_userbyid(membership.member),pg_get_userbyid(membership.grantor),membership.admin_option,membership.inherit_option,membership.set_option) ORDER BY pg_get_userbyid(membership.member),pg_get_userbyid(membership.grantor)),'[]'::jsonb)
   FROM pg_catalog.pg_auth_members membership WHERE membership.roleid=(SELECT oid FROM pg_catalog.pg_roles WHERE rolname='cardattack_routine_owner')) IS DISTINCT FROM
   '[["neondb_owner","tullyelly_admin",true,false,true],["tullyelly_admin","cloud_admin",true,false,false]]'::jsonb OR
   (SELECT coalesce(jsonb_agg(jsonb_build_array(pg_get_userbyid(membership.member),pg_get_userbyid(membership.grantor),membership.admin_option,membership.inherit_option,membership.set_option) ORDER BY pg_get_userbyid(membership.member),pg_get_userbyid(membership.grantor)),'[]'::jsonb)
   FROM pg_catalog.pg_auth_members membership WHERE membership.roleid=v_runtime_role.oid) IS DISTINCT FROM
   '[["neondb_owner","tullyelly_admin",true,false,false],["tullyelly_admin","cloud_admin",true,false,false]]'::jsonb THEN
  v_issues:=array_append(v_issues,'DELEGATION_MEMBERSHIP_DRIFT');
 END IF;
 -- Exact reviewed platform permissions, including PUBLIC; not a category exemption.
 SELECT platform.hash INTO v_hash FROM (
WITH subject AS (SELECT p_login::name AS login),
functions AS (
 SELECT jsonb_agg(jsonb_build_object(
  'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,
  'args',p.proargtypes::text,'returns',p.prorettype::integer,
  'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
  'volatile',p.provolatile,'config',p.proconfig,
  'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
  'execute',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE')
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE') END,
  'grant',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE' AND acl.is_grantable)
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE WITH GRANT OPTION') END,
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)), '[]'::jsonb) END
 ) ORDER BY n.nspname,p.oid) AS value
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema')
),
databases AS (
 SELECT jsonb_agg(jsonb_build_object('name',d.datname,'owner',pg_get_userbyid(d.datdba),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_database_privilege(s.login,d.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_database_privilege(s.login,d.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['CONNECT','TEMPORARY','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
    -- A duplicate explicit target CONNECT is part of the existing operation grant.
      AND NOT(d.datname='tullyelly_db' AND acl.privilege_type='CONNECT' AND NOT acl.is_grantable)
  ), '[]'::jsonb) END
 ) ORDER BY d.datname) AS value
 FROM pg_database d CROSS JOIN subject s WHERE d.datallowconn
),
schemas AS (
 SELECT jsonb_agg(jsonb_build_object('name',n.nspname,'owner',pg_get_userbyid(n.nspowner),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_schema_privilege(s.login,n.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_schema_privilege(s.login,n.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['USAGE','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ), '[]'::jsonb) END
 ) ORDER BY n.nspname) AS value
 FROM pg_namespace n CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema','public')
),
relations AS (
 SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,
  'kind',c.relkind,'owner',pg_get_userbyid(c.relowner),
  'public',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl WHERE acl.grantee=0),'[]'::jsonb),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ),'[]'::jsonb) END,
  'columns',coalesce((SELECT jsonb_agg(jsonb_build_array(a.attname,
    (SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable,acl.grantee=0) ORDER BY acl.privilege_type,acl.grantee)
     FROM aclexplode(a.attacl) acl WHERE acl.grantee=0 OR acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login))) ORDER BY a.attnum)
    FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped AND a.attacl IS NOT NULL),'[]'::jsonb)
 ) ORDER BY n.nspname,c.relname) AS value
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema') AND c.relkind IN ('r','p','v','m','f','S')
)
SELECT encode(sha256(convert_to(jsonb_build_object(
 'major',current_setting('server_version_num')::integer/10000,
 'functions',functions.value,'databases',databases.value,
 'schemas',schemas.value,'relations',relations.value)::text,'UTF8')),'hex') AS hash
FROM functions,databases,schemas,relations) platform;
 SELECT platform.hash INTO v_owner_hash FROM (
WITH subject AS (SELECT 'cardattack_routine_owner'::name AS login),
functions AS (
 SELECT jsonb_agg(jsonb_build_object(
  'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,
  'args',p.proargtypes::text,'returns',p.prorettype::integer,
  'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
  'volatile',p.provolatile,'config',p.proconfig,
  'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
  'execute',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE')
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE') END,
  'grant',CASE WHEN s.login IS NULL THEN EXISTS(
    SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE' AND acl.is_grantable)
    ELSE has_function_privilege(s.login,p.oid,'EXECUTE WITH GRANT OPTION') END,
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)), '[]'::jsonb) END
 ) ORDER BY n.nspname,p.oid) AS value
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema')
),
databases AS (
 SELECT jsonb_agg(jsonb_build_object('name',d.datname,'owner',pg_get_userbyid(d.datdba),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_database_privilege(s.login,d.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_database_privilege(s.login,d.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['CONNECT','TEMPORARY','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
    -- A duplicate explicit target CONNECT is part of the existing operation grant.
      AND NOT(d.datname='tullyelly_db' AND acl.privilege_type='CONNECT' AND NOT acl.is_grantable)
  ), '[]'::jsonb) END
 ) ORDER BY d.datname) AS value
 FROM pg_database d CROSS JOIN subject s WHERE d.datallowconn
),
schemas AS (
 SELECT jsonb_agg(jsonb_build_object('name',n.nspname,'owner',pg_get_userbyid(n.nspowner),
  'permissions',(SELECT jsonb_agg(jsonb_build_array(privilege,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege)
    ELSE has_schema_privilege(s.login,n.oid,privilege) END,
    CASE WHEN s.login IS NULL THEN EXISTS(
      SELECT 1 FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
      WHERE acl.grantee=0 AND acl.privilege_type=privilege AND acl.is_grantable)
    ELSE has_schema_privilege(s.login,n.oid,privilege||' WITH GRANT OPTION') END
  ) ORDER BY privilege) FROM unnest(ARRAY['USAGE','CREATE']) privilege),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ), '[]'::jsonb) END
 ) ORDER BY n.nspname) AS value
 FROM pg_namespace n CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema','public')
),
relations AS (
 SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,
  'kind',c.relkind,'owner',pg_get_userbyid(c.relowner),
  'public',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl WHERE acl.grantee=0),'[]'::jsonb),
  'direct',CASE WHEN s.login IS NULL THEN '[]'::jsonb ELSE coalesce((
    SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
    FROM aclexplode(coalesce(c.relacl,acldefault(CASE WHEN c.relkind='S' THEN 's'::"char" ELSE 'r'::"char" END,c.relowner))) acl
    WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login)
  ),'[]'::jsonb) END,
  'columns',coalesce((SELECT jsonb_agg(jsonb_build_array(a.attname,
    (SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable,acl.grantee=0) ORDER BY acl.privilege_type,acl.grantee)
     FROM aclexplode(a.attacl) acl WHERE acl.grantee=0 OR acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=s.login))) ORDER BY a.attnum)
    FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped AND a.attacl IS NOT NULL),'[]'::jsonb)
 ) ORDER BY n.nspname,c.relname) AS value
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN subject s
 WHERE n.nspname IN ('pg_catalog','information_schema') AND c.relkind IN ('r','p','v','m','f','S')
)
SELECT encode(sha256(convert_to(jsonb_build_object(
 'major',current_setting('server_version_num')::integer/10000,
 'functions',functions.value,'databases',databases.value,
 'schemas',schemas.value,'relations',relations.value)::text,'UTF8')),'hex') AS hash
FROM functions,databases,schemas,relations) platform;
 SELECT dependencies.hash INTO v_dependencies FROM (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('cardattack_routine_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='cardattack_routine_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) dependencies;
 IF v_dependencies IS DISTINCT FROM (CASE current_setting('neon.branch_id',true)
 WHEN 'br-crimson-fog-ae22ws22' THEN 'eeffb9718da047031267d2d8eb2a90a80026dd26d5d64283597a1098f889d8d2'
 WHEN 'br-withered-snow-aea0yck6' THEN '6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30' END) THEN v_issues:=array_append(v_issues,'DEFINER_DEPENDENCY_DRIFT'); END IF;
 IF v_hash IS DISTINCT FROM '793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319' OR v_owner_hash IS DISTINCT FROM '793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319' THEN
  v_issues:=array_append(v_issues,'NATIVE_POLICY_DRIFT');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_roles roles WHERE roles.rolname='cardattack_routine_owner' AND
   (roles.rolcanlogin OR roles.rolsuper OR roles.rolinherit OR roles.rolcreatedb OR roles.rolcreaterole OR roles.rolreplication OR roles.rolbypassrls)) OR
   EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members membership JOIN pg_catalog.pg_roles roles ON roles.oid=membership.member WHERE roles.rolname='cardattack_routine_owner') THEN
  v_issues:=array_append(v_issues,'DEFINER_DRIFT');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace
  CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl
  WHERE namespace.nspname IN ('cardattack_api','cardattack_private') AND acl.grantee=0) THEN
  v_issues:=array_append(v_issues,'PUBLIC_EXECUTE');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace
  WHERE namespace.nspname IN ('cardattack_api','cardattack_private') AND has_function_privilege(p_login,proc.oid,'EXECUTE WITH GRANT OPTION')) THEN
  v_issues:=array_append(v_issues,'GRANT_OPTION');
 END IF;
 -- New operation objects have no unreviewed grantees, including defaults.
 IF EXISTS(SELECT 1 FROM pg_namespace namespace CROSS JOIN LATERAL aclexplode(coalesce(namespace.nspacl,acldefault('n',namespace.nspowner))) acl WHERE namespace.nspname IN ('cardattack_api','cardattack_private') AND acl.grantee<>namespace.nspowner AND NOT(acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='cardattack_routine_owner') AND acl.privilege_type='USAGE' AND NOT acl.is_grantable) AND NOT(namespace.nspname='cardattack_api' AND acl.grantee=v_runtime_role.oid AND acl.privilege_type='USAGE' AND NOT acl.is_grantable) AND NOT(namespace.nspname='cardattack_private' AND acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='neondb_owner') AND acl.privilege_type='USAGE' AND NOT acl.is_grantable)) OR
 EXISTS(SELECT 1 FROM pg_proc proc JOIN pg_namespace namespace ON namespace.oid=proc.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE namespace.nspname IN ('cardattack_api','cardattack_private') AND acl.grantee<>proc.proowner AND NOT(namespace.nspname='cardattack_api' AND acl.grantee=v_runtime_role.oid AND acl.privilege_type='EXECUTE' AND NOT acl.is_grantable AND (proc.proname IN ('health_v1','commit_check_v1','memberships_read_v1','memberships_add_v1') OR (p_login='cardattack_runtime_dev' AND proc.proname='development_verify_v1'))) AND NOT(namespace.nspname='cardattack_private' AND proc.proname='issues_v1' AND proc.proargtypes::text='19' AND acl.grantee IN (SELECT oid FROM pg_roles WHERE rolname IN ('tullyelly_admin','neondb_owner')) AND acl.privilege_type='EXECUTE' AND NOT acl.is_grantable)) OR
 EXISTS(SELECT 1 FROM pg_class relation JOIN pg_namespace namespace ON namespace.oid=relation.relnamespace CROSS JOIN LATERAL aclexplode(coalesce(relation.relacl,acldefault('r',relation.relowner))) acl WHERE namespace.nspname='cardattack_private' AND relation.relkind IN ('r','p') AND acl.grantee NOT IN (relation.relowner,(SELECT oid FROM pg_roles WHERE rolname='cardattack_routine_owner'))) OR
 EXISTS(SELECT 1 FROM pg_attribute attribute JOIN pg_class relation ON relation.oid=attribute.attrelid JOIN pg_namespace namespace ON namespace.oid=relation.relnamespace CROSS JOIN LATERAL aclexplode(attribute.attacl) acl WHERE namespace.nspname='cardattack_private' AND acl.grantee NOT IN (relation.relowner,(SELECT oid FROM pg_roles WHERE rolname='cardattack_routine_owner'))) THEN
  v_issues:=array_append(v_issues,'OPERATION_ACL_DRIFT');
 END IF;
 -- Catch explicit authority on every other object class (parameters, foreign
 -- servers, types, defaults, tablespaces, etc.), not only table/function grants.
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_shdepend dependency JOIN pg_catalog.pg_roles principal ON principal.oid=dependency.refobjid
  WHERE dependency.refclassid='pg_catalog.pg_authid'::regclass AND principal.rolname IN (p_login,'cardattack_routine_owner') AND dependency.deptype IN ('a','o','i') AND NOT (
   (dependency.classid='pg_catalog.pg_database'::regclass AND dependency.objid=(SELECT oid FROM pg_catalog.pg_database WHERE datname=current_database()) AND dependency.deptype='a') OR
   (dependency.dbid=(SELECT oid FROM pg_catalog.pg_database WHERE datname=current_database()) AND (
    (dependency.classid='pg_catalog.pg_namespace'::regclass AND dependency.deptype='a' AND dependency.objid IN (SELECT oid FROM pg_catalog.pg_namespace WHERE
      (principal.rolname=p_login AND nspname='cardattack_api') OR (principal.rolname='cardattack_routine_owner' AND nspname IN ('dojo','auth','cardattack_api','cardattack_private')))) OR
    (dependency.classid='pg_catalog.pg_proc'::regclass AND dependency.objid IN (SELECT proc.oid FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace WHERE
      (principal.rolname='cardattack_routine_owner' AND namespace.nspname IN ('cardattack_api','cardattack_private') AND dependency.deptype='o') OR
      (principal.rolname=p_login AND dependency.deptype='a' AND namespace.nspname='cardattack_api' AND (proc.oid IN ('cardattack_api.health_v1()'::regprocedure,'cardattack_api.commit_check_v1()'::regprocedure,'cardattack_api.memberships_read_v1(uuid)'::regprocedure,'cardattack_api.memberships_add_v1(uuid,jsonb)'::regprocedure) OR (p_login='cardattack_runtime_dev' AND proc.oid='cardattack_api.development_verify_v1()'::regprocedure))))) OR
    (principal.rolname='cardattack_routine_owner' AND dependency.classid='pg_catalog.pg_class'::regclass AND dependency.deptype='a' AND dependency.objid IN (SELECT relation.oid FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace WHERE
      (namespace.nspname='dojo' AND relation.relname IN ('tags','homie','clan','tag_relation','unclejimmy_squad_item','audit_log','tag_relation_id_seq','audit_log_id_seq')) OR
      (namespace.nspname='auth' AND relation.relname='users') OR (namespace.nspname='cardattack_private' AND relation.relname IN ('control','client','receipt')))))
   ))) THEN v_issues:=array_append(v_issues,'OBJECT_AUTHORITY_DRIFT'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_parameter_acl parameter CROSS JOIN LATERAL aclexplode(parameter.paracl) acl WHERE acl.grantee=0 OR acl.grantee IN (SELECT oid FROM pg_catalog.pg_roles WHERE rolname IN (p_login,'cardattack_routine_owner'))) OR
    EXISTS(SELECT 1 FROM pg_catalog.pg_foreign_server server WHERE has_server_privilege(p_login,server.oid,'USAGE') OR has_server_privilege('cardattack_routine_owner',server.oid,'USAGE')) THEN
  v_issues:=array_append(v_issues,'UNRELATED_SERVER_AUTHORITY');
 END IF;
 -- Only this backend temporary namespace has implicit CREATE from the already
 -- fingerprinted TEMP capability; explicit grants/owned objects still fail below.
 -- Public native schemas are fingerprinted above. Application and other schemas
 -- are individually checked, including otherwise-unusable CREATE grants.
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_namespace namespace WHERE namespace.nspname NOT IN ('pg_catalog','information_schema','public') AND namespace.oid<>pg_catalog.pg_my_temp_schema()
  AND
  (has_schema_privilege(p_login,namespace.oid,'CREATE') OR
   (namespace.nspname<>'cardattack_api' AND has_schema_privilege(p_login,namespace.oid,'USAGE')) OR
   has_schema_privilege('cardattack_routine_owner',namespace.oid,'CREATE') OR
   (namespace.nspname NOT IN ('dojo','auth','cardattack_api','cardattack_private') AND has_schema_privilege('cardattack_routine_owner',namespace.oid,'USAGE')))) THEN
  v_issues:=array_append(v_issues,'SCHEMA_ACCESS');
 END IF;
 IF NOT has_schema_privilege(p_login,'cardattack_api','USAGE') THEN v_issues:=array_append(v_issues,'API_USAGE_MISSING'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema')
  AND CASE WHEN relation.relkind IN ('r','p','v','m','f') THEN
   has_table_privilege(p_login,relation.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') OR
   has_any_column_privilege(p_login,relation.oid,'SELECT,INSERT,UPDATE,REFERENCES') ELSE false END) THEN
  v_issues:=array_append(v_issues,'DIRECT_TABLE_ACCESS');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema')
  AND CASE WHEN relation.relkind='S' THEN has_sequence_privilege(p_login,relation.oid,'USAGE,SELECT,UPDATE') ELSE false END) THEN
  v_issues:=array_append(v_issues,'DIRECT_SEQUENCE_ACCESS');
 END IF;
 -- Check every effective definer column privilege, rather than allowing whole
 -- classes of tables or arbitrary new fields in auth/audit.
 FOR v_column IN SELECT namespace.nspname AS schema_name,relation.relname AS table_name,relation.oid AS table_oid,attribute.attnum,attribute.attname
  FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace
  JOIN pg_catalog.pg_attribute attribute ON attribute.attrelid=relation.oid
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema')
    AND relation.relkind IN ('r','p','v','m','f') AND attribute.attnum>0 AND NOT attribute.attisdropped LOOP
  FOREACH v_permission IN ARRAY ARRAY['SELECT','INSERT','UPDATE','REFERENCES'] LOOP
   v_allowed:=CASE v_permission
    WHEN 'SELECT' THEN (v_column.schema_name='dojo' AND v_column.table_name IN ('tags','tag_relation')) OR
     (v_column.schema_name='dojo' AND v_column.table_name='homie' AND v_column.attname IN ('id','name','tag_slug')) OR
     (v_column.schema_name='dojo' AND v_column.table_name='clan' AND v_column.attname IN ('id','name','slug')) OR
     (v_column.schema_name='dojo' AND v_column.table_name='unclejimmy_squad_item' AND v_column.attname IN ('slug','href','kind')) OR
     (v_column.schema_name='cardattack_private' AND v_column.table_name IN ('control','client','receipt')) OR
     (v_column.schema_name='auth' AND v_column.table_name='users' AND v_column.attname IN ('id','email'))
    WHEN 'INSERT' THEN (v_column.schema_name='dojo' AND v_column.table_name='tag_relation' AND v_column.attname IN ('source_tag_id','target_tag_id','relation_type','meta')) OR
     (v_column.schema_name='dojo' AND v_column.table_name='audit_log' AND v_column.attname IN ('action','actor_user_id','feature_key','effect','request_id','meta')) OR
     (v_column.schema_name='cardattack_private' AND v_column.table_name='receipt')
    WHEN 'UPDATE' THEN (v_column.schema_name='cardattack_private' AND v_column.table_name IN ('control','client') AND v_column.attname='revision')
    ELSE false END;
   v_actual:=has_column_privilege('cardattack_routine_owner',v_column.table_oid,v_column.attnum,v_permission);
   IF v_actual IS DISTINCT FROM v_allowed OR has_column_privilege('cardattack_routine_owner',v_column.table_oid,v_column.attnum,v_permission||' WITH GRANT OPTION') THEN
    v_issues:=array_append(v_issues,'DEFINER_COLUMN_DRIFT'); EXIT;
   END IF;
  END LOOP;
  IF 'DEFINER_COLUMN_DRIFT'=ANY(v_issues) THEN EXIT; END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema')
  AND CASE WHEN relation.relkind IN ('r','p','v','m','f') THEN
   has_table_privilege('cardattack_routine_owner',relation.oid,'DELETE,TRUNCATE,TRIGGER,REFERENCES,MAINTAIN') OR pg_get_userbyid(relation.relowner)='cardattack_routine_owner'
   WHEN relation.relkind='S' THEN
    has_sequence_privilege('cardattack_routine_owner',relation.oid,'SELECT,UPDATE') OR
    (has_sequence_privilege('cardattack_routine_owner',relation.oid,'USAGE') IS DISTINCT FROM
      (namespace.nspname='dojo' AND relation.relname IN ('tag_relation_id_seq','audit_log_id_seq'))) OR
    has_sequence_privilege('cardattack_routine_owner',relation.oid,'USAGE WITH GRANT OPTION') ELSE false END) THEN
  v_issues:=array_append(v_issues,'DEFINER_TABLE_DRIFT');
 END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc proc JOIN pg_catalog.pg_namespace namespace ON namespace.oid=proc.pronamespace
  WHERE namespace.nspname NOT IN ('pg_catalog','information_schema') AND (
    (has_schema_privilege(p_login,namespace.oid,'USAGE') AND has_function_privilege(p_login,proc.oid,'EXECUTE') AND NOT(namespace.nspname='cardattack_api' AND
      (proc.oid IN ('cardattack_api.health_v1()'::regprocedure,'cardattack_api.commit_check_v1()'::regprocedure,
       'cardattack_api.memberships_read_v1(uuid)'::regprocedure,'cardattack_api.memberships_add_v1(uuid,jsonb)'::regprocedure) OR
       (p_login='cardattack_runtime_dev' AND proc.oid='cardattack_api.development_verify_v1()'::regprocedure)))) OR
    (has_schema_privilege('cardattack_routine_owner',namespace.oid,'USAGE') AND has_function_privilege('cardattack_routine_owner',proc.oid,'EXECUTE') AND namespace.nspname NOT IN ('cardattack_api','cardattack_private') AND NOT(namespace.nspname IN ('dojo','auth') AND EXISTS(SELECT 1 FROM aclexplode(coalesce(proc.proacl,acldefault('f',proc.proowner))) acl WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE') AND (NOT proc.prosecdef OR proc.prorettype=2279))))) THEN
  v_issues:=array_append(v_issues,'OTHER_CALLABLE_ROUTINES');
 END IF;
 SELECT topology.hash INTO v_hash FROM (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object('table',relation.relname,'name',trigger.tgname,'enabled',trigger.tgenabled,'definition',pg_get_triggerdef(trigger.oid,true)) ORDER BY relation.relname,trigger.tgname),'[]'::jsonb)::text,'UTF8')),'hex') AS hash FROM pg_trigger trigger JOIN pg_class relation ON relation.oid=trigger.tgrelid JOIN pg_namespace namespace ON namespace.oid=relation.relnamespace WHERE namespace.nspname='dojo' AND relation.relname IN ('tags','homie','clan','tag_relation') AND NOT trigger.tgisinternal) topology;
 IF v_hash IS DISTINCT FROM '4e79d1e5cbadfc8092bc70d5c418a87aae053bccfdad4e388539f52230de4142' THEN v_issues:=array_append(v_issues,'TRIGGER_DRIFT'); END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class relation JOIN pg_catalog.pg_namespace namespace ON namespace.oid=relation.relnamespace WHERE ((namespace.nspname='dojo' AND relation.relname IN ('tags','homie','clan','tag_relation','unclejimmy_squad_item')) OR namespace.nspname='cardattack_private' OR (namespace.nspname='auth' AND relation.relname='users')) AND (relation.relrowsecurity OR relation.relforcerowsecurity)) THEN v_issues:=array_append(v_issues,'RLS_CHANGED'); END IF;
 RETURN v_issues;
END $issues$;
REVOKE cardattack_routine_owner FROM tullyelly_admin GRANTED BY tullyelly_admin;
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
DO $preserve$ BEGIN
 IF current_setting('migration.lcs_existing') IS DISTINCT FROM (SELECT encode(sha256(convert_to(jsonb_build_array(
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY singleton) FROM automation_private.control c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY singleton) FROM cardattack_private.control c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY login) FROM automation_private.client c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY login) FROM cardattack_private.client c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY request_id) FROM automation_private.receipt c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY request_id) FROM cardattack_private.receipt c),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY oid) FROM pg_roles c WHERE rolname ~ '^(bricks|cardattack)_'),
 (SELECT jsonb_agg(to_jsonb(c) ORDER BY oid) FROM pg_auth_members c WHERE roleid::regrole::text ~ '^(bricks|cardattack)_')
 )::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION '126 existing operation changed during preparation'; END IF;
END $preserve$;
COMMIT;
