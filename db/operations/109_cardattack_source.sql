-- Offline source only. James executes the generated canonical and ledger files.
CREATE FUNCTION cardattack_private.valid_claim_v1(p_claim jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $claim$
DECLARE v_key text; v_date date;
BEGIN
 IF jsonb_typeof(p_claim) IS DISTINCT FROM 'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_claim) AS keys(key) WHERE keys.key NOT IN ('homieId','name','slug','clanId','clanName','clanSlug','sourceTagId','targetTagId','basis','scope','reviewedOn','evidenceUrl','participation','evidenceLocation','continuity','characterIdentity')) THEN RETURN false; END IF;
 FOREACH v_key IN ARRAY ARRAY['homieId','clanId','sourceTagId','targetTagId'] LOOP
  IF jsonb_typeof(p_claim->v_key) IS DISTINCT FROM 'number' OR (p_claim->>v_key)::numeric NOT BETWEEN 1 AND 9007199254740991 OR (p_claim->>v_key)::numeric<>trunc((p_claim->>v_key)::numeric) THEN RETURN false; END IF;
 END LOOP;
 FOREACH v_key IN ARRAY ARRAY['name','slug','clanName','clanSlug','reviewedOn','evidenceUrl','participation','basis','scope'] LOOP
  IF jsonb_typeof(p_claim->v_key) IS DISTINCT FROM 'string' OR length(btrim(p_claim->>v_key)) NOT BETWEEN 1 AND 2000 OR (p_claim->>v_key)~'[[:cntrl:]]' THEN RETURN false; END IF;
 END LOOP;
 IF length(p_claim->>'slug')>150 OR length(p_claim->>'clanSlug')>150 OR (p_claim->>'reviewedOn') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR (p_claim->>'evidenceUrl') !~ '^https://[^/@[:space:]]+(/[^[:space:]]*)?$' THEN RETURN false; END IF;
 v_date:=(p_claim->>'reviewedOn')::date;
 IF to_char(v_date,'YYYY-MM-DD')<>p_claim->>'reviewedOn' OR v_date>current_date OR v_date<current_date-90 THEN RETURN false; END IF;
 IF p_claim ? 'evidenceLocation' AND (jsonb_typeof(p_claim->'evidenceLocation') IS DISTINCT FROM 'string' OR length(btrim(p_claim->>'evidenceLocation')) NOT BETWEEN 1 AND 2000 OR (p_claim->>'evidenceLocation')~'[[:cntrl:]]') THEN RETURN false; END IF;
 IF p_claim->>'basis'='played_for' THEN
  RETURN p_claim->>'scope' IN ('college','professional') AND NOT(p_claim ? 'continuity' OR p_claim ? 'characterIdentity');
 ELSIF p_claim->>'basis'='fictional_team_member' AND p_claim->>'scope'='comics' THEN
  FOREACH v_key IN ARRAY ARRAY['continuity','characterIdentity'] LOOP
   IF jsonb_typeof(p_claim->v_key) IS DISTINCT FROM 'string' OR length(btrim(p_claim->>v_key)) NOT BETWEEN 1 AND 2000 OR (p_claim->>v_key)~'[[:cntrl:]]' THEN RETURN false; END IF;
  END LOOP;
  RETURN true;
 END IF;
 RETURN false;
EXCEPTION WHEN data_exception THEN RETURN false;
END $claim$;

CREATE FUNCTION cardattack_private.authorize_v1(p_write boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $authorize$
DECLARE v_client cardattack_private.client; v_control cardattack_private.control; v_actor uuid; v_expected name;
BEGIN
 v_expected:=CASE current_setting('neon.branch_id',true) WHEN 'br-crimson-fog-ae22ws22' THEN 'cardattack_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'cardattack_runtime_prod' END;
 IF p_write THEN
  SELECT * INTO v_control FROM cardattack_private.control WHERE singleton FOR SHARE;
  SELECT * INTO v_client FROM cardattack_private.client WHERE login=session_user FOR SHARE;
 ELSE
  SELECT * INTO v_control FROM cardattack_private.control WHERE singleton;
  SELECT * INTO v_client FROM cardattack_private.client WHERE login=session_user;
 END IF;
 IF v_expected IS NULL OR session_user IS DISTINCT FROM v_expected OR current_database()<>'tullyelly_db' OR v_control.branch_id IS DISTINCT FROM current_setting('neon.branch_id',true) OR v_control.project_id IS DISTINCT FROM 'rough-bush-94516855' THEN RAISE EXCEPTION 'WRONG_TARGET'; END IF;
 IF v_client.login IS NULL OR v_client.enabled IS DISTINCT FROM true OR v_client.can_read IS DISTINCT FROM true OR v_control.read_enabled IS DISTINCT FROM true OR v_client.expires_at IS NULL OR v_client.expires_at<=clock_timestamp() OR (p_write AND (v_control.write_enabled IS DISTINCT FROM true OR v_client.can_write IS DISTINCT FROM true)) THEN RAISE EXCEPTION 'NOT_AUTHORIZED'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname=session_user AND rolcanlogin AND rolvaliduntil>clock_timestamp()) THEN RAISE EXCEPTION 'LOGIN_REVOKED'; END IF;
 SELECT id INTO v_actor FROM auth.users WHERE id=v_client.actor_id AND lower(email)='giannis@tullyelly.com';
 IF v_actor IS NULL THEN RAISE EXCEPTION 'OWNER_REVOKED'; END IF;
 IF cardinality(cardattack_private.issues_v1(session_user))<>0 THEN RAISE EXCEPTION 'PRIVILEGE_DRIFT'; END IF;
 RETURN v_actor;
END $authorize$;

CREATE FUNCTION cardattack_api.health_v1() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $health$
DECLARE v_control cardattack_private.control; v_client cardattack_private.client;
BEGIN
 SELECT * INTO v_control FROM cardattack_private.control WHERE singleton;
 SELECT * INTO v_client FROM cardattack_private.client WHERE login=session_user;
 RETURN jsonb_build_object('version',1,'database',current_database(),'branch',current_setting('neon.branch_id',true),'project',v_control.project_id,'login',session_user,'actor',v_client.actor_id,'clientEnabled',coalesce(v_client.enabled,false),'expiresAt',v_client.expires_at,'readEnabled',v_control.read_enabled AND coalesce(v_client.can_read,false),'writeEnabled',v_control.write_enabled AND coalesce(v_client.can_write,false),'revision',v_control.revision,'clientRevision',v_client.revision,'issues',cardattack_private.issues_v1(session_user));
END $health$;

CREATE FUNCTION cardattack_api.commit_check_v1() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $commit$
BEGIN PERFORM cardattack_private.authorize_v1(true); RETURN jsonb_build_object('ok',true); END $commit$;

CREATE FUNCTION cardattack_api.memberships_read_v1(p_request uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $read$
DECLARE v_actor uuid; v_receipt jsonb; v_pairs jsonb;
BEGIN
 v_actor:=cardattack_private.authorize_v1(false);
 IF p_request IS NULL THEN
  RETURN jsonb_build_object('inventory',__INVENTORY_OBJECT__);
 END IF;
 SELECT result INTO v_receipt FROM cardattack_private.receipt WHERE request_id=p_request AND actor_id=v_actor AND operation='cardattack.memberships.add.v1';
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',relation.id::text,'sourceTagId',relation.source_tag_id,'targetTagId',relation.target_tag_id,'type',relation.relation_type,'meta',relation.meta) ORDER BY relation.id),'[]'::jsonb) INTO v_pairs FROM dojo.tag_relation relation WHERE relation.id IN (SELECT (pair->>'id')::bigint FROM jsonb_array_elements(v_receipt->'pairs') pair);
 RETURN jsonb_build_object('receipt',v_receipt,'pairs',v_pairs);
END $read$;

CREATE FUNCTION cardattack_api.memberships_add_v1(p_request uuid,p_input jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $add$
DECLARE v_actor uuid; v_fp text; v_saved cardattack_private.receipt; v_claim jsonb; v_source dojo.tags; v_target dojo.tags; v_pairs jsonb; v_added bigint; v_result jsonb; v_code text;
BEGIN
 BEGIN
  v_actor:=cardattack_private.authorize_v1(true);
  IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'READ_COMMITTED_REQUIRED'; END IF;
  IF p_request IS NULL OR jsonb_typeof(p_input) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(p_input))<>1 OR jsonb_typeof(p_input->'memberships') IS DISTINCT FROM 'array' OR jsonb_array_length(p_input->'memberships') NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
  v_fp:=encode(sha256(convert_to(p_input::text,'UTF8')),'hex');
  PERFORM pg_advisory_xact_lock(hashtextextended('automation:cardattack:request:'||p_request::text,0));
  SELECT * INTO v_saved FROM cardattack_private.receipt WHERE request_id=p_request;
  IF FOUND THEN
   IF v_saved.actor_id<>v_actor OR v_saved.operation<>'cardattack.memberships.add.v1' OR v_saved.fingerprint<>v_fp THEN RAISE EXCEPTION 'REQUEST_ID_CONFLICT'; END IF;
   RETURN v_saved.result;
  END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_input->'memberships') claim WHERE NOT cardattack_private.valid_claim_v1(claim)) OR (SELECT count(*) FROM jsonb_array_elements(p_input->'memberships'))<>(SELECT count(DISTINCT ((claim->>'sourceTagId')::integer,(claim->>'targetTagId')::integer)) FROM jsonb_array_elements(p_input->'memberships') claim) THEN RAISE EXCEPTION 'UNSUPPORTED_EVIDENCE'; END IF;
  -- Reuse 098/100's identity lock before the first identity read. All their
  -- volatile SPI reads and identity writes share this READ COMMITTED boundary.
  PERFORM pg_advisory_xact_lock(hashtextextended('cipher:homie-tag-identity',0));
  FOR v_claim IN SELECT value FROM jsonb_array_elements(p_input->'memberships') LOOP
   SELECT * INTO v_source FROM dojo.tags WHERE id=(v_claim->>'sourceTagId')::integer;
   SELECT * INTO v_target FROM dojo.tags WHERE id=(v_claim->>'targetTagId')::integer;
   IF v_source.id IS NULL OR v_target.id IS NULL OR v_source.id=v_target.id OR v_source.slug IS DISTINCT FROM v_claim->>'slug' OR v_target.slug IS DISTINCT FROM v_claim->>'clanSlug' OR
      NOT EXISTS(SELECT 1 FROM dojo.homie WHERE id=(v_claim->>'homieId')::bigint AND name=v_claim->>'name' AND tag_slug=v_source.slug AND lower(btrim(name))<>'backfill') OR
      (SELECT count(*) FROM dojo.homie WHERE tag_slug=v_source.slug)<>1 OR
      NOT EXISTS(SELECT 1 FROM dojo.clan WHERE id=(v_claim->>'clanId')::bigint AND name=v_claim->>'clanName' AND slug=v_target.slug) OR
      (SELECT count(*) FROM dojo.clan WHERE slug=v_target.slug)<>1 OR EXISTS(SELECT 1 FROM dojo.clan WHERE slug=v_source.slug) THEN RAISE EXCEPTION 'STALE_OR_AMBIGUOUS_IDENTITY'; END IF;
   IF v_source.href IS DISTINCT FROM '/cardattack/homies/'||v_source.slug OR v_source.href_kind IS DISTINCT FROM 'homie' OR v_source.meta#>>'{identity,kind}' IS DISTINCT FROM 'person' OR v_source.meta#>>'{identity,contexts,cardattack,role}' IS DISTINCT FROM 'homie' OR v_source.meta#>>'{identity,contexts,cardattack,href}' IS DISTINCT FROM v_source.href OR
      v_target.href IS DISTINCT FROM '/cardattack/clans/'||v_target.slug OR v_target.href_kind IS DISTINCT FROM 'clan' OR v_target.meta#>>'{identity,kind}' IS DISTINCT FROM 'group' OR v_target.meta#>>'{identity,contexts,cardattack,role}' IS DISTINCT FROM 'clan' OR v_target.meta#>>'{identity,contexts,cardattack,href}' IS DISTINCT FROM v_target.href OR
      (v_source.meta#>>'{homie_sync,retired}')::boolean IS TRUE OR (v_source.meta#>>'{homie_sync,homie_id}' IS NOT NULL AND v_source.meta#>>'{homie_sync,homie_id}' IS DISTINCT FROM v_claim->>'homieId') OR
      dojo.homie_tag_reserved_reason(v_source.id) IS NOT NULL OR dojo.homie_tag_reserved_reason(v_target.id) IS NOT NULL OR dojo.canonical_tag_id(v_source.id)<>v_source.id OR dojo.canonical_tag_id(v_target.id)<>v_target.id THEN RAISE EXCEPTION 'STALE_OR_AMBIGUOUS_IDENTITY'; END IF;
  END LOOP;
  -- One insert statement retains the existing global statement guards once per
  -- batch. No updates, deletes, synchronization or metadata replacement.
  WITH inserted AS (
   INSERT INTO dojo.tag_relation(source_tag_id,target_tag_id,relation_type,meta)
   SELECT (claim->>'sourceTagId')::integer,(claim->>'targetTagId')::integer,'member_of',jsonb_strip_nulls(jsonb_build_object('membership_basis',claim->>'basis','affiliation_scope',claim->>'scope','evidence_url',claim->>'evidenceUrl','reviewed_on',claim->>'reviewedOn','participation',claim->>'participation','evidence_location',claim->>'evidenceLocation','continuity',claim->>'continuity','character_identity',claim->>'characterIdentity','automation_operation','cardattack.memberships.add.v1','automation_request',p_request))
   FROM jsonb_array_elements(p_input->'memberships') claim
   ON CONFLICT(source_tag_id,relation_type,target_tag_id) DO NOTHING RETURNING id
  ) SELECT count(*) INTO v_added FROM inserted;
  SELECT jsonb_agg(jsonb_build_object('id',relation.id::text,'sourceTagId',relation.source_tag_id,'targetTagId',relation.target_tag_id,'type',relation.relation_type,'meta',relation.meta) ORDER BY relation.id) INTO v_pairs
   FROM dojo.tag_relation relation JOIN jsonb_array_elements(p_input->'memberships') claim ON relation.source_tag_id=(claim->>'sourceTagId')::integer AND relation.target_tag_id=(claim->>'targetTagId')::integer AND relation.relation_type='member_of';
  IF jsonb_array_length(v_pairs) IS DISTINCT FROM jsonb_array_length(p_input->'memberships') THEN RAISE EXCEPTION 'RELATIONSHIP_READBACK_FAILED'; END IF;
  PERFORM cardattack_private.authorize_v1(true);
  v_result:=jsonb_build_object('ok',true,'version',1,'requestId',p_request,'fingerprint',v_fp,'added',v_added,'existing',jsonb_array_length(v_pairs)-v_added,'pairs',v_pairs);
  INSERT INTO cardattack_private.receipt(request_id,operation,actor_id,fingerprint,result) VALUES(p_request,'cardattack.memberships.add.v1',v_actor,v_fp,v_result);
  INSERT INTO dojo.audit_log(actor_user_id,action,feature_key,request_id,effect,meta) VALUES(v_actor,'cardattack.memberships.add.v1','cardattack.memberships.add.v1',p_request::text,'success',jsonb_build_object('login',session_user,'added',v_added,'existing',jsonb_array_length(v_pairs)-v_added,'relation_ids',(SELECT jsonb_agg(pair->>'id') FROM jsonb_array_elements(v_pairs) pair)));
  RETURN v_result;
 EXCEPTION WHEN OTHERS THEN
  v_code:=CASE WHEN SQLERRM IN ('WRONG_TARGET','NOT_AUTHORIZED','OWNER_REVOKED','PRIVILEGE_DRIFT','LOGIN_REVOKED','READ_COMMITTED_REQUIRED','INVALID_INPUT','UNSUPPORTED_EVIDENCE','REQUEST_ID_CONFLICT','STALE_OR_AMBIGUOUS_IDENTITY','RELATIONSHIP_READBACK_FAILED') THEN SQLERRM WHEN SQLSTATE LIKE '22%' THEN 'INVALID_INPUT' ELSE 'SAVE_FAILED' END;
 END;
 INSERT INTO dojo.audit_log(actor_user_id,action,feature_key,request_id,effect,meta) VALUES(v_actor,'cardattack.memberships.add.v1','cardattack.memberships.add.v1',p_request::text,'error',jsonb_build_object('login',session_user,'code',v_code));
 RETURN jsonb_build_object('ok',false,'error',v_code);
END $add$;

CREATE FUNCTION cardattack_api.development_verify_v1() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $proof$
DECLARE v_input jsonb; v_first jsonb; v_replay jsonb; v_conflict jsonb; v_stale jsonb; v_before text; v_after text; v_proof jsonb;
BEGIN
 IF current_setting('neon.branch_id',true)<>'br-crimson-fog-ae22ws22' OR session_user<>'cardattack_runtime_dev' THEN RAISE EXCEPTION 'DEVELOPMENT_ONLY'; END IF;
 PERFORM cardattack_private.authorize_v1(true);
 PERFORM pg_advisory_xact_lock(hashtextextended('cipher:homie-tag-identity',0));
 IF EXISTS(SELECT 1 FROM dojo.tag_relation WHERE source_tag_id=83 AND target_tag_id=676 AND relation_type='member_of') OR EXISTS(SELECT 1 FROM cardattack_private.receipt WHERE request_id IN ('14690000-0000-4000-8000-000000000001','14690000-0000-4000-8000-000000000002')) THEN RAISE EXCEPTION 'DEVELOPMENT_FIXTURE_OCCUPIED'; END IF;
 SELECT encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(relation) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') INTO v_before FROM dojo.tag_relation relation;
 v_input:=jsonb_build_object('memberships',jsonb_build_array(jsonb_build_object('homieId',104,'name','Chris Webber','slug','timeout','clanId',56,'clanName','Sacramento Kings','clanSlug','light-the-beam','sourceTagId',83,'targetTagId',676,'basis','played_for','scope','professional','reviewedOn',to_char(current_date,'YYYY-MM-DD'),'evidenceUrl','https://www.nba.com/news/chris-webber-players-only-nba-tv-tnt','participation','NBA playing history describes six-plus seasons with Sacramento')));
 BEGIN
  v_first:=cardattack_api.memberships_add_v1('14690000-0000-4000-8000-000000000001',v_input);
  v_replay:=cardattack_api.memberships_add_v1('14690000-0000-4000-8000-000000000001',v_input);
  IF v_first->>'ok'<>'true' OR v_first->>'added'<>'1' OR v_first<>v_replay THEN RAISE EXCEPTION 'PROBE_FAILED'; END IF;
  v_conflict:=cardattack_api.memberships_add_v1('14690000-0000-4000-8000-000000000001',jsonb_set(v_input,'{memberships,0,participation}','"different"'));
  IF v_conflict->>'error'<>'REQUEST_ID_CONFLICT' THEN RAISE EXCEPTION 'PROBE_FAILED'; END IF;
  v_stale:=cardattack_api.memberships_add_v1('14690000-0000-4000-8000-000000000002',jsonb_set(v_input,'{memberships,0,slug}','"changed"'));
  IF v_stale->>'error'<>'STALE_OR_AMBIGUOUS_IDENTITY' THEN RAISE EXCEPTION 'PROBE_FAILED'; END IF;
  RAISE EXCEPTION 'PROBE_ROLLBACK';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'PROBE_ROLLBACK' THEN RAISE EXCEPTION 'DEVELOPMENT_PROBE_FAILED'; END IF; END;
 SELECT encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(relation) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') INTO v_after FROM dojo.tag_relation relation;
 IF v_before IS DISTINCT FROM v_after OR EXISTS(SELECT 1 FROM cardattack_private.receipt WHERE request_id IN ('14690000-0000-4000-8000-000000000001','14690000-0000-4000-8000-000000000002')) THEN RAISE EXCEPTION 'DEVELOPMENT_ROLLBACK_FAILED'; END IF;
 v_proof:=jsonb_build_object('ok',true,'roundTrip',true,'sameRequestReplay',true,'conflict',true,'staleIdentityDenied',true,'fixtureRolledBack',true);
 INSERT INTO dojo.audit_log(actor_user_id,action,feature_key,effect,meta) VALUES(cardattack_private.authorize_v1(false),'cardattack.development.verify.v1','cardattack.development.verify.v1','success',v_proof||jsonb_build_object('login',session_user));
 RETURN v_proof;
END $proof$;
