-- WU-1663. Disabled methods only. No credentials, runtime grants or data writes.
BEGIN;
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL TIME ZONE 'UTC';
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='45s';
SET LOCAL transaction_timeout='180s';
DO $target$ BEGIN
 IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin' OR session_user<>current_user
 OR coalesce(current_setting('neon.branch_id',true),'') NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6')
 THEN RAISE EXCEPTION 'Wrong target or operator'; END IF;
END $target$;
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration, experiences_private.enrollment, experiences_private.operation IN SHARE ROW EXCLUSIVE MODE;
DO $baseline$ BEGIN
 IF EXISTS(WITH expected(filename,checksum) AS (VALUES
('111_experience_core.sql','7305d692c894a5d6ba23a9b83cc502218c31fa06b5c1c35a9d83821962124b0b'),
('112_experience_domains.sql','b034d4269baf0641b1e3de215782c64149dbbf77a6f798dbfd31be601b69dc8c'),
('113_experience_history.sql','6b124578ed11fede1910fbd1081d22265068a9c2576df523cc1dd81ae0d7ee19'),
('114_xp_lcs_save_v1.sql','43685d9c8cbcc3661b6ad93d9f764b7a7099ec2cf240ffd95a6be6e14e31faf2'),
('115_xp_trade_save_v1.sql','bb1c1951603a774cc8f5aacb57bd58cbf707d82aaf1f5f85a86a285e20e90004'),
('116_xp_sets_save_v1.sql','6c5166b82528d29ff7fb40f964d5bf608f4e353809edf0f381a22e1d71aa15a1'),
('117_xp_link_save_v1.sql','24cd60bb7419a8439e1490b04ba6fffb8d89b7b6254bb5c17b27cee35c1804f5'),
('118_xp_meal_save_v1.sql','8e804390bcb1f4f1dedf06235f721407ed9ca8115637a16094aedbdde636a2f1'),
('119_xp_antique_save_v1.sql','97225828531eb4aa518ec7b8765d5ec974c8ae86857a7039552d149c80566c95'),
('120_xp_postal_save_v1.sql','4fe8fc4c1e2e8c75b7b23bf956d7093ad0bfe2cf5d23d3416649029b32839881'),
('121_xp_play_save_v1.sql','d90f0dfbe697ac805faea89ca4fbc737735a4785189ab9382fe9539c002035fa'),
('122_xp_build_save_v1.sql','83588661e7561efe62b825dc5869ebf5415cb650a458118071c13f23771e35fd'),
('123_xp_listen_save_v1.sql','0748ab932164276076bf0b588e814c8adfeabbbbb372392ab807e16f556c8d3b'),
('124_lcs_disabled_boundary.sql','d0325d08e6e73c62cf01af29dbbf6c7bc6936ed620fc459bc0a3e70fbe726492'),
('125_lcs_audit_gate.sql','30ce41a0a546cf7986e40d37cce130d78cdb15373e4599977b64f84eb9ce57ba'),
('126_protected_dependencies.sql','bba31e02fc5db5b877589107602373e0913697b409e3e0bd6cbb8e24250f3773'),
('127_lcs_enrollment_window.sql','4391018fae2869c48f683ddcd4916154ff38a726605829cfbcabf7a4d49e31b3'),
('128_lcs_dev_login.sql','454b3ef9018c6685487df297a80ab890306e8598c4a43604a392ffaa4653d034'),
('129_lcs_dev_bootstrap.sql','38c2e4ef04e75fb8b8829224b2aa4da345397a32f5ac159ff93e84f878889661'),
('130_experiences_group.sql','df9b49d77dfa81709526782ea8793c2e84854bf5dd393b6bb5ae933d6956a480'),
('131_experiences_lcs_dev.sql','999ea2633ee8822b0557b5b26f8d26faa31a016e02621e866597aae547f1db1e'),
('132_experiences_session_guard.sql','0abf6438e6c5650aa38c0de9c260c3ade8dcf316016435bb11090127c203224a'),
('133_experiences_postal_dev.sql','79204aaf5ebfc2de5ff49060ffea04683de8af4bb8c8182a77509630c6be9efb'),
('134_disable_lcs.sql','09acb48b5498b7b7a9ee32852a5abd55f8ba1076a43f13b1ae9c095b142880b3'),
('135_reconcile_experiences.sql','2017aa5f8728822844a2aa104677215d4095c62c2c294f45038fe8c15190ccba'),
('136_experiences_dev_login.sql','05e01c37f9daea1c59256c09acf4e8fc213e53f610a2ef1d69986cc3b2281b81'),
('137_group_stop_rehearsal.sql','a20de8f368d2919a81b002ee38cd011a3a49b91fafa8417ee6ae7f6bd328317f'),
('138_clear_stop_approval.sql','6d512b4296bf96e2863f049c0c8057f829064b1b3f3c00afa02889401feadebb'),
('139_experience_catchup.sql','387cdbd166abe7885737ed37553e8e4b9fa508d53a6887335aa4fce8c8a89c7c')
 ), actual AS (SELECT * FROM dojo.schema_migration WHERE substring(filename from '^[0-9]+')::numeric>=111
 AND filename<>'140_grouped_capture.sql')
 SELECT FROM expected e FULL JOIN actual a USING(filename)
 WHERE a.filename IS NULL OR e.filename IS NULL OR a.checksum IS DISTINCT FROM e.checksum
 OR a.checksum_algorithm IS DISTINCT FROM 'sha256' OR a.status IS DISTINCT FROM 'applied'
 OR a.applied_at IS NULL OR a.error_message IS NOT NULL)
 THEN RAISE EXCEPTION 'Unexpected migration history'; END IF;
 IF (SELECT count(*) FROM experiences_private.enrollment)<>1
 OR NOT EXISTS(SELECT FROM experiences_private.enrollment WHERE singleton AND NOT enabled
 AND branch_id=current_setting('neon.branch_id') AND login=CASE branch_id WHEN 'br-crimson-fog-ae22ws22'
 THEN 'experiences_runtime_dev' ELSE 'experiences_runtime_prod' END)

 OR EXISTS(SELECT FROM experiences_private.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL)
 OR EXISTS(SELECT FROM experiences_private.audit)
 OR EXISTS(SELECT FROM pg_stat_activity WHERE usename IN ('experiences_runtime_dev','experiences_runtime_prod','collections_runtime_dev','collections_runtime_prod'))
 THEN RAISE EXCEPTION 'Require closed, drained groups'; END IF;
END $baseline$;
DO $inputs$ BEGIN
 IF EXISTS(WITH expected(sig,hash,crlf) AS (VALUES
('dojo.xp_meal_save_v1(uuid,jsonb,text)','1fce9df2fd574765e9375ac733a8da078d8c39ced36e9f1067b8c438e3669654','8d24882d720001e2c6b3a9dd0bc8d27da652f286fc2585b158a560587bbca98b'),('dojo.xp_antique_save_v1(uuid,jsonb,text)','0c7f1b03a0081f75194b8af755e76889abd54f023393622f029f78861271cc05','d104154d2df9f3224935c901ba7b8bc1070d6ed264f0e0e841175090b10f0516'),('dojo.xp_play_save_v1(uuid,jsonb,text)','bf51f452736c5b32bce369c52c29c0a1d24ef76e7a22ff37533fd760f049a7b4','9e39ee26e9d98739f1ed0386989b6da02c8a4a30bd2eb6748592fae76dfcb9b6'),('dojo.xp_listen_save_v1(uuid,jsonb,text)','ec6f519cca52a9fcf5f23182042e9b66d0f58f401e2bb399e328c0d72b4a8140','330a9317ff83e587bee5763a057491a549055a8802531a22eeb5b1462064465f'),('dojo.xp_trade_save_v1(uuid,jsonb,text)','400c14523a668d3930afe3a4ffb63a60f76306241ddba184ac80ab254c619964','a01b921728f4c9347163d013ab5ac9021b6fc2ecc65d191a25ab4d76c7758032'),('dojo.xp_sets_save_v1(uuid,jsonb,text)','d57fd8fee5739158d3748950fa3718ecd7d7c415a4f5168ca96e7a315185323c','fe96c80b34048ed67ec1787ae4332d3c69ec4ebedf00f8d7f3bb3c3d82740e8a'),('dojo.xp_link_save_v1(uuid,jsonb,text)','4c046e51b4285517a1f3c3f2b2762c753ad19a2bcbf04ca46609b035ed445bf1','79509a781b957c72cf7e84465fe0f9c04bd00bd2bf6dfd4bd5bb053f3e4ca0bd'))
 SELECT FROM expected e LEFT JOIN pg_proc p ON p.oid=to_regprocedure(sig)
 WHERE p.oid IS NULL OR p.proowner<>'tullyelly_admin'::regrole OR p.prosecdef OR p.prokind<>'f'
 OR p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, pg_temp']
 OR encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') NOT IN (hash,crlf)
 OR p.proacl IS NULL OR EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner)) THEN RAISE EXCEPTION 'Unexpected underlying save implementation or access'; END IF;
END $inputs$;
DO $unused$ BEGIN
 IF EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '140%')
 OR EXISTS(SELECT FROM pg_roles WHERE rolname IN ('experiences_meal_owner','experiences_antique_owner','experiences_play_owner','experiences_listen_owner','collections_trade_owner','collections_sets_owner','collections_link_owner') OR left(rolname,12)='collections_')
 OR EXISTS(SELECT FROM pg_namespace WHERE nspname IN ('collections_api','collections_private'))
 OR (SELECT count(*) FROM experiences_private.operation)<>2
 OR EXISTS(SELECT FROM experiences_private.operation WHERE operation NOT IN ('card.lcs.save.v1','experience.postal.save.v1'))
 OR (SELECT count(*) FROM pg_proc WHERE pronamespace='experiences_api'::regnamespace)<>8
 THEN RAISE EXCEPTION 'Slot, role, operation or schema conflict'; END IF;
END $unused$;

ALTER TABLE experiences_private.operation DROP CONSTRAINT operation_operation_check,
 ADD CONSTRAINT operation_operation_check CHECK(operation IN ('experience.meal.save.v1','experience.antique.save.v1','experience.play.save.v1','experience.listen.save.v1','card.lcs.save.v1','experience.postal.save.v1'));

INSERT INTO experiences_private.operation(operation) VALUES ('experience.meal.save.v1'),('experience.antique.save.v1'),('experience.play.save.v1'),('experience.listen.save.v1');
-- The result may identify a batch, opinion or event. Validate against the typed receipt.
CREATE TABLE experiences_private.result_audit(
 operation text NOT NULL REFERENCES experiences_private.operation CHECK(operation IN ('experience.meal.save.v1','experience.antique.save.v1','experience.play.save.v1','experience.listen.save.v1')),
 request_id uuid NOT NULL, result_id uuid NOT NULL, fingerprint text NOT NULL CHECK(fingerprint ~ '^[a-f0-9]{64}$'),
 approval uuid NOT NULL, actor uuid NOT NULL DEFAULT '3139edc3-2957-4804-aabc-814070eab5d2' CHECK(actor='3139edc3-2957-4804-aabc-814070eab5d2'),
 caller name NOT NULL DEFAULT session_user, recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(operation,request_id)
);
REVOKE ALL ON experiences_private.result_audit FROM PUBLIC;
CREATE FUNCTION experiences_private.result_guard_v1(op text,writing boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $body$
DECLARE token uuid;
BEGIN
 IF current_database()<>'tullyelly_db' OR session_user IS DISTINCT FROM (CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'experiences_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'experiences_runtime_prod' END)::name
 OR current_setting('transaction_isolation')<>'read committed' OR op IS NULL
 OR (current_user,op) NOT IN (('experiences_meal_owner','experience.meal.save.v1'),('experiences_antique_owner','experience.antique.save.v1'),('experiences_play_owner','experience.play.save.v1'),('experiences_listen_owner','experience.listen.save.v1'))
 THEN RAISE EXCEPTION 'WRONG_TARGET' USING ERRCODE='42501'; END IF;
 IF writing THEN
  PERFORM 1 FROM experiences_private.enrollment WHERE singleton FOR SHARE;
  PERFORM 1 FROM experiences_private.operation WHERE operation=op FOR SHARE;
 END IF;
 SELECT o.approval INTO token FROM experiences_private.enrollment g
 JOIN pg_roles r ON r.rolname=g.login CROSS JOIN experiences_private.operation o
 WHERE g.singleton AND g.branch_id=current_setting('neon.branch_id') AND g.login=session_user
 AND g.actor='3139edc3-2957-4804-aabc-814070eab5d2' AND g.enabled
 AND g.issued_at<=clock_timestamp() AND g.expires_at>clock_timestamp()
 AND r.rolcanlogin AND r.rolvaliduntil=g.expires_at AND NOT (r.rolsuper OR r.rolinherit OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls)
 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid)
 -- The definer cannot see the login's backend_start. The activation
 -- trigger drains old connections. Require a fresh transaction and a
 -- live backend bound to this exact login, using visible identity fields.
 AND EXISTS (SELECT FROM pg_stat_activity s WHERE s.pid=pg_backend_pid() AND s.usesysid=r.oid)
 AND o.operation=op AND o.enabled AND o.approved_at BETWEEN g.issued_at AND transaction_timestamp();
 IF token IS NULL THEN RAISE EXCEPTION 'OPERATION_DISABLED' USING ERRCODE='42501'; END IF;
 RETURN token;
END;
$body$;
REVOKE ALL ON FUNCTION experiences_private.result_guard_v1(text,boolean) FROM PUBLIC;

CREATE ROLE experiences_meal_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT experiences_meal_owner TO tullyelly_admin WITH INHERIT TRUE, SET TRUE GRANTED BY tullyelly_admin;
GRANT USAGE,CREATE ON SCHEMA experiences_api TO experiences_meal_owner;
CREATE FUNCTION experiences_api.meal_ready_v1() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN RETURN experiences_private.result_guard_v1('experience.meal.save.v1',false); END;
$body$;
ALTER FUNCTION experiences_api.meal_ready_v1() OWNER TO experiences_meal_owner;
REVOKE ALL ON FUNCTION experiences_api.meal_ready_v1() FROM PUBLIC;
CREATE FUNCTION experiences_api.meal_commit_v1(p_id uuid,p_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM experiences_private.result_guard_v1('experience.meal.save.v1',true);
 IF NOT EXISTS(SELECT FROM experiences_private.result_audit a JOIN dojo.xp_meal_receipt r USING(request_id)
 WHERE a.operation='experience.meal.save.v1' AND a.request_id=p_id AND a.caller=session_user AND r.caller=session_user
 AND a.fingerprint=p_hash AND r.response->>'fingerprint'=p_hash AND r.response->>'id'=a.result_id::text
 AND r.response->>'requestId'=p_id::text)
 THEN RAISE EXCEPTION 'COMMIT_DENIED' USING ERRCODE='42501'; END IF;
 PERFORM experiences_private.result_guard_v1('experience.meal.save.v1',true);
 RETURN true;
END;
$body$;
ALTER FUNCTION experiences_api.meal_commit_v1(uuid,text) OWNER TO experiences_meal_owner;
REVOKE ALL ON FUNCTION experiences_api.meal_commit_v1(uuid,text) FROM PUBLIC;
CREATE FUNCTION experiences_api.meal_read_v1(p_id uuid,p_input jsonb) RETURNS TABLE(receipt jsonb,verified boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM experiences_private.result_guard_v1('experience.meal.save.v1',false);
 IF EXISTS(SELECT FROM dojo.xp_meal_receipt r WHERE r.request_id=p_id AND
 (r.caller<>session_user OR r.digest IS DISTINCT FROM sha256(convert_to(p_input::text,'UTF8'))))
 THEN RAISE EXCEPTION 'REQUEST_CONFLICT'; END IF;
 RETURN QUERY SELECT facts.receipt,coalesce(facts.verified,false) AND EXISTS(
 SELECT FROM experiences_private.result_audit a WHERE a.operation='experience.meal.save.v1' AND a.request_id=p_id AND a.caller=session_user
 AND a.fingerprint=facts.receipt->>'fingerprint' AND a.result_id::text=facts.receipt->>'id'
 AND facts.receipt->>'requestId'=p_id::text)
 FROM (
SELECT r.response AS receipt,r.digest=sha256(convert_to(($2::jsonb)::text,'UTF8')) AND EXISTS(
 SELECT FROM dojo.xp_meal m JOIN dojo.xp_event e ON e.id=m.event WHERE m.event=(r.response->>'id')::uuid
 AND m.subject=($2::jsonb->>'subject')::uuid AND m.day=($2::jsonb->>'on')::date AND e.stop=($2::jsonb->>'stop')::integer
 AND (SELECT count(*) FROM dojo.xp_diner WHERE meal=m.event)=jsonb_array_length($2::jsonb->'diners')
 AND (SELECT count(*) FROM dojo.xp_dish WHERE meal=m.event)=jsonb_array_length($2::jsonb->'dishes')
 AND (SELECT count(*) FROM dojo.xp_meal_photo WHERE meal=m.event)=jsonb_array_length($2::jsonb->'photos')
 ) AS verified FROM (SELECT $1::uuid AS request_id) q LEFT JOIN dojo.xp_meal_receipt r USING(request_id)
 ) facts;
END;
$body$;
ALTER FUNCTION experiences_api.meal_read_v1(uuid,jsonb) OWNER TO experiences_meal_owner;
REVOKE ALL ON FUNCTION experiences_api.meal_read_v1(uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION experiences_api.meal_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
DECLARE result jsonb; token uuid; replay boolean;
BEGIN
 token:=experiences_private.result_guard_v1('experience.meal.save.v1',true);
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR octet_length(p::text)>16384
 OR p_hash IS NULL OR p_hash !~ '^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_meal_save_v1:'||p_id,0));
 replay:=EXISTS(SELECT FROM dojo.xp_meal_receipt WHERE request_id=p_id);
 IF replay THEN PERFORM experiences_api.meal_commit_v1(p_id,p_hash); END IF;
 result:=dojo.xp_meal_save_v1(p_id,p,p_hash);
 IF NOT replay THEN
  INSERT INTO experiences_private.result_audit(operation,request_id,result_id,fingerprint,approval)
  VALUES('experience.meal.save.v1',p_id,(result->>'id')::uuid,p_hash,token);
 END IF;
 IF NOT EXISTS(SELECT FROM experiences_api.meal_read_v1(p_id,p) x WHERE x.verified AND x.receipt=result)
 THEN RAISE EXCEPTION 'FACT_MISMATCH'; END IF;
 PERFORM experiences_api.meal_commit_v1(p_id,p_hash);
 RETURN result;
END;
$body$;
ALTER FUNCTION experiences_api.meal_save_v1(uuid,jsonb,text) OWNER TO experiences_meal_owner;
REVOKE ALL ON FUNCTION experiences_api.meal_save_v1(uuid,jsonb,text) FROM PUBLIC;
REVOKE ALL ON SCHEMA experiences_api FROM experiences_meal_owner;
REVOKE experiences_meal_owner FROM tullyelly_admin GRANTED BY tullyelly_admin;

CREATE ROLE experiences_antique_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT experiences_antique_owner TO tullyelly_admin WITH INHERIT TRUE, SET TRUE GRANTED BY tullyelly_admin;
GRANT USAGE,CREATE ON SCHEMA experiences_api TO experiences_antique_owner;
CREATE FUNCTION experiences_api.antique_ready_v1() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN RETURN experiences_private.result_guard_v1('experience.antique.save.v1',false); END;
$body$;
ALTER FUNCTION experiences_api.antique_ready_v1() OWNER TO experiences_antique_owner;
REVOKE ALL ON FUNCTION experiences_api.antique_ready_v1() FROM PUBLIC;
CREATE FUNCTION experiences_api.antique_commit_v1(p_id uuid,p_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM experiences_private.result_guard_v1('experience.antique.save.v1',true);
 IF NOT EXISTS(SELECT FROM experiences_private.result_audit a JOIN dojo.xp_antique_receipt r USING(request_id)
 WHERE a.operation='experience.antique.save.v1' AND a.request_id=p_id AND a.caller=session_user AND r.caller=session_user
 AND a.fingerprint=p_hash AND r.response->>'fingerprint'=p_hash AND r.response->>'id'=a.result_id::text
 AND r.response->>'requestId'=p_id::text)
 THEN RAISE EXCEPTION 'COMMIT_DENIED' USING ERRCODE='42501'; END IF;
 PERFORM experiences_private.result_guard_v1('experience.antique.save.v1',true);
 RETURN true;
END;
$body$;
ALTER FUNCTION experiences_api.antique_commit_v1(uuid,text) OWNER TO experiences_antique_owner;
REVOKE ALL ON FUNCTION experiences_api.antique_commit_v1(uuid,text) FROM PUBLIC;
CREATE FUNCTION experiences_api.antique_read_v1(p_id uuid,p_input jsonb) RETURNS TABLE(receipt jsonb,verified boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM experiences_private.result_guard_v1('experience.antique.save.v1',false);
 IF EXISTS(SELECT FROM dojo.xp_antique_receipt r WHERE r.request_id=p_id AND
 (r.caller<>session_user OR r.digest IS DISTINCT FROM sha256(convert_to(p_input::text,'UTF8'))))
 THEN RAISE EXCEPTION 'REQUEST_CONFLICT'; END IF;
 RETURN QUERY SELECT facts.receipt,coalesce(facts.verified,false) AND EXISTS(
 SELECT FROM experiences_private.result_audit a WHERE a.operation='experience.antique.save.v1' AND a.request_id=p_id AND a.caller=session_user
 AND a.fingerprint=facts.receipt->>'fingerprint' AND a.result_id::text=facts.receipt->>'id'
 AND facts.receipt->>'requestId'=p_id::text)
 FROM (
SELECT r.response AS receipt,r.digest=sha256(convert_to(p::text,'UTF8')) AND EXISTS(
 SELECT FROM dojo.xp_shopping v JOIN dojo.xp_event e ON e.id=v.event
 WHERE v.event=(r.response->>'id')::uuid AND v.subject=(p->>'subject')::uuid AND e.withdrawn_at IS NULL
 AND CASE WHEN p->>'action'='visit' THEN
 v.day=(p->>'on')::date AND e.stop=(p->>'stop')::integer AND v.purchased IS NOT DISTINCT FROM (p->>'purchased')::boolean
 AND v.specialty IS NOT DISTINCT FROM p->>'specialty'
 AND (SELECT count(*) FROM dojo.xp_find WHERE visit=v.event)=jsonb_array_length(p->'finds')
 AND NOT EXISTS(SELECT FROM jsonb_array_elements(p->'finds') WITH ORDINALITY AS items(item,n)
 LEFT JOIN dojo.xp_find f ON f.visit=v.event AND f.line=n
 WHERE f.title IS DISTINCT FROM item->>'title' OR f.booth IS DISTINCT FROM item->>'booth'
 OR f.acquired IS DISTINCT FROM (item->>'acquired')::boolean OR f.price IS DISTINCT FROM (item->>'price')::numeric
 OR f.currency IS DISTINCT FROM item->>'currency')
 ELSE v.event=(p->>'visit')::uuid AND EXISTS(SELECT FROM dojo.xp_find_link l
 WHERE l.visit=v.event AND l.line=(p->>'line')::integer AND l.linked_on=(p->>'on')::date
 AND l.related IS NOT DISTINCT FROM (p->>'related')::uuid AND l.gallery IS NOT DISTINCT FROM p->>'gallery') END
 ) AS verified FROM (SELECT $1::uuid request_id,$2::jsonb p) input LEFT JOIN dojo.xp_antique_receipt r USING(request_id)
 ) facts;
END;
$body$;
ALTER FUNCTION experiences_api.antique_read_v1(uuid,jsonb) OWNER TO experiences_antique_owner;
REVOKE ALL ON FUNCTION experiences_api.antique_read_v1(uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION experiences_api.antique_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
DECLARE result jsonb; token uuid; replay boolean;
BEGIN
 token:=experiences_private.result_guard_v1('experience.antique.save.v1',true);
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR octet_length(p::text)>16384
 OR p_hash IS NULL OR p_hash !~ '^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_antique_save_v1:'||p_id,0));
 replay:=EXISTS(SELECT FROM dojo.xp_antique_receipt WHERE request_id=p_id);
 IF replay THEN PERFORM experiences_api.antique_commit_v1(p_id,p_hash); END IF;
 result:=dojo.xp_antique_save_v1(p_id,p,p_hash);
 IF NOT replay THEN
  INSERT INTO experiences_private.result_audit(operation,request_id,result_id,fingerprint,approval)
  VALUES('experience.antique.save.v1',p_id,(result->>'id')::uuid,p_hash,token);
 END IF;
 IF NOT EXISTS(SELECT FROM experiences_api.antique_read_v1(p_id,p) x WHERE x.verified AND x.receipt=result)
 THEN RAISE EXCEPTION 'FACT_MISMATCH'; END IF;
 PERFORM experiences_api.antique_commit_v1(p_id,p_hash);
 RETURN result;
END;
$body$;
ALTER FUNCTION experiences_api.antique_save_v1(uuid,jsonb,text) OWNER TO experiences_antique_owner;
REVOKE ALL ON FUNCTION experiences_api.antique_save_v1(uuid,jsonb,text) FROM PUBLIC;
REVOKE ALL ON SCHEMA experiences_api FROM experiences_antique_owner;
REVOKE experiences_antique_owner FROM tullyelly_admin GRANTED BY tullyelly_admin;

CREATE ROLE experiences_play_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT experiences_play_owner TO tullyelly_admin WITH INHERIT TRUE, SET TRUE GRANTED BY tullyelly_admin;
GRANT USAGE,CREATE ON SCHEMA experiences_api TO experiences_play_owner;
CREATE FUNCTION experiences_api.play_ready_v1() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN RETURN experiences_private.result_guard_v1('experience.play.save.v1',false); END;
$body$;
ALTER FUNCTION experiences_api.play_ready_v1() OWNER TO experiences_play_owner;
REVOKE ALL ON FUNCTION experiences_api.play_ready_v1() FROM PUBLIC;
CREATE FUNCTION experiences_api.play_commit_v1(p_id uuid,p_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM experiences_private.result_guard_v1('experience.play.save.v1',true);
 IF NOT EXISTS(SELECT FROM experiences_private.result_audit a JOIN dojo.xp_play_receipt r USING(request_id)
 WHERE a.operation='experience.play.save.v1' AND a.request_id=p_id AND a.caller=session_user AND r.caller=session_user
 AND a.fingerprint=p_hash AND r.response->>'fingerprint'=p_hash AND r.response->>'id'=a.result_id::text
 AND r.response->>'requestId'=p_id::text)
 THEN RAISE EXCEPTION 'COMMIT_DENIED' USING ERRCODE='42501'; END IF;
 PERFORM experiences_private.result_guard_v1('experience.play.save.v1',true);
 RETURN true;
END;
$body$;
ALTER FUNCTION experiences_api.play_commit_v1(uuid,text) OWNER TO experiences_play_owner;
REVOKE ALL ON FUNCTION experiences_api.play_commit_v1(uuid,text) FROM PUBLIC;
CREATE FUNCTION experiences_api.play_read_v1(p_id uuid,p_input jsonb) RETURNS TABLE(receipt jsonb,verified boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM experiences_private.result_guard_v1('experience.play.save.v1',false);
 IF EXISTS(SELECT FROM dojo.xp_play_receipt r WHERE r.request_id=p_id AND
 (r.caller<>session_user OR r.digest IS DISTINCT FROM sha256(convert_to(p_input::text,'UTF8'))))
 THEN RAISE EXCEPTION 'REQUEST_CONFLICT'; END IF;
 RETURN QUERY SELECT facts.receipt,coalesce(facts.verified,false) AND EXISTS(
 SELECT FROM experiences_private.result_audit a WHERE a.operation='experience.play.save.v1' AND a.request_id=p_id AND a.caller=session_user
 AND a.fingerprint=facts.receipt->>'fingerprint' AND a.result_id::text=facts.receipt->>'id'
 AND facts.receipt->>'requestId'=p_id::text)
 FROM (
SELECT r.response AS receipt,r.digest=sha256(convert_to(p::text,'UTF8')) AND
 CASE WHEN p->>'action'='session' THEN EXISTS (
 SELECT FROM dojo.xp_play v JOIN dojo.xp_event e ON e.id=v.event LEFT JOIN dojo.xp_run x ON x.id=v.run
 WHERE v.event=(r.response->>'id')::uuid AND v.subject=(p->>'subject')::uuid
 AND v.day=(p->>'on')::date AND e.stop=(p->>'stop')::integer
 AND v.minutes IS NOT DISTINCT FROM (p->>'minutes')::integer
 AND v.completed IS NOT DISTINCT FROM (p->>'completed')::boolean
 AND v.platform IS NOT DISTINCT FROM (p->>'platform')
 AND v.achievement IS NOT DISTINCT FROM (p->>'achievement')
 AND v.progress IS NOT DISTINCT FROM (p->>'progress')
 AND CASE WHEN p ? 'newRun' THEN x.run_key=p->>'newRun' ELSE v.run IS NOT DISTINCT FROM (p->>'run')::uuid END
 AND ARRAY(SELECT label FROM dojo.xp_play_companion WHERE event=v.event ORDER BY label)
 =ARRAY(SELECT value FROM jsonb_array_elements_text(p->'companions') ORDER BY value))
 ELSE EXISTS (
 SELECT FROM dojo.xp_opinion o JOIN dojo.xp_revision v ON v.opinion=o.id JOIN dojo.xp_reviewer g ON g.id=o.reviewer
 WHERE o.id=(r.response->>'id')::uuid AND o.subject=(p->>'subject')::uuid AND o.event IS NULL AND o.kind='save-point'
 AND CASE WHEN p ? 'guest' THEN g.id=(p->>'guest')::uuid AND g.identity_kind='guest' ELSE g.identity_kind='owner' END
 AND v.revision=1+coalesce((p#>>'{change,expectedRevision}')::integer,0) AND v.effective_on=(p->>'on')::date
 AND v.score IS NOT DISTINCT FROM (p->>'score')::numeric AND v.verdict IS NOT DISTINCT FROM (p->>'verdict')
 AND (SELECT jsonb_object_agg(a.code,a.value) FROM dojo.xp_answer a WHERE a.opinion=o.id AND a.revision=v.revision)
 IS NOT DISTINCT FROM nullif(p->'answers','{}'::jsonb))
 END AS verified FROM (SELECT $1::uuid request_id,$2::jsonb p) input LEFT JOIN dojo.xp_play_receipt r USING(request_id)
 ) facts;
END;
$body$;
ALTER FUNCTION experiences_api.play_read_v1(uuid,jsonb) OWNER TO experiences_play_owner;
REVOKE ALL ON FUNCTION experiences_api.play_read_v1(uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION experiences_api.play_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
DECLARE result jsonb; token uuid; replay boolean;
BEGIN
 token:=experiences_private.result_guard_v1('experience.play.save.v1',true);
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR octet_length(p::text)>16384
 OR p_hash IS NULL OR p_hash !~ '^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_play_save_v1:'||p_id,0));
 replay:=EXISTS(SELECT FROM dojo.xp_play_receipt WHERE request_id=p_id);
 IF replay THEN PERFORM experiences_api.play_commit_v1(p_id,p_hash); END IF;
 result:=dojo.xp_play_save_v1(p_id,p,p_hash);
 IF NOT replay THEN
  INSERT INTO experiences_private.result_audit(operation,request_id,result_id,fingerprint,approval)
  VALUES('experience.play.save.v1',p_id,(result->>'id')::uuid,p_hash,token);
 END IF;
 IF NOT EXISTS(SELECT FROM experiences_api.play_read_v1(p_id,p) x WHERE x.verified AND x.receipt=result)
 THEN RAISE EXCEPTION 'FACT_MISMATCH'; END IF;
 PERFORM experiences_api.play_commit_v1(p_id,p_hash);
 RETURN result;
END;
$body$;
ALTER FUNCTION experiences_api.play_save_v1(uuid,jsonb,text) OWNER TO experiences_play_owner;
REVOKE ALL ON FUNCTION experiences_api.play_save_v1(uuid,jsonb,text) FROM PUBLIC;
REVOKE ALL ON SCHEMA experiences_api FROM experiences_play_owner;
REVOKE experiences_play_owner FROM tullyelly_admin GRANTED BY tullyelly_admin;

CREATE ROLE experiences_listen_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT experiences_listen_owner TO tullyelly_admin WITH INHERIT TRUE, SET TRUE GRANTED BY tullyelly_admin;
GRANT USAGE,CREATE ON SCHEMA experiences_api TO experiences_listen_owner;
CREATE FUNCTION experiences_api.listen_ready_v1() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN RETURN experiences_private.result_guard_v1('experience.listen.save.v1',false); END;
$body$;
ALTER FUNCTION experiences_api.listen_ready_v1() OWNER TO experiences_listen_owner;
REVOKE ALL ON FUNCTION experiences_api.listen_ready_v1() FROM PUBLIC;
CREATE FUNCTION experiences_api.listen_commit_v1(p_id uuid,p_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM experiences_private.result_guard_v1('experience.listen.save.v1',true);
 IF NOT EXISTS(SELECT FROM experiences_private.result_audit a JOIN dojo.xp_listen_receipt r USING(request_id)
 WHERE a.operation='experience.listen.save.v1' AND a.request_id=p_id AND a.caller=session_user AND r.caller=session_user
 AND a.fingerprint=p_hash AND r.response->>'fingerprint'=p_hash AND r.response->>'id'=a.result_id::text
 AND r.response->>'requestId'=p_id::text)
 THEN RAISE EXCEPTION 'COMMIT_DENIED' USING ERRCODE='42501'; END IF;
 PERFORM experiences_private.result_guard_v1('experience.listen.save.v1',true);
 RETURN true;
END;
$body$;
ALTER FUNCTION experiences_api.listen_commit_v1(uuid,text) OWNER TO experiences_listen_owner;
REVOKE ALL ON FUNCTION experiences_api.listen_commit_v1(uuid,text) FROM PUBLIC;
CREATE FUNCTION experiences_api.listen_read_v1(p_id uuid,p_input jsonb) RETURNS TABLE(receipt jsonb,verified boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM experiences_private.result_guard_v1('experience.listen.save.v1',false);
 IF EXISTS(SELECT FROM dojo.xp_listen_receipt r WHERE r.request_id=p_id AND
 (r.caller<>session_user OR r.digest IS DISTINCT FROM sha256(convert_to(p_input::text,'UTF8'))))
 THEN RAISE EXCEPTION 'REQUEST_CONFLICT'; END IF;
 RETURN QUERY SELECT facts.receipt,coalesce(facts.verified,false) AND EXISTS(
 SELECT FROM experiences_private.result_audit a WHERE a.operation='experience.listen.save.v1' AND a.request_id=p_id AND a.caller=session_user
 AND a.fingerprint=facts.receipt->>'fingerprint' AND a.result_id::text=facts.receipt->>'id'
 AND facts.receipt->>'requestId'=p_id::text)
 FROM (
SELECT r.response AS receipt,r.digest=sha256(convert_to(p::text,'UTF8')) AND EXISTS (
 SELECT FROM dojo.xp_recording x JOIN dojo.xp_subject s ON s.id=x.subject
 WHERE s.id=(p->>'subject')::uuid AND s.canonical=p->>'key'
 AND (NOT (p ? 'newRecording') OR (s.display_name=p#>>'{newRecording,title}' AND x.artist=p#>>'{newRecording,artist}'
 AND x.edition IS NOT DISTINCT FROM (p#>>'{newRecording,edition}')
 AND x.release_key IS NOT DISTINCT FROM ('discogs:'||(p#>>'{newRecording,discogsRelease}'))
 AND NOT EXISTS(SELECT value::integer FROM jsonb_array_elements_text(p#>'{newRecording,credits}') EXCEPT SELECT tag_id FROM dojo.xp_subject_tag WHERE subject=s.id)))
 AND (p->>'action'='review' OR EXISTS (
 SELECT FROM dojo.xp_listen l JOIN dojo.xp_event e ON e.id=l.event
 WHERE l.event=(r.response->>'id')::uuid AND l.subject=s.id AND l.day=(p->>'on')::date AND e.stop=(p->>'stop')::integer
 AND l.medium IS NOT DISTINCT FROM (p->>'medium')))
 AND (NOT (p ? 'review') OR EXISTS (
 SELECT FROM dojo.xp_opinion o JOIN dojo.xp_revision v ON v.opinion=o.id JOIN dojo.xp_reviewer g ON g.id=o.reviewer
 WHERE o.subject=s.id AND o.kind='crates' AND v.revision=1 AND v.effective_on=(p->>'on')::date
 AND CASE WHEN p->>'action'='review' THEN o.event IS NULL AND o.id=(r.response->>'id')::uuid ELSE o.event=(r.response->>'id')::uuid END
 AND CASE WHEN p->'review' ? 'guest' THEN g.identity_kind='guest' AND g.id=(p#>>'{review,guest}')::uuid ELSE g.identity_kind='owner' END
 AND v.score IS NOT DISTINCT FROM (p#>>'{review,score}')::numeric AND v.verdict IS NOT DISTINCT FROM (p#>>'{review,replay}')
 AND v.assessment IS NOT DISTINCT FROM (p#>>'{review,words}')
 AND (SELECT value FROM dojo.xp_answer WHERE opinion=o.id AND revision=1 AND code='production') IS NOT DISTINCT FROM (p#>>'{review,production}')))
 ) AS verified FROM (SELECT $1::uuid request_id,$2::jsonb p) input LEFT JOIN dojo.xp_listen_receipt r USING(request_id)
 ) facts;
END;
$body$;
ALTER FUNCTION experiences_api.listen_read_v1(uuid,jsonb) OWNER TO experiences_listen_owner;
REVOKE ALL ON FUNCTION experiences_api.listen_read_v1(uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION experiences_api.listen_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
DECLARE result jsonb; token uuid; replay boolean;
BEGIN
 token:=experiences_private.result_guard_v1('experience.listen.save.v1',true);
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR octet_length(p::text)>16384
 OR p_hash IS NULL OR p_hash !~ '^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_listen_save_v1:'||p_id,0));
 replay:=EXISTS(SELECT FROM dojo.xp_listen_receipt WHERE request_id=p_id);
 IF replay THEN PERFORM experiences_api.listen_commit_v1(p_id,p_hash); END IF;
 result:=dojo.xp_listen_save_v1(p_id,p,p_hash);
 IF NOT replay THEN
  INSERT INTO experiences_private.result_audit(operation,request_id,result_id,fingerprint,approval)
  VALUES('experience.listen.save.v1',p_id,(result->>'id')::uuid,p_hash,token);
 END IF;
 IF NOT EXISTS(SELECT FROM experiences_api.listen_read_v1(p_id,p) x WHERE x.verified AND x.receipt=result)
 THEN RAISE EXCEPTION 'FACT_MISMATCH'; END IF;
 PERFORM experiences_api.listen_commit_v1(p_id,p_hash);
 RETURN result;
END;
$body$;
ALTER FUNCTION experiences_api.listen_save_v1(uuid,jsonb,text) OWNER TO experiences_listen_owner;
REVOKE ALL ON FUNCTION experiences_api.listen_save_v1(uuid,jsonb,text) FROM PUBLIC;
REVOKE ALL ON SCHEMA experiences_api FROM experiences_listen_owner;
REVOKE experiences_listen_owner FROM tullyelly_admin GRANTED BY tullyelly_admin;

CREATE SCHEMA collections_private;
CREATE SCHEMA collections_api;
REVOKE ALL ON SCHEMA collections_private,collections_api FROM PUBLIC;
DO $identity$ BEGIN
 IF current_setting('neon.branch_id')='br-crimson-fog-ae22ws22' THEN
  CREATE ROLE collections_runtime_dev NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 2;
 ELSE
  CREATE ROLE collections_runtime_prod NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 2;
 END IF;
END $identity$;
CREATE TABLE collections_private.enrollment(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 branch_id text NOT NULL, login name UNIQUE NOT NULL,
 actor uuid NOT NULL REFERENCES auth.users(id) CHECK(actor='3139edc3-2957-4804-aabc-814070eab5d2'),
 enabled boolean NOT NULL DEFAULT false, issued_at timestamptz,expires_at timestamptz,
 CHECK((branch_id,login) IN (('br-crimson-fog-ae22ws22','collections_runtime_dev'),('br-withered-snow-aea0yck6','collections_runtime_prod'))),
 CHECK((issued_at IS NULL AND expires_at IS NULL AND NOT enabled) OR
 (issued_at IS NOT NULL AND expires_at IS NOT NULL AND isfinite(issued_at) AND isfinite(expires_at)
 AND expires_at>issued_at AND expires_at-issued_at<=interval '2160 hours'))
);
INSERT INTO collections_private.enrollment(branch_id,login,actor)
SELECT current_setting('neon.branch_id'),CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'collections_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'collections_runtime_prod' END,'3139edc3-2957-4804-aabc-814070eab5d2';
CREATE TABLE collections_private.operation(
 operation text PRIMARY KEY CHECK(operation IN ('card.trade.save.v1','card.sets.save.v1','card.link.save.v1')),
 enabled boolean NOT NULL DEFAULT false, approval uuid UNIQUE, approved_at timestamptz,
 CHECK((enabled AND approval IS NOT NULL AND approved_at IS NOT NULL) OR
 (NOT enabled AND approval IS NULL AND approved_at IS NULL))
);
REVOKE ALL ON collections_private.operation,collections_private.enrollment FROM PUBLIC;
CREATE FUNCTION collections_private.drain_v1() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 IF NEW.enabled THEN
  PERFORM pg_stat_clear_snapshot();
  IF OLD.enabled OR EXISTS(SELECT FROM pg_stat_activity WHERE usename IN ('collections_runtime_dev','collections_runtime_prod'))
  THEN RAISE EXCEPTION 'Drain Collections before approval'; END IF;
 END IF;
 RETURN NEW;
END;
$body$;
REVOKE ALL ON FUNCTION collections_private.drain_v1() FROM PUBLIC;

CREATE TRIGGER drain_group BEFORE UPDATE ON collections_private.enrollment FOR EACH ROW EXECUTE FUNCTION collections_private.drain_v1();
CREATE TRIGGER drain_operation BEFORE UPDATE ON collections_private.operation FOR EACH ROW EXECUTE FUNCTION collections_private.drain_v1();

INSERT INTO collections_private.operation(operation) VALUES ('card.trade.save.v1'),('card.sets.save.v1'),('card.link.save.v1');
-- The result may identify a batch, opinion or event. Validate against the typed receipt.
CREATE TABLE collections_private.result_audit(
 operation text NOT NULL REFERENCES collections_private.operation CHECK(operation IN ('card.trade.save.v1','card.sets.save.v1','card.link.save.v1')),
 request_id uuid NOT NULL, result_id uuid NOT NULL, fingerprint text NOT NULL CHECK(fingerprint ~ '^[a-f0-9]{64}$'),
 approval uuid NOT NULL, actor uuid NOT NULL DEFAULT '3139edc3-2957-4804-aabc-814070eab5d2' CHECK(actor='3139edc3-2957-4804-aabc-814070eab5d2'),
 caller name NOT NULL DEFAULT session_user, recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(operation,request_id)
);
REVOKE ALL ON collections_private.result_audit FROM PUBLIC;
CREATE FUNCTION collections_private.result_guard_v1(op text,writing boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $body$
DECLARE token uuid;
BEGIN
 IF current_database()<>'tullyelly_db' OR session_user IS DISTINCT FROM (CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'collections_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'collections_runtime_prod' END)::name
 OR current_setting('transaction_isolation')<>'read committed' OR op IS NULL
 OR (current_user,op) NOT IN (('collections_trade_owner','card.trade.save.v1'),('collections_sets_owner','card.sets.save.v1'),('collections_link_owner','card.link.save.v1'))
 THEN RAISE EXCEPTION 'WRONG_TARGET' USING ERRCODE='42501'; END IF;
 IF writing THEN
  PERFORM 1 FROM collections_private.enrollment WHERE singleton FOR SHARE;
  PERFORM 1 FROM collections_private.operation WHERE operation=op FOR SHARE;
 END IF;
 SELECT o.approval INTO token FROM collections_private.enrollment g
 JOIN pg_roles r ON r.rolname=g.login CROSS JOIN collections_private.operation o
 WHERE g.singleton AND g.branch_id=current_setting('neon.branch_id') AND g.login=session_user
 AND g.actor='3139edc3-2957-4804-aabc-814070eab5d2' AND g.enabled
 AND g.issued_at<=clock_timestamp() AND g.expires_at>clock_timestamp()
 AND r.rolcanlogin AND r.rolvaliduntil=g.expires_at AND NOT (r.rolsuper OR r.rolinherit OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls)
 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid)
 -- The definer cannot see the login's backend_start. The activation
 -- trigger drains old connections. Require a fresh transaction and a
 -- live backend bound to this exact login, using visible identity fields.
 AND EXISTS (SELECT FROM pg_stat_activity s WHERE s.pid=pg_backend_pid() AND s.usesysid=r.oid)
 AND o.operation=op AND o.enabled AND o.approved_at BETWEEN g.issued_at AND transaction_timestamp();
 IF token IS NULL THEN RAISE EXCEPTION 'OPERATION_DISABLED' USING ERRCODE='42501'; END IF;
 RETURN token;
END;
$body$;
REVOKE ALL ON FUNCTION collections_private.result_guard_v1(text,boolean) FROM PUBLIC;

CREATE ROLE collections_trade_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT collections_trade_owner TO tullyelly_admin WITH INHERIT TRUE, SET TRUE GRANTED BY tullyelly_admin;
GRANT USAGE,CREATE ON SCHEMA collections_api TO collections_trade_owner;
CREATE FUNCTION collections_api.trade_ready_v1() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN RETURN collections_private.result_guard_v1('card.trade.save.v1',false); END;
$body$;
ALTER FUNCTION collections_api.trade_ready_v1() OWNER TO collections_trade_owner;
REVOKE ALL ON FUNCTION collections_api.trade_ready_v1() FROM PUBLIC;
CREATE FUNCTION collections_api.trade_commit_v1(p_id uuid,p_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM collections_private.result_guard_v1('card.trade.save.v1',true);
 IF NOT EXISTS(SELECT FROM collections_private.result_audit a JOIN dojo.xp_trade_receipt r USING(request_id)
 WHERE a.operation='card.trade.save.v1' AND a.request_id=p_id AND a.caller=session_user AND r.caller=session_user
 AND a.fingerprint=p_hash AND r.response->>'fingerprint'=p_hash AND r.response->>'id'=a.result_id::text
 AND r.response->>'requestId'=p_id::text)
 THEN RAISE EXCEPTION 'COMMIT_DENIED' USING ERRCODE='42501'; END IF;
 PERFORM collections_private.result_guard_v1('card.trade.save.v1',true);
 RETURN true;
END;
$body$;
ALTER FUNCTION collections_api.trade_commit_v1(uuid,text) OWNER TO collections_trade_owner;
REVOKE ALL ON FUNCTION collections_api.trade_commit_v1(uuid,text) FROM PUBLIC;
CREATE FUNCTION collections_api.trade_read_v1(p_id uuid,p_input jsonb) RETURNS TABLE(receipt jsonb,verified boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM collections_private.result_guard_v1('card.trade.save.v1',false);
 IF EXISTS(SELECT FROM dojo.xp_trade_receipt r WHERE r.request_id=p_id AND
 (r.caller<>session_user OR r.digest IS DISTINCT FROM sha256(convert_to(p_input::text,'UTF8'))))
 THEN RAISE EXCEPTION 'REQUEST_CONFLICT'; END IF;
 RETURN QUERY SELECT facts.receipt,coalesce(facts.verified,false) AND EXISTS(
 SELECT FROM collections_private.result_audit a WHERE a.operation='card.trade.save.v1' AND a.request_id=p_id AND a.caller=session_user
 AND a.fingerprint=facts.receipt->>'fingerprint' AND a.result_id::text=facts.receipt->>'id'
 AND facts.receipt->>'requestId'=p_id::text)
 FROM (
SELECT r.response AS receipt, r.digest=sha256(convert_to(($2::jsonb)::text,'UTF8')) AND EXISTS(
 SELECT FROM dojo.xp_event e LEFT JOIN dojo.xp_milestone m ON m.event=e.id LEFT JOIN dojo.xp_processing a ON a.event=e.id WHERE e.id=(r.response->>'id')::uuid AND e.subject=($2::jsonb->>'subject')::uuid AND e.occurred_on=(r.response->>'on')::date AND coalesce(m.side,a.action)=$2::jsonb->>'action'
) AS verified FROM (SELECT $1::uuid AS request_id) q LEFT JOIN dojo.xp_trade_receipt r USING(request_id)
 ) facts;
END;
$body$;
ALTER FUNCTION collections_api.trade_read_v1(uuid,jsonb) OWNER TO collections_trade_owner;
REVOKE ALL ON FUNCTION collections_api.trade_read_v1(uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION collections_api.trade_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
DECLARE result jsonb; token uuid; replay boolean;
BEGIN
 token:=collections_private.result_guard_v1('card.trade.save.v1',true);
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR octet_length(p::text)>16384
 OR p_hash IS NULL OR p_hash !~ '^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_trade_save_v1:'||p_id,0));
 replay:=EXISTS(SELECT FROM dojo.xp_trade_receipt WHERE request_id=p_id);
 IF replay THEN PERFORM collections_api.trade_commit_v1(p_id,p_hash); END IF;
 result:=dojo.xp_trade_save_v1(p_id,p,p_hash);
 IF NOT replay THEN
  INSERT INTO collections_private.result_audit(operation,request_id,result_id,fingerprint,approval)
  VALUES('card.trade.save.v1',p_id,(result->>'id')::uuid,p_hash,token);
 END IF;
 IF NOT EXISTS(SELECT FROM collections_api.trade_read_v1(p_id,p) x WHERE x.verified AND x.receipt=result)
 THEN RAISE EXCEPTION 'FACT_MISMATCH'; END IF;
 PERFORM collections_api.trade_commit_v1(p_id,p_hash);
 RETURN result;
END;
$body$;
ALTER FUNCTION collections_api.trade_save_v1(uuid,jsonb,text) OWNER TO collections_trade_owner;
REVOKE ALL ON FUNCTION collections_api.trade_save_v1(uuid,jsonb,text) FROM PUBLIC;
REVOKE ALL ON SCHEMA collections_api FROM collections_trade_owner;
REVOKE collections_trade_owner FROM tullyelly_admin GRANTED BY tullyelly_admin;

CREATE ROLE collections_sets_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT collections_sets_owner TO tullyelly_admin WITH INHERIT TRUE, SET TRUE GRANTED BY tullyelly_admin;
GRANT USAGE,CREATE ON SCHEMA collections_api TO collections_sets_owner;
CREATE FUNCTION collections_api.sets_ready_v1() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN RETURN collections_private.result_guard_v1('card.sets.save.v1',false); END;
$body$;
ALTER FUNCTION collections_api.sets_ready_v1() OWNER TO collections_sets_owner;
REVOKE ALL ON FUNCTION collections_api.sets_ready_v1() FROM PUBLIC;
CREATE FUNCTION collections_api.sets_commit_v1(p_id uuid,p_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM collections_private.result_guard_v1('card.sets.save.v1',true);
 IF NOT EXISTS(SELECT FROM collections_private.result_audit a JOIN dojo.xp_sets_receipt r USING(request_id)
 WHERE a.operation='card.sets.save.v1' AND a.request_id=p_id AND a.caller=session_user AND r.caller=session_user
 AND a.fingerprint=p_hash AND r.response->>'fingerprint'=p_hash AND r.response->>'id'=a.result_id::text
 AND r.response->>'requestId'=p_id::text)
 THEN RAISE EXCEPTION 'COMMIT_DENIED' USING ERRCODE='42501'; END IF;
 PERFORM collections_private.result_guard_v1('card.sets.save.v1',true);
 RETURN true;
END;
$body$;
ALTER FUNCTION collections_api.sets_commit_v1(uuid,text) OWNER TO collections_sets_owner;
REVOKE ALL ON FUNCTION collections_api.sets_commit_v1(uuid,text) FROM PUBLIC;
CREATE FUNCTION collections_api.sets_read_v1(p_id uuid,p_input jsonb) RETURNS TABLE(receipt jsonb,verified boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM collections_private.result_guard_v1('card.sets.save.v1',false);
 IF EXISTS(SELECT FROM dojo.xp_sets_receipt r WHERE r.request_id=p_id AND
 (r.caller<>session_user OR r.digest IS DISTINCT FROM sha256(convert_to(p_input::text,'UTF8'))))
 THEN RAISE EXCEPTION 'REQUEST_CONFLICT'; END IF;
 RETURN QUERY SELECT facts.receipt,coalesce(facts.verified,false) AND EXISTS(
 SELECT FROM collections_private.result_audit a WHERE a.operation='card.sets.save.v1' AND a.request_id=p_id AND a.caller=session_user
 AND a.fingerprint=facts.receipt->>'fingerprint' AND a.result_id::text=facts.receipt->>'id'
 AND facts.receipt->>'requestId'=p_id::text)
 FROM (
SELECT r.response AS receipt, r.digest=sha256(convert_to(($2::jsonb)::text,'UTF8')) AND EXISTS(
 SELECT FROM dojo.xp_set_change c JOIN dojo.set_collector_snapshot s ON s.id=c.snapshot WHERE c.event=(r.response->>'id')::uuid AND s.snapshot_date=(r.response->>'on')::date AND c.previous_count IS NOT DISTINCT FROM ($2::jsonb->>'expected')::integer AND c.owned=CASE WHEN $2::jsonb->>'mode'='add' THEN c.previous_count ELSE 0 END+($2::jsonb->>'value')::integer
) AS verified FROM (SELECT $1::uuid AS request_id) q LEFT JOIN dojo.xp_sets_receipt r USING(request_id)
 ) facts;
END;
$body$;
ALTER FUNCTION collections_api.sets_read_v1(uuid,jsonb) OWNER TO collections_sets_owner;
REVOKE ALL ON FUNCTION collections_api.sets_read_v1(uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION collections_api.sets_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
DECLARE result jsonb; token uuid; replay boolean;
BEGIN
 token:=collections_private.result_guard_v1('card.sets.save.v1',true);
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR octet_length(p::text)>16384
 OR p_hash IS NULL OR p_hash !~ '^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_sets_save_v1:'||p_id,0));
 replay:=EXISTS(SELECT FROM dojo.xp_sets_receipt WHERE request_id=p_id);
 IF replay THEN PERFORM collections_api.sets_commit_v1(p_id,p_hash); END IF;
 result:=dojo.xp_sets_save_v1(p_id,p,p_hash);
 IF NOT replay THEN
  INSERT INTO collections_private.result_audit(operation,request_id,result_id,fingerprint,approval)
  VALUES('card.sets.save.v1',p_id,(result->>'id')::uuid,p_hash,token);
 END IF;
 IF NOT EXISTS(SELECT FROM collections_api.sets_read_v1(p_id,p) x WHERE x.verified AND x.receipt=result)
 THEN RAISE EXCEPTION 'FACT_MISMATCH'; END IF;
 PERFORM collections_api.sets_commit_v1(p_id,p_hash);
 RETURN result;
END;
$body$;
ALTER FUNCTION collections_api.sets_save_v1(uuid,jsonb,text) OWNER TO collections_sets_owner;
REVOKE ALL ON FUNCTION collections_api.sets_save_v1(uuid,jsonb,text) FROM PUBLIC;
REVOKE ALL ON SCHEMA collections_api FROM collections_sets_owner;
REVOKE collections_sets_owner FROM tullyelly_admin GRANTED BY tullyelly_admin;

CREATE ROLE collections_link_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT collections_link_owner TO tullyelly_admin WITH INHERIT TRUE, SET TRUE GRANTED BY tullyelly_admin;
GRANT USAGE,CREATE ON SCHEMA collections_api TO collections_link_owner;
CREATE FUNCTION collections_api.link_ready_v1() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN RETURN collections_private.result_guard_v1('card.link.save.v1',false); END;
$body$;
ALTER FUNCTION collections_api.link_ready_v1() OWNER TO collections_link_owner;
REVOKE ALL ON FUNCTION collections_api.link_ready_v1() FROM PUBLIC;
CREATE FUNCTION collections_api.link_commit_v1(p_id uuid,p_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM collections_private.result_guard_v1('card.link.save.v1',true);
 IF NOT EXISTS(SELECT FROM collections_private.result_audit a JOIN dojo.xp_link_receipt r USING(request_id)
 WHERE a.operation='card.link.save.v1' AND a.request_id=p_id AND a.caller=session_user AND r.caller=session_user
 AND a.fingerprint=p_hash AND r.response->>'fingerprint'=p_hash AND r.response->>'id'=a.result_id::text
 AND r.response->>'requestId'=p_id::text)
 THEN RAISE EXCEPTION 'COMMIT_DENIED' USING ERRCODE='42501'; END IF;
 PERFORM collections_private.result_guard_v1('card.link.save.v1',true);
 RETURN true;
END;
$body$;
ALTER FUNCTION collections_api.link_commit_v1(uuid,text) OWNER TO collections_link_owner;
REVOKE ALL ON FUNCTION collections_api.link_commit_v1(uuid,text) FROM PUBLIC;
CREATE FUNCTION collections_api.link_read_v1(p_id uuid,p_input jsonb) RETURNS TABLE(receipt jsonb,verified boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
BEGIN
 PERFORM collections_private.result_guard_v1('card.link.save.v1',false);
 IF EXISTS(SELECT FROM dojo.xp_link_receipt r WHERE r.request_id=p_id AND
 (r.caller<>session_user OR r.digest IS DISTINCT FROM sha256(convert_to(p_input::text,'UTF8'))))
 THEN RAISE EXCEPTION 'REQUEST_CONFLICT'; END IF;
 RETURN QUERY SELECT facts.receipt,coalesce(facts.verified,false) AND EXISTS(
 SELECT FROM collections_private.result_audit a WHERE a.operation='card.link.save.v1' AND a.request_id=p_id AND a.caller=session_user
 AND a.fingerprint=facts.receipt->>'fingerprint' AND a.result_id::text=facts.receipt->>'id'
 AND facts.receipt->>'requestId'=p_id::text)
 FROM (
SELECT r.response AS receipt, r.digest=sha256(convert_to(($2::jsonb)::text,'UTF8')) AND EXISTS(
 SELECT FROM dojo.xp_batch b WHERE b.id=(r.response->>'id')::uuid AND b.lot=(r.response->>'lot')::bigint AND b.assigned IS NOT DISTINCT FROM ($2::jsonb->>'quantity')::integer AND EXISTS(SELECT FROM dojo.xp_set_allocation a WHERE a.batch=b.id AND a.snapshot=($2::jsonb->>'snapshot')::bigint AND $2::jsonb->>'family'='set' UNION ALL SELECT FROM dojo.xp_homie_allocation a WHERE a.batch=b.id AND a.snapshot=($2::jsonb->>'snapshot')::bigint AND $2::jsonb->>'family'='homie' UNION ALL SELECT FROM dojo.xp_clan_allocation a WHERE a.batch=b.id AND a.snapshot=($2::jsonb->>'snapshot')::bigint AND $2::jsonb->>'family'='clan' UNION ALL SELECT FROM dojo.xp_category_allocation a WHERE a.batch=b.id AND a.snapshot=($2::jsonb->>'snapshot')::bigint AND $2::jsonb->>'family'='category')
) AS verified FROM (SELECT $1::uuid AS request_id) q LEFT JOIN dojo.xp_link_receipt r USING(request_id)
 ) facts;
END;
$body$;
ALTER FUNCTION collections_api.link_read_v1(uuid,jsonb) OWNER TO collections_link_owner;
REVOKE ALL ON FUNCTION collections_api.link_read_v1(uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION collections_api.link_save_v1(p_id uuid,p jsonb,p_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $body$
DECLARE result jsonb; token uuid; replay boolean;
BEGIN
 token:=collections_private.result_guard_v1('card.link.save.v1',true);
 IF p_id IS NULL OR jsonb_typeof(p) IS DISTINCT FROM 'object' OR octet_length(p::text)>16384
 OR p_hash IS NULL OR p_hash !~ '^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('xp_link_save_v1:'||p_id,0));
 replay:=EXISTS(SELECT FROM dojo.xp_link_receipt WHERE request_id=p_id);
 IF replay THEN PERFORM collections_api.link_commit_v1(p_id,p_hash); END IF;
 result:=dojo.xp_link_save_v1(p_id,p,p_hash);
 IF NOT replay THEN
  INSERT INTO collections_private.result_audit(operation,request_id,result_id,fingerprint,approval)
  VALUES('card.link.save.v1',p_id,(result->>'id')::uuid,p_hash,token);
 END IF;
 IF NOT EXISTS(SELECT FROM collections_api.link_read_v1(p_id,p) x WHERE x.verified AND x.receipt=result)
 THEN RAISE EXCEPTION 'FACT_MISMATCH'; END IF;
 PERFORM collections_api.link_commit_v1(p_id,p_hash);
 RETURN result;
END;
$body$;
ALTER FUNCTION collections_api.link_save_v1(uuid,jsonb,text) OWNER TO collections_link_owner;
REVOKE ALL ON FUNCTION collections_api.link_save_v1(uuid,jsonb,text) FROM PUBLIC;
REVOKE ALL ON SCHEMA collections_api FROM collections_link_owner;
REVOKE collections_link_owner FROM tullyelly_admin GRANTED BY tullyelly_admin;
LOCK TABLE collections_private.enrollment,collections_private.operation IN SHARE ROW EXCLUSIVE MODE;
DO $effects$ BEGIN

 IF (SELECT count(*) FROM experiences_private.operation)<>6
 OR EXISTS(SELECT FROM experiences_private.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL
 OR operation NOT IN ('experience.meal.save.v1','experience.antique.save.v1','experience.play.save.v1','experience.listen.save.v1','card.lcs.save.v1','experience.postal.save.v1'))
 OR EXISTS(SELECT FROM experiences_private.result_audit)
 THEN RAISE EXCEPTION 'Unexpected experiences operation or audit state'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_meal_receipt) THEN RAISE EXCEPTION 'Unexpected meal receipts'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_antique_receipt) THEN RAISE EXCEPTION 'Unexpected antique receipts'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_play_receipt) THEN RAISE EXCEPTION 'Unexpected play receipts'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_listen_receipt) THEN RAISE EXCEPTION 'Unexpected listen receipts'; END IF;

 IF (SELECT count(*) FROM collections_private.enrollment)<>1
 OR NOT EXISTS(SELECT FROM collections_private.enrollment e JOIN pg_roles r ON r.rolname=e.login
 WHERE singleton AND NOT enabled AND issued_at IS NULL AND expires_at IS NULL
 AND branch_id=current_setting('neon.branch_id') AND login=CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'collections_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'collections_runtime_prod' END AND actor='3139edc3-2957-4804-aabc-814070eab5d2'
 AND NOT (r.rolcanlogin OR r.rolinherit OR r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls)
 AND r.rolconnlimit=2 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid))
 OR (SELECT count(*) FROM pg_trigger WHERE tgrelid IN ('collections_private.enrollment'::regclass,'collections_private.operation'::regclass)
 AND tgfoid='collections_private.drain_v1()'::regprocedure AND tgenabled='O' AND tgtype=19)<>2
 THEN RAISE EXCEPTION 'Collections enrollment or drain mismatch'; END IF;

 IF (SELECT count(*) FROM collections_private.operation)<>3
 OR EXISTS(SELECT FROM collections_private.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL
 OR operation NOT IN ('card.trade.save.v1','card.sets.save.v1','card.link.save.v1'))
 OR EXISTS(SELECT FROM collections_private.result_audit)
 THEN RAISE EXCEPTION 'Unexpected collections operation or audit state'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_trade_receipt) THEN RAISE EXCEPTION 'Unexpected trade receipts'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_sets_receipt) THEN RAISE EXCEPTION 'Unexpected sets receipts'; END IF;
 IF EXISTS(SELECT FROM dojo.xp_link_receipt) THEN RAISE EXCEPTION 'Unexpected link receipts'; END IF;

 IF (SELECT count(*) FROM pg_roles WHERE rolname IN ('experiences_meal_owner','experiences_antique_owner','experiences_play_owner','experiences_listen_owner','collections_trade_owner','collections_sets_owner','collections_link_owner'))<>7
 OR EXISTS(SELECT FROM pg_roles r WHERE r.rolname IN ('experiences_meal_owner','experiences_antique_owner','experiences_play_owner','experiences_listen_owner','collections_trade_owner','collections_sets_owner','collections_link_owner') AND
 (r.rolcanlogin OR r.rolinherit OR r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls
 OR EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid OR (roleid=r.oid AND member<>'tullyelly_admin'::regrole))
 OR EXISTS(SELECT FROM pg_namespace n WHERE n.nspname IN ('experiences_api','collections_api','collections_private','experiences_private')
 AND has_schema_privilege(r.oid,n.oid,'CREATE'))))
 THEN RAISE EXCEPTION 'Unexpected owner privileges'; END IF;
 IF EXISTS(WITH expected(sig,owner_name,hash,crlf,ret,definer) AS (VALUES
('experiences_private.result_guard_v1(text,boolean)','tullyelly_admin','9e71ab3a77510f66b22bed40487e0dca63cfc9c6456687b288e1d0435902986e','6f85b5e9717eb82c0f57055c8c2b5f9de42b3441b88ce32e1c3f6453e38f8308','uuid',false),
('experiences_api.meal_ready_v1()','experiences_meal_owner','e9c4d15dcf7786a1394d08bb642c6fdd24870038416d6d2c1bf10d32db5e1dec','d1d9eaff190b845c38e25cb4175eccc4e28d08d3ede919680d57c1de2b0cbd3f','uuid',true),
('experiences_api.meal_commit_v1(uuid,text)','experiences_meal_owner','7b2656631a9352e1d50758b4af952b7e7f30e2f8b857709bd7cac322135a1206','08fbecf76c2cc74854b55c91bc4617c5511b5275dd32efe2f133693f0b6b7d29','boolean',true),
('experiences_api.meal_read_v1(uuid,jsonb)','experiences_meal_owner','012e40961fca0191dc672b7d56528e9d46d561b264ad2ddd0596f649a8b24067','d2b5856fe8c31027d5e74ab6cc181c7222c2cafa928d00af6d680655bf403d9f','record',true),
('experiences_api.meal_save_v1(uuid,jsonb,text)','experiences_meal_owner','6a8821eccf1479c9af4abd1ab5e9c1564b41c9e17594d7aa2590c824a168a4b4','9bb66d0a0451e34c1793100bcba29cfb11d60b93ab0b4260dc43e1d5fd401758','jsonb',true),
('experiences_api.antique_ready_v1()','experiences_antique_owner','a3850fea3974e0767e5cd84d27208f824fc005f6f25b68b30d475f9f9f5523fc','405acdc4e027055c016cb86d66013867e5779ed5f78ec23b2ee650ec725fa9d3','uuid',true),
('experiences_api.antique_commit_v1(uuid,text)','experiences_antique_owner','054069470e3f0587219b147809aa19696b2938de4c1ba19ffbdcef58c52c9410','243dec921dc80e426369463c2380200dc3a38d9d3f7e413c0decc87b095502e5','boolean',true),
('experiences_api.antique_read_v1(uuid,jsonb)','experiences_antique_owner','0f150e001cf574acfdb2eda13764e3cc187c2b9d57e968c2a549ffbbdd1e8f8d','f3567fa81cc9e2d3f1d003326d3318e49903ba75a66d94fe49df73f122393b50','record',true),
('experiences_api.antique_save_v1(uuid,jsonb,text)','experiences_antique_owner','041c4b69d59baa7d64c2e0d33750c5a24d5b0a7250e5ac69de8d48240bb6ca37','fb4cea7b4547fe55c3b84de04c73dbdae4390db41fe910a342d8e2e2b300a30a','jsonb',true),
('experiences_api.play_ready_v1()','experiences_play_owner','43613669b592604042293ed0e4a8bcd039ec4f47fe33e26a2a1b9590d8498623','8ca27ec81373ecffc31de3049bdcaf89d44d5b94761cc8da75bdc639221babc2','uuid',true),
('experiences_api.play_commit_v1(uuid,text)','experiences_play_owner','b621e27bb9e61cbad60b862846f7c4bc2008acfad8bef63803620ddf4b3215ac','c7ad17d5710b298332a15d9d97d592ac2c150029c1e3962faca21d2ef45f8919','boolean',true),
('experiences_api.play_read_v1(uuid,jsonb)','experiences_play_owner','05ae3b12261c84d90c0c2364721a9fcddbb10922cdc2c7dcb4d660e4f79ac651','51c78102efbb971f2997e78b4f8c121ff96a7de098f2d65fa8e5276a193c43f6','record',true),
('experiences_api.play_save_v1(uuid,jsonb,text)','experiences_play_owner','df1df31e191c7faa7a8ce9e8f182c74aec622af96797ba13f80d594447b32c1c','af51670082d926adaf1cebd11ebef56f71beccbcd1417d53f89924e6e2a7749b','jsonb',true),
('experiences_api.listen_ready_v1()','experiences_listen_owner','e228ef73b46ed0f128f6846bb7b57cf6b4447c940a74c59e2d1d2c6a3e2dec31','78490b935aaf132857d079f3ea30da00567ca0f1b7591d88b3d32f1d6575e6c1','uuid',true),
('experiences_api.listen_commit_v1(uuid,text)','experiences_listen_owner','35150cf9928fe0f2041450d2de5bdbe7465219f40fd3d2cd83d85cc947883939','402cdd7290ed05965b1709626ad1a328a1675599c985e467cb4c1f4173c68bea','boolean',true),
('experiences_api.listen_read_v1(uuid,jsonb)','experiences_listen_owner','3a3aeac3d1a6ef88b4530330f2d1cb605e3eb2d47013d928282c8b76c7ea56f8','aff84b5c16ceea612ad3b0521ee7553a71c1411c39e076966bbd8df7adf8da94','record',true),
('experiences_api.listen_save_v1(uuid,jsonb,text)','experiences_listen_owner','aa6cae2f123d21a5990494ae7e1a630f8b4b153c9dbf0467c7d204fc6a1707df','59310ef65e11ee5b9a5a32bfd6aef5a3b470ace47f4de6fbef41f0680b1cc121','jsonb',true),
('collections_private.drain_v1()','tullyelly_admin','4da763978b918596b8dfa4fa3504733971a587fb61c92b60b90b9935b50c41a1','af29ce2c39bda6fc15b074874d2e1aba8a618e553335656842b9f686cc0c8472','trigger',false),
('collections_private.result_guard_v1(text,boolean)','tullyelly_admin','d375f25ffd9609f945c17fba8fd41bc84399a3baf25c8b942d36a450223edc69','dca897ff68d73fb906d8e8766e7ee8f0b6597b26e0372c2ecc8da0b33661a148','uuid',false),
('collections_api.trade_ready_v1()','collections_trade_owner','2e0deb7d43bca29115389fcd63036edd26bbd288001abfc5a9bd1269bbb834a9','2dd5a8e70a2bed251eb3bc40526b09c5d0eaa1e886109ecf3e1972a090db6a9e','uuid',true),
('collections_api.trade_commit_v1(uuid,text)','collections_trade_owner','0f3e664bca7637f1e0b960d9bde8495ad7089bb5f116458c45754493c8411ed9','0e4793770af426f920ed515601439b67758a3b3051dd76bad4a8f81259c03b31','boolean',true),
('collections_api.trade_read_v1(uuid,jsonb)','collections_trade_owner','923c860606e6e31b6f163c39e03f4541181bf9df995f10683483486010c6b84c','53f311aceb5f031067cd3c12dcabfd2f2226f7506fc450312a583a8020ec8095','record',true),
('collections_api.trade_save_v1(uuid,jsonb,text)','collections_trade_owner','43dd36a4dc1a13f31417a620dcaa8758427ac36ed6b28d088183e57380f1b2bd','a295a586962783982f749ecdba4eacbb603b63cbf22a50b2abd2641ba075b7a1','jsonb',true),
('collections_api.sets_ready_v1()','collections_sets_owner','5650e41ef13cd12ed628786930df3c2a2feeb8e79558ea0aac974d273eb5ab92','079fa7c2158143587c0dafb75bf43600e8b7a869eb29afd4c5a74d9d4659977f','uuid',true),
('collections_api.sets_commit_v1(uuid,text)','collections_sets_owner','0e3efd16cfba0c77e7766e894dd6b6031a1b0d003fd0485f6025bfd9e14ad002','ee2ed0a21a015567c99cbce4889922b374ba82ea4ec5f94aa05ff7b9b76f8268','boolean',true),
('collections_api.sets_read_v1(uuid,jsonb)','collections_sets_owner','dba7b7a7d29c14321281196fdb29ff13c269126419e9cae4acc3cc7d60537210','a84ee8bb99b94e36fdef35209591ee3f09210807572817016d0c7a8362a14746','record',true),
('collections_api.sets_save_v1(uuid,jsonb,text)','collections_sets_owner','fcb7e33dfdf97b25a4eb4868e944b779cd173deb03f631b68a602f983fdb524d','71d587a686b7d7a1a814361d7d76d1e95a1b301db921d5d9885e7df061fada9f','jsonb',true),
('collections_api.link_ready_v1()','collections_link_owner','81fc8a6bbd52aa1a5d2d8b6ef52fda0500efb8a3dff570d99f1236ea823d5334','2f720da48922f61623a0df08f71f51c469e3cbe346d066d0eccaf4c7c140d668','uuid',true),
('collections_api.link_commit_v1(uuid,text)','collections_link_owner','eed152c4f99378cb0f6a1946b4d29089bb4fd5dcb654ccf40f7c8f8fc61d03e7','76363cd6a22f6faeacaef089a0646745b9fc37ac156e0614cf1d0a470b8876de','boolean',true),
('collections_api.link_read_v1(uuid,jsonb)','collections_link_owner','0cde6f602c91ecaedb85299daaf516f1443c760ebb5c7a2d6dc1d12b97bc8e9f','11925538d6b789700c759c89c48d32246931625582707e9e313e09e3c3ec2e48','record',true),
('collections_api.link_save_v1(uuid,jsonb,text)','collections_link_owner','8d4ed8337b401994f5e18533fd4fcde939e7a29c6a8a6a36f0302996985e8595','7ad3a696bbb672d1c3b6deea2149f25c59e6eb45ac4d9f19e88ea0af27280219','jsonb',true))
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
 FOREACH principal_name IN ARRAY ARRAY['experiences_meal_owner','experiences_antique_owner','experiences_play_owner','experiences_listen_owner','collections_trade_owner','collections_sets_owner','collections_link_owner',CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'collections_runtime_dev' ELSE 'collections_runtime_prod' END] LOOP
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
  IF (
WITH subject AS (SELECT principal_name::name AS login),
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
FROM functions,databases,schemas,relations) IS DISTINCT FROM '793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319'
  OR (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege(principal_name,p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname=principal_name)),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) IS DISTINCT FROM '6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30'
  THEN RAISE EXCEPTION 'Unexpected native or application dependencies for %',principal_name; END IF;
 END LOOP;
END $isolated$;
COMMIT;
