-- WU-1663. Close the pilot and bind both environments. No activation or credential change.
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
LOCK TABLE collections_private.enrollment,collections_private.operation IN SHARE ROW EXCLUSIVE MODE;
DO $verify$
DECLARE result record;
BEGIN
 PERFORM pg_stat_clear_snapshot();
 SELECT * INTO STRICT result FROM (WITH prior AS (WITH checks(idx,failed) AS (VALUES (1,(EXISTS(WITH expected(filename,checksum) AS (VALUES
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
('139_experience_catchup.sql','387cdbd166abe7885737ed37553e8e4b9fa508d53a6887335aa4fce8c8a89c7c'),
('140_grouped_capture.sql','81e07600e9bdda85289502f6ca6965101a58b0f731c7fce7d28b248b245e49c0')
 ), actual AS (SELECT * FROM dojo.schema_migration WHERE substring(filename from '^[0-9]+')::numeric>=111
 AND filename NOT IN ('141_group_owner_rights.sql','142_group_branch_binding.sql'))
 SELECT FROM expected e FULL JOIN actual a USING(filename)
 WHERE a.filename IS NULL OR e.filename IS NULL OR a.checksum IS DISTINCT FROM e.checksum
 OR a.checksum_algorithm IS DISTINCT FROM 'sha256' OR a.status IS DISTINCT FROM 'applied'
 OR a.applied_at IS NULL OR a.error_message IS NOT NULL))),
(2,((SELECT count(*) FROM experiences_private.enrollment)<>1
 OR NOT EXISTS(SELECT FROM experiences_private.enrollment WHERE singleton AND NOT enabled
 AND branch_id=current_setting('neon.branch_id') AND login=CASE branch_id WHEN 'br-crimson-fog-ae22ws22'
 THEN 'experiences_runtime_dev' ELSE 'experiences_runtime_prod' END)

 OR EXISTS(SELECT FROM experiences_private.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL)
 OR EXISTS(SELECT FROM experiences_private.audit)
 OR EXISTS(SELECT FROM pg_stat_activity WHERE usename IN ('experiences_runtime_dev','experiences_runtime_prod','collections_runtime_dev','collections_runtime_prod')))),
(3,(EXISTS(WITH expected(sig,hash,crlf) AS (VALUES
('dojo.xp_meal_save_v1(uuid,jsonb,text)','1fce9df2fd574765e9375ac733a8da078d8c39ced36e9f1067b8c438e3669654','8d24882d720001e2c6b3a9dd0bc8d27da652f286fc2585b158a560587bbca98b'),('dojo.xp_antique_save_v1(uuid,jsonb,text)','0c7f1b03a0081f75194b8af755e76889abd54f023393622f029f78861271cc05','d104154d2df9f3224935c901ba7b8bc1070d6ed264f0e0e841175090b10f0516'),('dojo.xp_play_save_v1(uuid,jsonb,text)','bf51f452736c5b32bce369c52c29c0a1d24ef76e7a22ff37533fd760f049a7b4','9e39ee26e9d98739f1ed0386989b6da02c8a4a30bd2eb6748592fae76dfcb9b6'),('dojo.xp_listen_save_v1(uuid,jsonb,text)','ec6f519cca52a9fcf5f23182042e9b66d0f58f401e2bb399e328c0d72b4a8140','330a9317ff83e587bee5763a057491a549055a8802531a22eeb5b1462064465f'),('dojo.xp_trade_save_v1(uuid,jsonb,text)','400c14523a668d3930afe3a4ffb63a60f76306241ddba184ac80ab254c619964','a01b921728f4c9347163d013ab5ac9021b6fc2ecc65d191a25ab4d76c7758032'),('dojo.xp_sets_save_v1(uuid,jsonb,text)','d57fd8fee5739158d3748950fa3718ecd7d7c415a4f5168ca96e7a315185323c','fe96c80b34048ed67ec1787ae4332d3c69ec4ebedf00f8d7f3bb3c3d82740e8a'),('dojo.xp_link_save_v1(uuid,jsonb,text)','4c046e51b4285517a1f3c3f2b2762c753ad19a2bcbf04ca46609b035ed445bf1','79509a781b957c72cf7e84465fe0f9c04bd00bd2bf6dfd4bd5bb053f3e4ca0bd'))
 SELECT FROM expected e LEFT JOIN pg_proc p ON p.oid=to_regprocedure(sig)
 WHERE p.oid IS NULL OR p.proowner<>'tullyelly_admin'::regrole OR p.prosecdef OR p.prokind<>'f'
 OR p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, pg_temp']
 OR encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') NOT IN (hash,crlf)
 OR p.proacl IS NULL OR EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner')))))),
(4,((SELECT count(*) FROM experiences_private.operation)<>6
 OR EXISTS(SELECT FROM experiences_private.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL
 OR operation NOT IN ('experience.meal.save.v1','experience.antique.save.v1','experience.play.save.v1','experience.listen.save.v1','card.lcs.save.v1','experience.postal.save.v1'))
 OR EXISTS(SELECT FROM experiences_private.result_audit))),
(5,(EXISTS(SELECT FROM dojo.xp_meal_receipt))),
(6,(EXISTS(SELECT FROM dojo.xp_antique_receipt))),
(7,(EXISTS(SELECT FROM dojo.xp_play_receipt))),
(8,(EXISTS(SELECT FROM dojo.xp_listen_receipt))),
(9,((SELECT count(*) FROM collections_private.enrollment)<>1
 OR NOT EXISTS(SELECT FROM collections_private.enrollment e JOIN pg_roles r ON r.rolname=e.login
 WHERE singleton AND NOT enabled AND issued_at IS NULL AND expires_at IS NULL
 AND branch_id=current_setting('neon.branch_id') AND login=CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'collections_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'collections_runtime_prod' END AND actor='3139edc3-2957-4804-aabc-814070eab5d2'
 AND NOT (r.rolcanlogin OR r.rolinherit OR r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls)
 AND r.rolconnlimit=2 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid))
 OR (SELECT count(*) FROM pg_trigger WHERE tgrelid IN ('collections_private.enrollment'::regclass,'collections_private.operation'::regclass)
 AND tgfoid='collections_private.drain_v1()'::regprocedure AND tgenabled='O' AND tgtype=19)<>2)),
(10,((SELECT count(*) FROM collections_private.operation)<>3
 OR EXISTS(SELECT FROM collections_private.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL
 OR operation NOT IN ('card.trade.save.v1','card.sets.save.v1','card.link.save.v1'))
 OR EXISTS(SELECT FROM collections_private.result_audit))),
(11,(EXISTS(SELECT FROM dojo.xp_trade_receipt))),
(12,(EXISTS(SELECT FROM dojo.xp_sets_receipt))),
(13,(EXISTS(SELECT FROM dojo.xp_link_receipt))),
(14,((SELECT count(*) FROM pg_roles WHERE rolname IN ('experiences_meal_owner','experiences_antique_owner','experiences_play_owner','experiences_listen_owner','collections_trade_owner','collections_sets_owner','collections_link_owner'))<>7
 OR EXISTS(SELECT FROM pg_roles r WHERE r.rolname IN ('experiences_meal_owner','experiences_antique_owner','experiences_play_owner','experiences_listen_owner','collections_trade_owner','collections_sets_owner','collections_link_owner') AND
 (r.rolcanlogin OR r.rolinherit OR r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls
 OR EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid OR (roleid=r.oid AND member<>'tullyelly_admin'::regrole))
 OR EXISTS(SELECT FROM pg_namespace n WHERE n.nspname IN ('experiences_api','collections_api','collections_private','experiences_private')
 AND has_schema_privilege(r.oid,n.oid,'CREATE')))))),
(15,(EXISTS(WITH expected(sig,owner_name,hash,crlf,ret,definer) AS (VALUES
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
 OR p.proacl IS NULL OR EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner'))))
 OR (SELECT count(*) FROM pg_proc WHERE pronamespace IN ('experiences_api'::regnamespace,'collections_api'::regnamespace))<>36)),
(16,(EXISTS(SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE ((n.nspname='collections_private' AND c.relkind='r') OR (n.nspname='experiences_private' AND c.relname='result_audit'))
 AND (c.relowner<>'tullyelly_admin'::regrole OR c.relrowsecurity OR EXISTS(SELECT FROM aclexplode(c.relacl) a WHERE a.grantee<>c.relowner AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner')))
 OR EXISTS(SELECT FROM pg_attribute CROSS JOIN LATERAL aclexplode(attacl) a WHERE attrelid=c.oid AND attacl IS NOT NULL AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner')))
 OR EXISTS(SELECT FROM pg_constraint WHERE conrelid=c.oid AND NOT convalidated)
 OR EXISTS(SELECT FROM pg_index WHERE indrelid=c.oid AND NOT indisvalid)))
 OR EXISTS(SELECT FROM pg_namespace n WHERE n.nspname IN ('collections_private','collections_api') AND
 (n.nspowner<>'tullyelly_admin'::regrole OR EXISTS(SELECT FROM aclexplode(n.nspacl) a WHERE a.grantee<>n.nspowner AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner'))))))),
(17,(EXISTS(WITH requested(who,kind,obj,priv,cols) AS (VALUES
('collections_link_owner','SCHEMA','dojo','USAGE',''),
('collections_link_owner','SCHEMA','collections_private','USAGE',''),
('collections_link_owner','SCHEMA','collections_api','USAGE',''),
('collections_link_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_link_owner','FUNCTION','dojo.xp_link_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_link_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_link_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_link_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_link_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_link_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_link_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_link_owner','TABLE','dojo.xp_link_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_link_owner','TABLE','dojo.xp_link_receipt','INSERT','request_id,digest,response'),
('collections_link_owner','TABLE','dojo.set_collector_snapshot','SELECT','id,set_collector_header_id,cards_owned,snapshot_date'),
('collections_link_owner','TABLE','dojo.set_collector_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_set_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_set_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.homie_tcdb_snapshot','SELECT','id,homie_id,card_count,ranking_at'),
('collections_link_owner','TABLE','dojo.homie_tcdb_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_homie_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_homie_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.clan_tcdb_snapshot','SELECT','id,clan_id,card_count,ranking_at,sport'),
('collections_link_owner','TABLE','dojo.clan_tcdb_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_clan_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_clan_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.card_category_snapshot','SELECT','id,category_id,card_count,measured_on'),
('collections_link_owner','TABLE','dojo.card_category_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_category_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_category_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.xp_lot','SELECT','id,external_day,quantity,visit,receipt,lot_key'),
('collections_link_owner','TABLE','dojo.xp_lot','INSERT','lot_key,external_kind,external_day'),
('collections_link_owner','TABLE','dojo.xp_lot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_event','SELECT','id,occurred_on,withdrawn_at'),
('collections_link_owner','TABLE','dojo.xp_batch','SELECT','id,lot,sorted_on,ordinal,assigned'),
('collections_link_owner','TABLE','dojo.xp_batch','INSERT','lot,sorted_on,ordinal,assigned,sorting_confirmed'),
('collections_sets_owner','SCHEMA','dojo','USAGE',''),
('collections_sets_owner','SCHEMA','collections_private','USAGE',''),
('collections_sets_owner','SCHEMA','collections_api','USAGE',''),
('collections_sets_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_sets_owner','FUNCTION','dojo.xp_sets_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_sets_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_sets_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_sets_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_sets_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_sets_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_sets_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_sets_owner','TABLE','dojo.xp_sets_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_sets_owner','TABLE','dojo.xp_sets_receipt','INSERT','request_id,digest,response'),
('collections_sets_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('collections_sets_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('collections_sets_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('collections_sets_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('collections_sets_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('collections_sets_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('collections_sets_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('collections_sets_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score'),
('collections_sets_owner','TABLE','dojo.xp_card_set','SELECT','subject,header'),
('collections_sets_owner','TABLE','dojo.set_collector_header','SELECT','id,total_cards,set_slug'),
('collections_sets_owner','TABLE','dojo.set_collector_header','UPDATE','id'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','SELECT','id,set_collector_header_id,cards_owned,snapshot_date'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','INSERT','set_collector_header_id,snapshot_date,cards_owned,created_by'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','UPDATE','cards_owned,updated_at,updated_by'),
('collections_sets_owner','SEQUENCE','dojo.set_collector_snapshot_id_seq','USAGE',''),
('collections_sets_owner','TABLE','dojo.xp_set_allocation','SELECT','snapshot'),
('collections_sets_owner','TABLE','dojo.xp_set_change','SELECT','event,snapshot,previous_count,owned'),
('collections_sets_owner','TABLE','dojo.xp_set_change','INSERT','event,snapshot,previous_count,owned,reason'),
('experiences_meal_owner','SCHEMA','dojo','USAGE',''),
('experiences_meal_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_meal_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_meal_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_meal_owner','FUNCTION','dojo.xp_meal_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_meal_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_meal_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_meal_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_meal_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_meal_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_meal_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_meal_owner','TABLE','dojo.xp_meal_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_meal_owner','TABLE','dojo.xp_meal_receipt','INSERT','request_id,digest,response'),
('experiences_meal_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_meal_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_meal_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_meal_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_meal_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_meal_owner','TABLE','dojo.xp_reviewer','INSERT','id,identity_kind,label'),
('experiences_meal_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('experiences_meal_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_meal_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version'),
('experiences_meal_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_meal_owner','TABLE','dojo.xp_meal','SELECT','event,subject,day'),
('experiences_meal_owner','TABLE','dojo.xp_meal','INSERT','event,subject,day,meal_type,cuisine_style,price_range,occasion'),
('experiences_meal_owner','TABLE','dojo.xp_diner','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_diner','INSERT','meal,reviewer'),
('experiences_meal_owner','TABLE','dojo.xp_dish','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_dish','INSERT','meal,line,dish,order_again'),
('experiences_meal_owner','TABLE','dojo.xp_meal_photo','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_meal_photo','INSERT','meal,asset'),
('experiences_play_owner','SCHEMA','dojo','USAGE',''),
('experiences_play_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_play_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_play_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_play_owner','FUNCTION','dojo.xp_play_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_play_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_play_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_play_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_play_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_play_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_play_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_play_owner','TABLE','dojo.xp_play_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_play_owner','TABLE','dojo.xp_play_receipt','INSERT','request_id,digest,response'),
('experiences_play_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_play_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_play_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_play_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_play_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_play_owner','TABLE','dojo.xp_reviewer','INSERT','id,identity_kind,label'),
('experiences_play_owner','TABLE','dojo.xp_opinion','SELECT','id,subject,kind,event,reviewer'),
('experiences_play_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,reviewer'),
('experiences_play_owner','TABLE','dojo.xp_opinion','UPDATE','id'),
('experiences_play_owner','TABLE','dojo.xp_revision','SELECT','opinion,revision,effective_on,score,verdict'),
('experiences_play_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version,reason'),
('experiences_play_owner','TABLE','dojo.xp_answer','SELECT','opinion,revision,code,value'),
('experiences_play_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_play_owner','TABLE','dojo.xp_game','SELECT','subject'),
('experiences_play_owner','TABLE','dojo.xp_run','SELECT','id,run_key'),
('experiences_play_owner','TABLE','dojo.xp_run','INSERT','game,run_key'),
('experiences_play_owner','TABLE','dojo.xp_play','SELECT','event,subject,day,run,progress,minutes,platform,achievement,completed'),
('experiences_play_owner','TABLE','dojo.xp_play','INSERT','event,subject,day,run,progress,minutes,platform,achievement,completed'),
('experiences_play_owner','TABLE','dojo.xp_play_companion','SELECT','event,label'),
('experiences_play_owner','TABLE','dojo.xp_play_companion','INSERT','event,label'),
('collections_trade_owner','SCHEMA','dojo','USAGE',''),
('collections_trade_owner','SCHEMA','collections_private','USAGE',''),
('collections_trade_owner','SCHEMA','collections_api','USAGE',''),
('collections_trade_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_trade_owner','FUNCTION','dojo.xp_trade_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_trade_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_trade_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_trade_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_trade_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_trade_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_trade_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_trade_owner','TABLE','dojo.xp_trade_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_trade_owner','TABLE','dojo.xp_trade_receipt','INSERT','request_id,digest,response'),
('collections_trade_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('collections_trade_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('collections_trade_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('collections_trade_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('collections_trade_owner','TABLE','dojo.xp_trade','SELECT','subject,trade_pk'),
('collections_trade_owner','TABLE','dojo.tcdb_trade','SELECT','id,trade_id,trade_partner_id'),
('collections_trade_owner','TABLE','dojo.xp_milestone','SELECT','event,subject,side'),
('collections_trade_owner','TABLE','dojo.xp_milestone','INSERT','event,subject,day,side'),
('collections_trade_owner','TABLE','dojo.xp_lot','SELECT','id'),
('collections_trade_owner','TABLE','dojo.xp_lot','INSERT','receipt,lot_key,quantity'),
('collections_trade_owner','TABLE','dojo.xp_processing','SELECT','event,action'),
('collections_trade_owner','TABLE','dojo.xp_processing','INSERT','event,subject,day,action,notes,related'),
('experiences_listen_owner','SCHEMA','dojo','USAGE',''),
('experiences_listen_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_listen_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_listen_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_listen_owner','FUNCTION','dojo.xp_listen_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_listen_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_listen_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_listen_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_listen_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_listen_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_listen_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_listen_owner','TABLE','dojo.xp_listen_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_listen_owner','TABLE','dojo.xp_listen_receipt','INSERT','request_id,digest,response'),
('experiences_listen_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at,canonical,display_name'),
('experiences_listen_owner','TABLE','dojo.xp_subject','INSERT','id,kind,canonical,display_name'),
('experiences_listen_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_listen_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_listen_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_listen_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_listen_owner','TABLE','dojo.xp_opinion','SELECT','id,subject,kind,event,reviewer'),
('experiences_listen_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_listen_owner','TABLE','dojo.xp_revision','SELECT','opinion,revision,effective_on,score,verdict,assessment'),
('experiences_listen_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version,assessment'),
('experiences_listen_owner','TABLE','dojo.xp_answer','SELECT','opinion,revision,code,value'),
('experiences_listen_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_listen_owner','TABLE','dojo.xp_recording','SELECT','subject,artist,release_key,edition'),
('experiences_listen_owner','TABLE','dojo.xp_recording','INSERT','subject,artist,release_key,edition'),
('experiences_listen_owner','TABLE','dojo.xp_subject_tag','SELECT','subject,tag_id'),
('experiences_listen_owner','TABLE','dojo.xp_subject_tag','INSERT','subject,tag_id'),
('experiences_listen_owner','TABLE','dojo.xp_listen','SELECT','event,subject,day,medium'),
('experiences_listen_owner','TABLE','dojo.xp_listen','INSERT','event,subject,day,medium'),
('experiences_antique_owner','SCHEMA','dojo','USAGE',''),
('experiences_antique_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_antique_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_antique_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_antique_owner','FUNCTION','dojo.xp_antique_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_antique_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_antique_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_antique_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_antique_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_antique_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_antique_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_antique_owner','TABLE','dojo.xp_antique_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_antique_owner','TABLE','dojo.xp_antique_receipt','INSERT','request_id,digest,response'),
('experiences_antique_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_antique_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_antique_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop,withdrawn_at'),
('experiences_antique_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_antique_owner','TABLE','dojo.xp_event','UPDATE','id'),
('experiences_antique_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_antique_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('experiences_antique_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_antique_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version'),
('experiences_antique_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_antique_owner','TABLE','dojo.xp_shopping','SELECT','event,subject,day,specialty,purchased'),
('experiences_antique_owner','TABLE','dojo.xp_shopping','INSERT','event,subject,day,specialty,purchased'),
('experiences_antique_owner','TABLE','dojo.xp_booth','INSERT','visit,label'),
('experiences_antique_owner','TABLE','dojo.xp_find','SELECT','visit,line,title,booth,acquired,price,currency'),
('experiences_antique_owner','TABLE','dojo.xp_find','INSERT','visit,line,title,issue,condition,acquired,booth,specialty,price,currency'),
('experiences_antique_owner','TABLE','dojo.xp_find','UPDATE','line'),
('experiences_antique_owner','TABLE','dojo.xp_find_link','SELECT','visit,line,linked_on,related,gallery'),
('experiences_antique_owner','TABLE','dojo.xp_find_link','INSERT','visit,line,linked_on,related,gallery')
), expected AS (
 SELECT who::regrole::oid grantee, kind,
 CASE kind WHEN 'SCHEMA' THEN to_regnamespace(obj)::oid
 WHEN 'FUNCTION' THEN to_regprocedure(obj)::oid ELSE to_regclass(obj)::oid END target,
 priv, field, 'tullyelly_admin'::regrole::oid grantor,false is_grantable
 FROM requested CROSS JOIN LATERAL unnest(string_to_array(coalesce(nullif(cols,''),'-'),',')) fields(field)
)
SELECT FROM expected e
 WHERE target IS NULL OR CASE kind
 WHEN 'FUNCTION' THEN NOT EXISTS(SELECT FROM pg_proc WHERE oid=target AND proowner=grantor)
 WHEN 'SCHEMA' THEN NOT EXISTS(SELECT FROM pg_namespace WHERE oid=target AND nspowner=grantor)
 ELSE NOT EXISTS(SELECT FROM pg_class c WHERE c.oid=target AND c.relowner=grantor AND NOT c.relrowsecurity
 AND ((kind='SEQUENCE' AND c.relkind='S') OR (kind='TABLE' AND c.relkind='r'
 AND EXISTS(SELECT FROM pg_attribute WHERE attrelid=c.oid AND attname=field AND attnum>0 AND NOT attisdropped)
 AND NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid=c.oid AND NOT convalidated)
 AND NOT EXISTS(SELECT FROM pg_index WHERE indrelid=c.oid AND NOT indisvalid)))) END) OR (WITH requested(who,kind,obj,priv,cols) AS (VALUES
('collections_link_owner','SCHEMA','dojo','USAGE',''),
('collections_link_owner','SCHEMA','collections_private','USAGE',''),
('collections_link_owner','SCHEMA','collections_api','USAGE',''),
('collections_link_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_link_owner','FUNCTION','dojo.xp_link_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_link_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_link_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_link_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_link_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_link_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_link_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_link_owner','TABLE','dojo.xp_link_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_link_owner','TABLE','dojo.xp_link_receipt','INSERT','request_id,digest,response'),
('collections_link_owner','TABLE','dojo.set_collector_snapshot','SELECT','id,set_collector_header_id,cards_owned,snapshot_date'),
('collections_link_owner','TABLE','dojo.set_collector_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_set_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_set_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.homie_tcdb_snapshot','SELECT','id,homie_id,card_count,ranking_at'),
('collections_link_owner','TABLE','dojo.homie_tcdb_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_homie_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_homie_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.clan_tcdb_snapshot','SELECT','id,clan_id,card_count,ranking_at,sport'),
('collections_link_owner','TABLE','dojo.clan_tcdb_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_clan_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_clan_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.card_category_snapshot','SELECT','id,category_id,card_count,measured_on'),
('collections_link_owner','TABLE','dojo.card_category_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_category_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_category_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.xp_lot','SELECT','id,external_day,quantity,visit,receipt,lot_key'),
('collections_link_owner','TABLE','dojo.xp_lot','INSERT','lot_key,external_kind,external_day'),
('collections_link_owner','TABLE','dojo.xp_lot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_event','SELECT','id,occurred_on,withdrawn_at'),
('collections_link_owner','TABLE','dojo.xp_batch','SELECT','id,lot,sorted_on,ordinal,assigned'),
('collections_link_owner','TABLE','dojo.xp_batch','INSERT','lot,sorted_on,ordinal,assigned,sorting_confirmed'),
('collections_sets_owner','SCHEMA','dojo','USAGE',''),
('collections_sets_owner','SCHEMA','collections_private','USAGE',''),
('collections_sets_owner','SCHEMA','collections_api','USAGE',''),
('collections_sets_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_sets_owner','FUNCTION','dojo.xp_sets_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_sets_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_sets_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_sets_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_sets_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_sets_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_sets_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_sets_owner','TABLE','dojo.xp_sets_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_sets_owner','TABLE','dojo.xp_sets_receipt','INSERT','request_id,digest,response'),
('collections_sets_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('collections_sets_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('collections_sets_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('collections_sets_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('collections_sets_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('collections_sets_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('collections_sets_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('collections_sets_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score'),
('collections_sets_owner','TABLE','dojo.xp_card_set','SELECT','subject,header'),
('collections_sets_owner','TABLE','dojo.set_collector_header','SELECT','id,total_cards,set_slug'),
('collections_sets_owner','TABLE','dojo.set_collector_header','UPDATE','id'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','SELECT','id,set_collector_header_id,cards_owned,snapshot_date'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','INSERT','set_collector_header_id,snapshot_date,cards_owned,created_by'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','UPDATE','cards_owned,updated_at,updated_by'),
('collections_sets_owner','SEQUENCE','dojo.set_collector_snapshot_id_seq','USAGE',''),
('collections_sets_owner','TABLE','dojo.xp_set_allocation','SELECT','snapshot'),
('collections_sets_owner','TABLE','dojo.xp_set_change','SELECT','event,snapshot,previous_count,owned'),
('collections_sets_owner','TABLE','dojo.xp_set_change','INSERT','event,snapshot,previous_count,owned,reason'),
('experiences_meal_owner','SCHEMA','dojo','USAGE',''),
('experiences_meal_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_meal_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_meal_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_meal_owner','FUNCTION','dojo.xp_meal_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_meal_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_meal_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_meal_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_meal_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_meal_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_meal_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_meal_owner','TABLE','dojo.xp_meal_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_meal_owner','TABLE','dojo.xp_meal_receipt','INSERT','request_id,digest,response'),
('experiences_meal_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_meal_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_meal_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_meal_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_meal_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_meal_owner','TABLE','dojo.xp_reviewer','INSERT','id,identity_kind,label'),
('experiences_meal_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('experiences_meal_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_meal_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version'),
('experiences_meal_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_meal_owner','TABLE','dojo.xp_meal','SELECT','event,subject,day'),
('experiences_meal_owner','TABLE','dojo.xp_meal','INSERT','event,subject,day,meal_type,cuisine_style,price_range,occasion'),
('experiences_meal_owner','TABLE','dojo.xp_diner','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_diner','INSERT','meal,reviewer'),
('experiences_meal_owner','TABLE','dojo.xp_dish','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_dish','INSERT','meal,line,dish,order_again'),
('experiences_meal_owner','TABLE','dojo.xp_meal_photo','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_meal_photo','INSERT','meal,asset'),
('experiences_play_owner','SCHEMA','dojo','USAGE',''),
('experiences_play_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_play_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_play_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_play_owner','FUNCTION','dojo.xp_play_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_play_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_play_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_play_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_play_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_play_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_play_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_play_owner','TABLE','dojo.xp_play_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_play_owner','TABLE','dojo.xp_play_receipt','INSERT','request_id,digest,response'),
('experiences_play_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_play_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_play_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_play_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_play_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_play_owner','TABLE','dojo.xp_reviewer','INSERT','id,identity_kind,label'),
('experiences_play_owner','TABLE','dojo.xp_opinion','SELECT','id,subject,kind,event,reviewer'),
('experiences_play_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,reviewer'),
('experiences_play_owner','TABLE','dojo.xp_opinion','UPDATE','id'),
('experiences_play_owner','TABLE','dojo.xp_revision','SELECT','opinion,revision,effective_on,score,verdict'),
('experiences_play_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version,reason'),
('experiences_play_owner','TABLE','dojo.xp_answer','SELECT','opinion,revision,code,value'),
('experiences_play_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_play_owner','TABLE','dojo.xp_game','SELECT','subject'),
('experiences_play_owner','TABLE','dojo.xp_run','SELECT','id,run_key'),
('experiences_play_owner','TABLE','dojo.xp_run','INSERT','game,run_key'),
('experiences_play_owner','TABLE','dojo.xp_play','SELECT','event,subject,day,run,progress,minutes,platform,achievement,completed'),
('experiences_play_owner','TABLE','dojo.xp_play','INSERT','event,subject,day,run,progress,minutes,platform,achievement,completed'),
('experiences_play_owner','TABLE','dojo.xp_play_companion','SELECT','event,label'),
('experiences_play_owner','TABLE','dojo.xp_play_companion','INSERT','event,label'),
('collections_trade_owner','SCHEMA','dojo','USAGE',''),
('collections_trade_owner','SCHEMA','collections_private','USAGE',''),
('collections_trade_owner','SCHEMA','collections_api','USAGE',''),
('collections_trade_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_trade_owner','FUNCTION','dojo.xp_trade_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_trade_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_trade_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_trade_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_trade_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_trade_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_trade_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_trade_owner','TABLE','dojo.xp_trade_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_trade_owner','TABLE','dojo.xp_trade_receipt','INSERT','request_id,digest,response'),
('collections_trade_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('collections_trade_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('collections_trade_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('collections_trade_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('collections_trade_owner','TABLE','dojo.xp_trade','SELECT','subject,trade_pk'),
('collections_trade_owner','TABLE','dojo.tcdb_trade','SELECT','id,trade_id,trade_partner_id'),
('collections_trade_owner','TABLE','dojo.xp_milestone','SELECT','event,subject,side'),
('collections_trade_owner','TABLE','dojo.xp_milestone','INSERT','event,subject,day,side'),
('collections_trade_owner','TABLE','dojo.xp_lot','SELECT','id'),
('collections_trade_owner','TABLE','dojo.xp_lot','INSERT','receipt,lot_key,quantity'),
('collections_trade_owner','TABLE','dojo.xp_processing','SELECT','event,action'),
('collections_trade_owner','TABLE','dojo.xp_processing','INSERT','event,subject,day,action,notes,related'),
('experiences_listen_owner','SCHEMA','dojo','USAGE',''),
('experiences_listen_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_listen_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_listen_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_listen_owner','FUNCTION','dojo.xp_listen_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_listen_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_listen_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_listen_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_listen_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_listen_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_listen_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_listen_owner','TABLE','dojo.xp_listen_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_listen_owner','TABLE','dojo.xp_listen_receipt','INSERT','request_id,digest,response'),
('experiences_listen_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at,canonical,display_name'),
('experiences_listen_owner','TABLE','dojo.xp_subject','INSERT','id,kind,canonical,display_name'),
('experiences_listen_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_listen_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_listen_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_listen_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_listen_owner','TABLE','dojo.xp_opinion','SELECT','id,subject,kind,event,reviewer'),
('experiences_listen_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_listen_owner','TABLE','dojo.xp_revision','SELECT','opinion,revision,effective_on,score,verdict,assessment'),
('experiences_listen_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version,assessment'),
('experiences_listen_owner','TABLE','dojo.xp_answer','SELECT','opinion,revision,code,value'),
('experiences_listen_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_listen_owner','TABLE','dojo.xp_recording','SELECT','subject,artist,release_key,edition'),
('experiences_listen_owner','TABLE','dojo.xp_recording','INSERT','subject,artist,release_key,edition'),
('experiences_listen_owner','TABLE','dojo.xp_subject_tag','SELECT','subject,tag_id'),
('experiences_listen_owner','TABLE','dojo.xp_subject_tag','INSERT','subject,tag_id'),
('experiences_listen_owner','TABLE','dojo.xp_listen','SELECT','event,subject,day,medium'),
('experiences_listen_owner','TABLE','dojo.xp_listen','INSERT','event,subject,day,medium'),
('experiences_antique_owner','SCHEMA','dojo','USAGE',''),
('experiences_antique_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_antique_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_antique_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_antique_owner','FUNCTION','dojo.xp_antique_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_antique_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_antique_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_antique_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_antique_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_antique_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_antique_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_antique_owner','TABLE','dojo.xp_antique_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_antique_owner','TABLE','dojo.xp_antique_receipt','INSERT','request_id,digest,response'),
('experiences_antique_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_antique_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_antique_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop,withdrawn_at'),
('experiences_antique_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_antique_owner','TABLE','dojo.xp_event','UPDATE','id'),
('experiences_antique_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_antique_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('experiences_antique_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_antique_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version'),
('experiences_antique_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_antique_owner','TABLE','dojo.xp_shopping','SELECT','event,subject,day,specialty,purchased'),
('experiences_antique_owner','TABLE','dojo.xp_shopping','INSERT','event,subject,day,specialty,purchased'),
('experiences_antique_owner','TABLE','dojo.xp_booth','INSERT','visit,label'),
('experiences_antique_owner','TABLE','dojo.xp_find','SELECT','visit,line,title,booth,acquired,price,currency'),
('experiences_antique_owner','TABLE','dojo.xp_find','INSERT','visit,line,title,issue,condition,acquired,booth,specialty,price,currency'),
('experiences_antique_owner','TABLE','dojo.xp_find','UPDATE','line'),
('experiences_antique_owner','TABLE','dojo.xp_find_link','SELECT','visit,line,linked_on,related,gallery'),
('experiences_antique_owner','TABLE','dojo.xp_find_link','INSERT','visit,line,linked_on,related,gallery')
), expected AS (
 SELECT who::regrole::oid grantee, kind,
 CASE kind WHEN 'SCHEMA' THEN to_regnamespace(obj)::oid
 WHEN 'FUNCTION' THEN to_regprocedure(obj)::oid ELSE to_regclass(obj)::oid END target,
 priv, field, 'tullyelly_admin'::regrole::oid grantor,false is_grantable
 FROM requested CROSS JOIN LATERAL unnest(string_to_array(coalesce(nullif(cols,''),'-'),',')) fields(field)
)
SELECT jsonb_agg(jsonb_build_array(ns.nspname,c.relname,t.tgname,t.tgtype,t.tgenabled,t.tgattr::text, t.tgqual::text,fn.nspname,p.proname,p.prosecdef,
 pg_get_userbyid(p.proowner),encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')) ORDER BY ns.nspname,c.relname,t.tgname)
 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_proc p ON p.oid=t.tgfoid
 JOIN pg_namespace ns ON ns.oid=c.relnamespace JOIN pg_namespace fn ON fn.oid=p.pronamespace
 WHERE NOT t.tgisinternal AND t.tgrelid IN (SELECT target FROM expected WHERE kind='TABLE')) IS DISTINCT FROM '[["collections_private", "enrollment", "drain_group", 19, "O", "", null, "collections_private", "drain_v1", false, "tullyelly_admin", "af29ce2c39bda6fc15b074874d2e1aba8a618e553335656842b9f686cc0c8472"], ["collections_private", "operation", "drain_operation", 19, "O", "", null, "collections_private", "drain_v1", false, "tullyelly_admin", "af29ce2c39bda6fc15b074874d2e1aba8a618e553335656842b9f686cc0c8472"], ["dojo", "card_category_snapshot", "trg_audit_card_category_snapshot", 23, "O", "", null, "dojo", "audit_stamp_generic", false, "tullyelly_admin", "a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"], ["dojo", "clan_tcdb_snapshot", "trg_audit_clan_tcdb_snapshot", 23, "O", "", null, "dojo", "audit_stamp_generic", false, "tullyelly_admin", "a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"], ["dojo", "clan_tcdb_snapshot", "trg_refresh_clan_tcdb_rankings_after_snapshot_row_write", 29, "O", "", null, "dojo", "refresh_clan_tcdb_rankings_after_snapshot_write", true, "tullyelly_admin", "105975c3f3f9abeddf7a52383ae404d690e8271766592b02ad9d0d0d6c07bdc5"], ["dojo", "clan_tcdb_snapshot", "trg_refresh_clan_tcdb_rankings_after_snapshot_truncate", 32, "O", "", null, "dojo", "refresh_clan_tcdb_rankings_after_snapshot_write", true, "tullyelly_admin", "105975c3f3f9abeddf7a52383ae404d690e8271766592b02ad9d0d0d6c07bdc5"], ["dojo", "homie_tcdb_snapshot", "trg_audit_homie_tcdb_snapshot", 23, "O", "", null, "dojo", "audit_stamp_generic", false, "tullyelly_admin", "a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"], ["dojo", "homie_tcdb_snapshot", "trg_refresh_homie_tcdb_rankings_after_snapshot_row_write", 29, "O", "", null, "dojo", "refresh_homie_tcdb_rankings_after_snapshot_write", true, "tullyelly_admin", "369d722b0cdc044c73fbef31e512392c713b84275f5d85a696c4824099c2571a"], ["dojo", "homie_tcdb_snapshot", "trg_refresh_homie_tcdb_rankings_after_snapshot_truncate", 32, "O", "", null, "dojo", "refresh_homie_tcdb_rankings_after_snapshot_write", true, "tullyelly_admin", "369d722b0cdc044c73fbef31e512392c713b84275f5d85a696c4824099c2571a"], ["dojo", "set_collector_header", "trg_audit_set_collector_header", 23, "O", "", null, "dojo", "audit_stamp_generic", false, "tullyelly_admin", "a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"], ["dojo", "set_collector_header", "trg_validate_set_collector_header_counts", 23, "O", "", null, "dojo", "validate_set_collector_progress", false, "tullyelly_admin", "6e1e7ee5d9b92a32fb1e7e25f7a1674954783834340351ef2af86c3d3a09274b"], ["dojo", "set_collector_snapshot", "trg_audit_set_collector_snapshot", 23, "O", "", null, "dojo", "audit_stamp_generic", false, "tullyelly_admin", "a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"], ["dojo", "set_collector_snapshot", "trg_validate_set_collector_snapshot_counts", 23, "O", "", null, "dojo", "validate_set_collector_progress", false, "tullyelly_admin", "6e1e7ee5d9b92a32fb1e7e25f7a1674954783834340351ef2af86c3d3a09274b"], ["dojo", "tcdb_trade", "trg_audit_tcdb_trade", 23, "O", "", null, "dojo", "audit_stamp_generic", false, "tullyelly_admin", "a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"], ["experiences_private", "enrollment", "drain_group", 19, "O", "", null, "experiences_private", "drain_v1", false, "tullyelly_admin", "c58b5250f0923fbf32a4458e65dc3b09ae1ebef4022c236ed483c9f640d271c5"], ["experiences_private", "operation", "drain_operation", 19, "O", "", null, "experiences_private", "drain_v1", false, "tullyelly_admin", "c58b5250f0923fbf32a4458e65dc3b09ae1ebef4022c236ed483c9f640d271c5"]]'::jsonb
 OR pg_get_serial_sequence('dojo.set_collector_snapshot','id')::regclass IS DISTINCT FROM 'dojo.set_collector_snapshot_id_seq'::regclass)),
(18,(EXISTS(WITH requested(who,kind,obj,priv,cols) AS (VALUES
('collections_link_owner','SCHEMA','dojo','USAGE',''),
('collections_link_owner','SCHEMA','collections_private','USAGE',''),
('collections_link_owner','SCHEMA','collections_api','USAGE',''),
('collections_link_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_link_owner','FUNCTION','dojo.xp_link_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_link_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_link_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_link_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_link_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_link_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_link_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_link_owner','TABLE','dojo.xp_link_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_link_owner','TABLE','dojo.xp_link_receipt','INSERT','request_id,digest,response'),
('collections_link_owner','TABLE','dojo.set_collector_snapshot','SELECT','id,set_collector_header_id,cards_owned,snapshot_date'),
('collections_link_owner','TABLE','dojo.set_collector_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_set_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_set_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.homie_tcdb_snapshot','SELECT','id,homie_id,card_count,ranking_at'),
('collections_link_owner','TABLE','dojo.homie_tcdb_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_homie_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_homie_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.clan_tcdb_snapshot','SELECT','id,clan_id,card_count,ranking_at,sport'),
('collections_link_owner','TABLE','dojo.clan_tcdb_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_clan_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_clan_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.card_category_snapshot','SELECT','id,category_id,card_count,measured_on'),
('collections_link_owner','TABLE','dojo.card_category_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_category_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_category_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.xp_lot','SELECT','id,external_day,quantity,visit,receipt,lot_key'),
('collections_link_owner','TABLE','dojo.xp_lot','INSERT','lot_key,external_kind,external_day'),
('collections_link_owner','TABLE','dojo.xp_lot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_event','SELECT','id,occurred_on,withdrawn_at'),
('collections_link_owner','TABLE','dojo.xp_batch','SELECT','id,lot,sorted_on,ordinal,assigned'),
('collections_link_owner','TABLE','dojo.xp_batch','INSERT','lot,sorted_on,ordinal,assigned,sorting_confirmed'),
('collections_sets_owner','SCHEMA','dojo','USAGE',''),
('collections_sets_owner','SCHEMA','collections_private','USAGE',''),
('collections_sets_owner','SCHEMA','collections_api','USAGE',''),
('collections_sets_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_sets_owner','FUNCTION','dojo.xp_sets_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_sets_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_sets_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_sets_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_sets_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_sets_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_sets_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_sets_owner','TABLE','dojo.xp_sets_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_sets_owner','TABLE','dojo.xp_sets_receipt','INSERT','request_id,digest,response'),
('collections_sets_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('collections_sets_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('collections_sets_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('collections_sets_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('collections_sets_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('collections_sets_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('collections_sets_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('collections_sets_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score'),
('collections_sets_owner','TABLE','dojo.xp_card_set','SELECT','subject,header'),
('collections_sets_owner','TABLE','dojo.set_collector_header','SELECT','id,total_cards,set_slug'),
('collections_sets_owner','TABLE','dojo.set_collector_header','UPDATE','id'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','SELECT','id,set_collector_header_id,cards_owned,snapshot_date'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','INSERT','set_collector_header_id,snapshot_date,cards_owned,created_by'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','UPDATE','cards_owned,updated_at,updated_by'),
('collections_sets_owner','SEQUENCE','dojo.set_collector_snapshot_id_seq','USAGE',''),
('collections_sets_owner','TABLE','dojo.xp_set_allocation','SELECT','snapshot'),
('collections_sets_owner','TABLE','dojo.xp_set_change','SELECT','event,snapshot,previous_count,owned'),
('collections_sets_owner','TABLE','dojo.xp_set_change','INSERT','event,snapshot,previous_count,owned,reason'),
('experiences_meal_owner','SCHEMA','dojo','USAGE',''),
('experiences_meal_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_meal_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_meal_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_meal_owner','FUNCTION','dojo.xp_meal_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_meal_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_meal_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_meal_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_meal_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_meal_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_meal_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_meal_owner','TABLE','dojo.xp_meal_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_meal_owner','TABLE','dojo.xp_meal_receipt','INSERT','request_id,digest,response'),
('experiences_meal_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_meal_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_meal_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_meal_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_meal_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_meal_owner','TABLE','dojo.xp_reviewer','INSERT','id,identity_kind,label'),
('experiences_meal_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('experiences_meal_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_meal_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version'),
('experiences_meal_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_meal_owner','TABLE','dojo.xp_meal','SELECT','event,subject,day'),
('experiences_meal_owner','TABLE','dojo.xp_meal','INSERT','event,subject,day,meal_type,cuisine_style,price_range,occasion'),
('experiences_meal_owner','TABLE','dojo.xp_diner','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_diner','INSERT','meal,reviewer'),
('experiences_meal_owner','TABLE','dojo.xp_dish','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_dish','INSERT','meal,line,dish,order_again'),
('experiences_meal_owner','TABLE','dojo.xp_meal_photo','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_meal_photo','INSERT','meal,asset'),
('experiences_play_owner','SCHEMA','dojo','USAGE',''),
('experiences_play_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_play_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_play_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_play_owner','FUNCTION','dojo.xp_play_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_play_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_play_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_play_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_play_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_play_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_play_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_play_owner','TABLE','dojo.xp_play_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_play_owner','TABLE','dojo.xp_play_receipt','INSERT','request_id,digest,response'),
('experiences_play_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_play_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_play_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_play_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_play_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_play_owner','TABLE','dojo.xp_reviewer','INSERT','id,identity_kind,label'),
('experiences_play_owner','TABLE','dojo.xp_opinion','SELECT','id,subject,kind,event,reviewer'),
('experiences_play_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,reviewer'),
('experiences_play_owner','TABLE','dojo.xp_opinion','UPDATE','id'),
('experiences_play_owner','TABLE','dojo.xp_revision','SELECT','opinion,revision,effective_on,score,verdict'),
('experiences_play_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version,reason'),
('experiences_play_owner','TABLE','dojo.xp_answer','SELECT','opinion,revision,code,value'),
('experiences_play_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_play_owner','TABLE','dojo.xp_game','SELECT','subject'),
('experiences_play_owner','TABLE','dojo.xp_run','SELECT','id,run_key'),
('experiences_play_owner','TABLE','dojo.xp_run','INSERT','game,run_key'),
('experiences_play_owner','TABLE','dojo.xp_play','SELECT','event,subject,day,run,progress,minutes,platform,achievement,completed'),
('experiences_play_owner','TABLE','dojo.xp_play','INSERT','event,subject,day,run,progress,minutes,platform,achievement,completed'),
('experiences_play_owner','TABLE','dojo.xp_play_companion','SELECT','event,label'),
('experiences_play_owner','TABLE','dojo.xp_play_companion','INSERT','event,label'),
('collections_trade_owner','SCHEMA','dojo','USAGE',''),
('collections_trade_owner','SCHEMA','collections_private','USAGE',''),
('collections_trade_owner','SCHEMA','collections_api','USAGE',''),
('collections_trade_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_trade_owner','FUNCTION','dojo.xp_trade_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_trade_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_trade_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_trade_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_trade_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_trade_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_trade_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_trade_owner','TABLE','dojo.xp_trade_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_trade_owner','TABLE','dojo.xp_trade_receipt','INSERT','request_id,digest,response'),
('collections_trade_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('collections_trade_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('collections_trade_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('collections_trade_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('collections_trade_owner','TABLE','dojo.xp_trade','SELECT','subject,trade_pk'),
('collections_trade_owner','TABLE','dojo.tcdb_trade','SELECT','id,trade_id,trade_partner_id'),
('collections_trade_owner','TABLE','dojo.xp_milestone','SELECT','event,subject,side'),
('collections_trade_owner','TABLE','dojo.xp_milestone','INSERT','event,subject,day,side'),
('collections_trade_owner','TABLE','dojo.xp_lot','SELECT','id'),
('collections_trade_owner','TABLE','dojo.xp_lot','INSERT','receipt,lot_key,quantity'),
('collections_trade_owner','TABLE','dojo.xp_processing','SELECT','event,action'),
('collections_trade_owner','TABLE','dojo.xp_processing','INSERT','event,subject,day,action,notes,related'),
('experiences_listen_owner','SCHEMA','dojo','USAGE',''),
('experiences_listen_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_listen_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_listen_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_listen_owner','FUNCTION','dojo.xp_listen_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_listen_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_listen_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_listen_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_listen_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_listen_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_listen_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_listen_owner','TABLE','dojo.xp_listen_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_listen_owner','TABLE','dojo.xp_listen_receipt','INSERT','request_id,digest,response'),
('experiences_listen_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at,canonical,display_name'),
('experiences_listen_owner','TABLE','dojo.xp_subject','INSERT','id,kind,canonical,display_name'),
('experiences_listen_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_listen_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_listen_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_listen_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_listen_owner','TABLE','dojo.xp_opinion','SELECT','id,subject,kind,event,reviewer'),
('experiences_listen_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_listen_owner','TABLE','dojo.xp_revision','SELECT','opinion,revision,effective_on,score,verdict,assessment'),
('experiences_listen_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version,assessment'),
('experiences_listen_owner','TABLE','dojo.xp_answer','SELECT','opinion,revision,code,value'),
('experiences_listen_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_listen_owner','TABLE','dojo.xp_recording','SELECT','subject,artist,release_key,edition'),
('experiences_listen_owner','TABLE','dojo.xp_recording','INSERT','subject,artist,release_key,edition'),
('experiences_listen_owner','TABLE','dojo.xp_subject_tag','SELECT','subject,tag_id'),
('experiences_listen_owner','TABLE','dojo.xp_subject_tag','INSERT','subject,tag_id'),
('experiences_listen_owner','TABLE','dojo.xp_listen','SELECT','event,subject,day,medium'),
('experiences_listen_owner','TABLE','dojo.xp_listen','INSERT','event,subject,day,medium'),
('experiences_antique_owner','SCHEMA','dojo','USAGE',''),
('experiences_antique_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_antique_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_antique_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_antique_owner','FUNCTION','dojo.xp_antique_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_antique_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_antique_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_antique_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_antique_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_antique_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_antique_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_antique_owner','TABLE','dojo.xp_antique_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_antique_owner','TABLE','dojo.xp_antique_receipt','INSERT','request_id,digest,response'),
('experiences_antique_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_antique_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_antique_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop,withdrawn_at'),
('experiences_antique_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_antique_owner','TABLE','dojo.xp_event','UPDATE','id'),
('experiences_antique_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_antique_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('experiences_antique_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_antique_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version'),
('experiences_antique_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_antique_owner','TABLE','dojo.xp_shopping','SELECT','event,subject,day,specialty,purchased'),
('experiences_antique_owner','TABLE','dojo.xp_shopping','INSERT','event,subject,day,specialty,purchased'),
('experiences_antique_owner','TABLE','dojo.xp_booth','INSERT','visit,label'),
('experiences_antique_owner','TABLE','dojo.xp_find','SELECT','visit,line,title,booth,acquired,price,currency'),
('experiences_antique_owner','TABLE','dojo.xp_find','INSERT','visit,line,title,issue,condition,acquired,booth,specialty,price,currency'),
('experiences_antique_owner','TABLE','dojo.xp_find','UPDATE','line'),
('experiences_antique_owner','TABLE','dojo.xp_find_link','SELECT','visit,line,linked_on,related,gallery'),
('experiences_antique_owner','TABLE','dojo.xp_find_link','INSERT','visit,line,linked_on,related,gallery')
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
 SELECT FROM differences))),
(19,(EXISTS(SELECT FROM unnest(ARRAY['experiences_meal_owner','experiences_antique_owner','experiences_play_owner','experiences_listen_owner','collections_trade_owner','collections_sets_owner','collections_link_owner',CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'collections_runtime_dev' ELSE 'collections_runtime_prod' END]) u(principal_name)
 LEFT JOIN (SELECT oid principal_id,rolname,rolconfig FROM pg_roles) r ON r.rolname=u.principal_name
 WHERE principal_id IS NULL OR rolconfig IS NOT NULL OR (NOT EXISTS(SELECT FROM pg_auth_members WHERE roleid=principal_id AND member='tullyelly_admin'::regrole
    AND grantor='cloud_admin'::regrole AND admin_option AND NOT inherit_option AND NOT set_option)
  OR EXISTS(SELECT FROM pg_auth_members WHERE member=principal_id OR (roleid=principal_id AND
   (member<>'tullyelly_admin'::regrole OR grantor<>'cloud_admin'::regrole OR inherit_option OR set_option)))
  OR EXISTS(SELECT FROM pg_db_role_setting WHERE setrole=principal_id)
  OR EXISTS(SELECT FROM pg_database d CROSS JOIN LATERAL aclexplode(d.datacl) a WHERE a.grantee=principal_id)
  OR (principal_name NOT IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner') AND (
EXISTS(SELECT FROM pg_namespace n CROSS JOIN LATERAL aclexplode(n.nspacl) a WHERE a.grantee=principal_id)
  OR EXISTS(SELECT FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a WHERE a.grantee=principal_id)
  OR EXISTS(SELECT FROM pg_attribute t CROSS JOIN LATERAL aclexplode(t.attacl) a WHERE t.attacl IS NOT NULL AND a.grantee=principal_id)
  OR EXISTS(SELECT FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) a WHERE a.grantee=principal_id AND p.proowner<>principal_id)))) OR ((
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
 WHERE n.nspname IN ('dojo','auth')) IS DISTINCT FROM (CASE principal_name
 WHEN 'collections_link_owner' THEN '67a9f5187fc4a9ec5afafe7905e0e174bd1a9e339d85de0b9dc86f45a6b366cf'
 WHEN 'collections_sets_owner' THEN 'cde1daeaf32dec5d556823662e77b35acc15b252c8da2266468f66209e230d41'
 WHEN 'experiences_meal_owner' THEN 'c7b763a0196796e798c072ef398755d6b2b0b71d5b196d02f2433c21100062cc'
 WHEN 'experiences_play_owner' THEN 'be1c460149b463c463dad62b523fface7ab10e7c3a0f8f0349ffc265dd367998'
 WHEN 'collections_trade_owner' THEN 'ef1f46cbf1e3a9ebacf4bdf4b110b58a36568bf86e6a96b845ba92649bc95345'
 WHEN 'experiences_listen_owner' THEN '16d24de30c6a12ba2b8e276e02bb119e896bf8d8219f4c8b878a131a917b59ef'
 WHEN 'experiences_antique_owner' THEN '216e0891139f3b29ea2e4dbef9350b52002910ef73f1bd8f4623670156e8c490'
 ELSE '6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30' END))))),
(20,(NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename='141_group_owner_rights.sql'
 AND checksum='4363a20318bec6f30fb93930a3942cc8905957b44b7a29c0f97ed16454bf57d4' AND status='applied' AND checksum_algorithm='sha256' AND applied_at IS NOT NULL AND error_message IS NULL))))
 SELECT current_database() db,current_setting('neon.branch_id') branch,count(*) checks,
 array_agg(idx ORDER BY idx) FILTER(WHERE failed IS NOT FALSE) failures FROM checks),
 target AS (SELECT (CASE current_setting('neon.branch_id',true)
 WHEN 'br-crimson-fog-ae22ws22' THEN 'experiences_runtime_dev'
 WHEN 'br-withered-snow-aea0yck6' THEN 'experiences_runtime_prod' END)::name client),
 methods(sig,owner_name,hash) AS (VALUES ('experiences_api.lcs_commit_v1(uuid, text)','experiences_lcs_owner','aea33bba9e015a24465a2d304135d044485a8c674420a198ca782e18d9fc4346'),
('experiences_api.lcs_read_v1(uuid, jsonb)','experiences_lcs_owner','e759bc86159b59e1b3ca1d5791eaa971d9005366653ea8b160540ae41efac4ec'),
('experiences_api.lcs_ready_v1()','experiences_lcs_owner','d5728ca7b2b0203b2ff75305fd9bcf1acbc29349bc8bbdb62cfa6c2378216203'),
('experiences_api.lcs_save_v1(uuid, jsonb, text)','experiences_lcs_owner','5ce3d5e1046654ca2d3b73bb483b6bce3bdedb696bacc9c1031213c82ae731df'),
('experiences_api.postal_commit_v1(uuid, text)','experiences_postal_owner','d1413e511dda53575be99d7fc43892c29056f8b80039f983bf610f2d12898b09'),
('experiences_api.postal_read_v1(uuid, jsonb)','experiences_postal_owner','3e7539cd6037d75d0592de8b30b6c22b6b9efc09d044589b0bbc4ca7564352f1'),
('experiences_api.postal_ready_v1()','experiences_postal_owner','a3f92fd7e8021a199972d7d820e1d8c5702096fb9885c0ce36585f883c01a758'),
('experiences_api.postal_save_v1(uuid, jsonb, text)','experiences_postal_owner','964a8f355582d15012a1bf6f2f20d651771c10c8eae649f971c43fe6c0709570')),
 checks AS (
 SELECT prior.branch,prior.db,prior.failures AS prior_failures,
 prior.checks=20 AND prior.failures IS NULL AND prior.db='tullyelly_db' AND client IS NOT NULL AS history_ok,
 NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '142%') AS ledger_ok,
 EXISTS(SELECT FROM (SELECT current_setting('neon.branch_id') branch, (
WITH subject AS (SELECT (select login from experiences_private.enrollment)::name AS login),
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
FROM functions,databases,schemas,relations) native,(
WITH subject AS (SELECT 'experiences_lcs_owner'::name AS login),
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
FROM functions,databases,schemas,relations) lcs_native,(SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('experiences_lcs_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='experiences_lcs_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) lcs,(
WITH subject AS (SELECT 'experiences_postal_owner'::name AS login),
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
FROM functions,databases,schemas,relations) postal_native,(SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('experiences_postal_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='experiences_postal_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) postal) pins
 WHERE native='793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319'
 AND native=lcs_native AND native=postal_native
 AND lcs='448859b6a7b2588ab01b413b0cb24d238ced3fc1251643b96895ce6b934acc6f'
 AND postal='b58c11e129747c0d1f2e7f20595aa1490c854821251e28ea0085b98b3253a5e1') AS dependencies_ok,
 EXISTS(SELECT FROM pg_constraint WHERE conrelid='experiences_private.enrollment'::regclass
 AND conname='enrollment_check1' AND convalidated AND pg_get_constraintdef(oid)=$binding$CHECK (((NOT enabled) OR ((branch_id = 'br-crimson-fog-ae22ws22'::text) AND (login = 'experiences_runtime_dev'::name))))$binding$) AS binding_ok,
 EXISTS(SELECT FROM experiences_private.enrollment e JOIN pg_roles r ON r.rolname=e.login
 WHERE e.login=client AND e.actor='3139edc3-2957-4804-aabc-814070eab5d2' AND NOT e.enabled AND r.rolconnlimit=2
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
 OR has_function_privilege(client,p.oid,'EXECUTE') IS DISTINCT FROM true) AS pilot_ok,
 NOT EXISTS(SELECT FROM pg_proc p CROSS JOIN pg_roles r
 WHERE p.pronamespace IN ('experiences_api'::regnamespace,'collections_api'::regnamespace)
 AND r.rolname ~ '^(experiences|collections)_runtime_(dev|prod)$'
 AND has_function_privilege(r.oid,p.oid,'EXECUTE') IS DISTINCT FROM
 (true AND r.rolname=client AND p.oid IN (SELECT to_regprocedure(sig) FROM methods)))
 AND has_schema_privilege(client,'experiences_api','USAGE') IS NOT DISTINCT FROM true
 AND NOT has_schema_privilege(client,'experiences_api','CREATE')
 AND NOT has_schema_privilege(client,'experiences_api','USAGE WITH GRANT OPTION') AS scope_ok,
 (SELECT count(*)=2 AND bool_and(p.proowner='tullyelly_admin'::regrole AND NOT p.prosecdef
 AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND p.proacl IS NOT NULL
 AND NOT EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner
 AND (p.proname<>'guard_v1' OR a.grantee NOT IN ('experiences_lcs_owner'::regrole,'experiences_postal_owner'::regrole) OR a.is_grantable))
 AND CASE WHEN p.proname='guard_v1' THEN
 has_function_privilege('experiences_lcs_owner',p.oid,'EXECUTE')
 AND has_function_privilege('experiences_postal_owner',p.oid,'EXECUTE')
 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('53ddb32996c718f30f930567961d52e854dcac5564e6bb376e05afdfdb53dc62')
 ELSE encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('c58b5250f0923fbf32a4458e65dc3b09ae1ebef4022c236ed483c9f640d271c5') END)
 FROM pg_proc p WHERE p.oid IN ('experiences_private.guard_v1(text,boolean)'::regprocedure,
 'experiences_private.drain_v1()'::regprocedure)) AS guards_ok
 FROM prior CROSS JOIN target)
SELECT * FROM checks) validation;
 IF result.history_ok IS NOT TRUE OR result.ledger_ok IS NOT TRUE
 OR result.dependencies_ok IS NOT TRUE OR result.binding_ok IS NOT TRUE
 OR result.enrollment_ok IS NOT TRUE OR result.membership_ok IS NOT TRUE
 OR result.pilot_ok IS NOT TRUE OR result.scope_ok IS NOT TRUE OR result.guards_ok IS NOT TRUE
 THEN RAISE EXCEPTION '142 preconditions failed: %',row_to_json(result); END IF;
END $verify$;

GRANT experiences_lcs_owner,experiences_postal_owner TO tullyelly_admin WITH INHERIT TRUE, SET FALSE GRANTED BY tullyelly_admin;
DO $close$
DECLARE client name := CASE current_setting('neon.branch_id',true)
 WHEN 'br-crimson-fog-ae22ws22' THEN 'experiences_runtime_dev'
 WHEN 'br-withered-snow-aea0yck6' THEN 'experiences_runtime_prod' END;
BEGIN
 EXECUTE format('REVOKE EXECUTE ON FUNCTION experiences_api.lcs_commit_v1(uuid, text),experiences_api.lcs_read_v1(uuid, jsonb),experiences_api.lcs_ready_v1(),experiences_api.lcs_save_v1(uuid, jsonb, text),experiences_api.postal_commit_v1(uuid, text),experiences_api.postal_read_v1(uuid, jsonb),experiences_api.postal_ready_v1(),experiences_api.postal_save_v1(uuid, jsonb, text) FROM %I',client);
 EXECUTE format('REVOKE USAGE ON SCHEMA experiences_api FROM %I',client);
END $close$;
REVOKE experiences_lcs_owner,experiences_postal_owner FROM tullyelly_admin GRANTED BY tullyelly_admin;
ALTER TABLE experiences_private.enrollment DROP CONSTRAINT enrollment_check1,
 ADD CONSTRAINT enrollment_target_v1 CHECK (
 (branch_id='br-crimson-fog-ae22ws22' AND login='experiences_runtime_dev')
 OR (branch_id='br-withered-snow-aea0yck6' AND login='experiences_runtime_prod'));
CREATE OR REPLACE FUNCTION experiences_private.drain_v1() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $body$
DECLARE expected_login name := CASE current_setting('neon.branch_id',true)
 WHEN 'br-crimson-fog-ae22ws22' THEN 'experiences_runtime_dev'
 WHEN 'br-withered-snow-aea0yck6' THEN 'experiences_runtime_prod' END;
BEGIN
 IF NEW.enabled THEN
  PERFORM pg_stat_clear_snapshot();
  IF current_database()<>'tullyelly_db' OR expected_login IS NULL OR OLD.enabled
  OR EXISTS(SELECT FROM pg_stat_activity WHERE usename IN ('experiences_runtime_dev','experiences_runtime_prod'))
  THEN RAISE EXCEPTION 'Stop and drain Experiences before enabling'; END IF;
  IF TG_TABLE_NAME='enrollment' THEN
   IF NEW.login IS DISTINCT FROM expected_login OR NEW.branch_id IS DISTINCT FROM current_setting('neon.branch_id')
   OR NEW.actor IS DISTINCT FROM '3139edc3-2957-4804-aabc-814070eab5d2'::uuid
   THEN RAISE EXCEPTION 'Invalid Experiences enrollment'; END IF;
  ELSIF TG_TABLE_NAME='operation' THEN
   IF NOT EXISTS(SELECT FROM experiences_private.enrollment e WHERE e.singleton AND e.enabled
    AND e.login=expected_login AND e.branch_id=current_setting('neon.branch_id')
    AND e.actor='3139edc3-2957-4804-aabc-814070eab5d2' AND NEW.approved_at BETWEEN e.issued_at AND clock_timestamp()
    AND e.expires_at>clock_timestamp())
   THEN RAISE EXCEPTION 'Require active Experiences enrollment before operation approval'; END IF;
  ELSE RAISE EXCEPTION 'Wrong drain trigger target';
  END IF;
 END IF;
 RETURN NEW;
END;
$body$;
CREATE OR REPLACE FUNCTION experiences_private.guard_v1(op text,writing boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $body$
DECLARE token uuid;
BEGIN
 IF current_database()<>'tullyelly_db' OR session_user IS DISTINCT FROM (CASE current_setting('neon.branch_id',true)
 WHEN 'br-crimson-fog-ae22ws22' THEN 'experiences_runtime_dev'
 WHEN 'br-withered-snow-aea0yck6' THEN 'experiences_runtime_prod' END)::name
 OR op IS NULL OR writing IS NULL
 OR current_setting('transaction_isolation')<>'read committed'
 OR (current_user,op) NOT IN (('experiences_lcs_owner','card.lcs.save.v1'),('experiences_postal_owner','experience.postal.save.v1'))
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
DO $verify$
DECLARE result record;
BEGIN
 PERFORM pg_stat_clear_snapshot();
 SELECT * INTO STRICT result FROM (WITH prior AS (WITH checks(idx,failed) AS (VALUES (1,(EXISTS(WITH expected(filename,checksum) AS (VALUES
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
('139_experience_catchup.sql','387cdbd166abe7885737ed37553e8e4b9fa508d53a6887335aa4fce8c8a89c7c'),
('140_grouped_capture.sql','81e07600e9bdda85289502f6ca6965101a58b0f731c7fce7d28b248b245e49c0')
 ), actual AS (SELECT * FROM dojo.schema_migration WHERE substring(filename from '^[0-9]+')::numeric>=111
 AND filename NOT IN ('141_group_owner_rights.sql','142_group_branch_binding.sql'))
 SELECT FROM expected e FULL JOIN actual a USING(filename)
 WHERE a.filename IS NULL OR e.filename IS NULL OR a.checksum IS DISTINCT FROM e.checksum
 OR a.checksum_algorithm IS DISTINCT FROM 'sha256' OR a.status IS DISTINCT FROM 'applied'
 OR a.applied_at IS NULL OR a.error_message IS NOT NULL))),
(2,((SELECT count(*) FROM experiences_private.enrollment)<>1
 OR NOT EXISTS(SELECT FROM experiences_private.enrollment WHERE singleton AND NOT enabled
 AND branch_id=current_setting('neon.branch_id') AND login=CASE branch_id WHEN 'br-crimson-fog-ae22ws22'
 THEN 'experiences_runtime_dev' ELSE 'experiences_runtime_prod' END)

 OR EXISTS(SELECT FROM experiences_private.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL)
 OR EXISTS(SELECT FROM experiences_private.audit)
 OR EXISTS(SELECT FROM pg_stat_activity WHERE usename IN ('experiences_runtime_dev','experiences_runtime_prod','collections_runtime_dev','collections_runtime_prod')))),
(3,(EXISTS(WITH expected(sig,hash,crlf) AS (VALUES
('dojo.xp_meal_save_v1(uuid,jsonb,text)','1fce9df2fd574765e9375ac733a8da078d8c39ced36e9f1067b8c438e3669654','8d24882d720001e2c6b3a9dd0bc8d27da652f286fc2585b158a560587bbca98b'),('dojo.xp_antique_save_v1(uuid,jsonb,text)','0c7f1b03a0081f75194b8af755e76889abd54f023393622f029f78861271cc05','d104154d2df9f3224935c901ba7b8bc1070d6ed264f0e0e841175090b10f0516'),('dojo.xp_play_save_v1(uuid,jsonb,text)','bf51f452736c5b32bce369c52c29c0a1d24ef76e7a22ff37533fd760f049a7b4','9e39ee26e9d98739f1ed0386989b6da02c8a4a30bd2eb6748592fae76dfcb9b6'),('dojo.xp_listen_save_v1(uuid,jsonb,text)','ec6f519cca52a9fcf5f23182042e9b66d0f58f401e2bb399e328c0d72b4a8140','330a9317ff83e587bee5763a057491a549055a8802531a22eeb5b1462064465f'),('dojo.xp_trade_save_v1(uuid,jsonb,text)','400c14523a668d3930afe3a4ffb63a60f76306241ddba184ac80ab254c619964','a01b921728f4c9347163d013ab5ac9021b6fc2ecc65d191a25ab4d76c7758032'),('dojo.xp_sets_save_v1(uuid,jsonb,text)','d57fd8fee5739158d3748950fa3718ecd7d7c415a4f5168ca96e7a315185323c','fe96c80b34048ed67ec1787ae4332d3c69ec4ebedf00f8d7f3bb3c3d82740e8a'),('dojo.xp_link_save_v1(uuid,jsonb,text)','4c046e51b4285517a1f3c3f2b2762c753ad19a2bcbf04ca46609b035ed445bf1','79509a781b957c72cf7e84465fe0f9c04bd00bd2bf6dfd4bd5bb053f3e4ca0bd'))
 SELECT FROM expected e LEFT JOIN pg_proc p ON p.oid=to_regprocedure(sig)
 WHERE p.oid IS NULL OR p.proowner<>'tullyelly_admin'::regrole OR p.prosecdef OR p.prokind<>'f'
 OR p.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, pg_temp']
 OR encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') NOT IN (hash,crlf)
 OR p.proacl IS NULL OR EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner')))))),
(4,((SELECT count(*) FROM experiences_private.operation)<>6
 OR EXISTS(SELECT FROM experiences_private.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL
 OR operation NOT IN ('experience.meal.save.v1','experience.antique.save.v1','experience.play.save.v1','experience.listen.save.v1','card.lcs.save.v1','experience.postal.save.v1'))
 OR EXISTS(SELECT FROM experiences_private.result_audit))),
(5,(EXISTS(SELECT FROM dojo.xp_meal_receipt))),
(6,(EXISTS(SELECT FROM dojo.xp_antique_receipt))),
(7,(EXISTS(SELECT FROM dojo.xp_play_receipt))),
(8,(EXISTS(SELECT FROM dojo.xp_listen_receipt))),
(9,((SELECT count(*) FROM collections_private.enrollment)<>1
 OR NOT EXISTS(SELECT FROM collections_private.enrollment e JOIN pg_roles r ON r.rolname=e.login
 WHERE singleton AND NOT enabled AND issued_at IS NULL AND expires_at IS NULL
 AND branch_id=current_setting('neon.branch_id') AND login=CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'collections_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'collections_runtime_prod' END AND actor='3139edc3-2957-4804-aabc-814070eab5d2'
 AND NOT (r.rolcanlogin OR r.rolinherit OR r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls)
 AND r.rolconnlimit=2 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid))
 OR (SELECT count(*) FROM pg_trigger WHERE tgrelid IN ('collections_private.enrollment'::regclass,'collections_private.operation'::regclass)
 AND tgfoid='collections_private.drain_v1()'::regprocedure AND tgenabled='O' AND tgtype=19)<>2)),
(10,((SELECT count(*) FROM collections_private.operation)<>3
 OR EXISTS(SELECT FROM collections_private.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL
 OR operation NOT IN ('card.trade.save.v1','card.sets.save.v1','card.link.save.v1'))
 OR EXISTS(SELECT FROM collections_private.result_audit))),
(11,(EXISTS(SELECT FROM dojo.xp_trade_receipt))),
(12,(EXISTS(SELECT FROM dojo.xp_sets_receipt))),
(13,(EXISTS(SELECT FROM dojo.xp_link_receipt))),
(14,((SELECT count(*) FROM pg_roles WHERE rolname IN ('experiences_meal_owner','experiences_antique_owner','experiences_play_owner','experiences_listen_owner','collections_trade_owner','collections_sets_owner','collections_link_owner'))<>7
 OR EXISTS(SELECT FROM pg_roles r WHERE r.rolname IN ('experiences_meal_owner','experiences_antique_owner','experiences_play_owner','experiences_listen_owner','collections_trade_owner','collections_sets_owner','collections_link_owner') AND
 (r.rolcanlogin OR r.rolinherit OR r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls
 OR EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid OR (roleid=r.oid AND member<>'tullyelly_admin'::regrole))
 OR EXISTS(SELECT FROM pg_namespace n WHERE n.nspname IN ('experiences_api','collections_api','collections_private','experiences_private')
 AND has_schema_privilege(r.oid,n.oid,'CREATE')))))),
(15,(EXISTS(WITH expected(sig,owner_name,hash,crlf,ret,definer) AS (VALUES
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
 OR p.proacl IS NULL OR EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner'))))
 OR (SELECT count(*) FROM pg_proc WHERE pronamespace IN ('experiences_api'::regnamespace,'collections_api'::regnamespace))<>36)),
(16,(EXISTS(SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE ((n.nspname='collections_private' AND c.relkind='r') OR (n.nspname='experiences_private' AND c.relname='result_audit'))
 AND (c.relowner<>'tullyelly_admin'::regrole OR c.relrowsecurity OR EXISTS(SELECT FROM aclexplode(c.relacl) a WHERE a.grantee<>c.relowner AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner')))
 OR EXISTS(SELECT FROM pg_attribute CROSS JOIN LATERAL aclexplode(attacl) a WHERE attrelid=c.oid AND attacl IS NOT NULL AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner')))
 OR EXISTS(SELECT FROM pg_constraint WHERE conrelid=c.oid AND NOT convalidated)
 OR EXISTS(SELECT FROM pg_index WHERE indrelid=c.oid AND NOT indisvalid)))
 OR EXISTS(SELECT FROM pg_namespace n WHERE n.nspname IN ('collections_private','collections_api') AND
 (n.nspowner<>'tullyelly_admin'::regrole OR EXISTS(SELECT FROM aclexplode(n.nspacl) a WHERE a.grantee<>n.nspowner AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner'))))))),
(17,(EXISTS(WITH requested(who,kind,obj,priv,cols) AS (VALUES
('collections_link_owner','SCHEMA','dojo','USAGE',''),
('collections_link_owner','SCHEMA','collections_private','USAGE',''),
('collections_link_owner','SCHEMA','collections_api','USAGE',''),
('collections_link_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_link_owner','FUNCTION','dojo.xp_link_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_link_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_link_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_link_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_link_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_link_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_link_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_link_owner','TABLE','dojo.xp_link_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_link_owner','TABLE','dojo.xp_link_receipt','INSERT','request_id,digest,response'),
('collections_link_owner','TABLE','dojo.set_collector_snapshot','SELECT','id,set_collector_header_id,cards_owned,snapshot_date'),
('collections_link_owner','TABLE','dojo.set_collector_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_set_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_set_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.homie_tcdb_snapshot','SELECT','id,homie_id,card_count,ranking_at'),
('collections_link_owner','TABLE','dojo.homie_tcdb_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_homie_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_homie_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.clan_tcdb_snapshot','SELECT','id,clan_id,card_count,ranking_at,sport'),
('collections_link_owner','TABLE','dojo.clan_tcdb_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_clan_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_clan_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.card_category_snapshot','SELECT','id,category_id,card_count,measured_on'),
('collections_link_owner','TABLE','dojo.card_category_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_category_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_category_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.xp_lot','SELECT','id,external_day,quantity,visit,receipt,lot_key'),
('collections_link_owner','TABLE','dojo.xp_lot','INSERT','lot_key,external_kind,external_day'),
('collections_link_owner','TABLE','dojo.xp_lot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_event','SELECT','id,occurred_on,withdrawn_at'),
('collections_link_owner','TABLE','dojo.xp_batch','SELECT','id,lot,sorted_on,ordinal,assigned'),
('collections_link_owner','TABLE','dojo.xp_batch','INSERT','lot,sorted_on,ordinal,assigned,sorting_confirmed'),
('collections_sets_owner','SCHEMA','dojo','USAGE',''),
('collections_sets_owner','SCHEMA','collections_private','USAGE',''),
('collections_sets_owner','SCHEMA','collections_api','USAGE',''),
('collections_sets_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_sets_owner','FUNCTION','dojo.xp_sets_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_sets_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_sets_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_sets_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_sets_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_sets_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_sets_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_sets_owner','TABLE','dojo.xp_sets_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_sets_owner','TABLE','dojo.xp_sets_receipt','INSERT','request_id,digest,response'),
('collections_sets_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('collections_sets_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('collections_sets_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('collections_sets_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('collections_sets_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('collections_sets_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('collections_sets_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('collections_sets_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score'),
('collections_sets_owner','TABLE','dojo.xp_card_set','SELECT','subject,header'),
('collections_sets_owner','TABLE','dojo.set_collector_header','SELECT','id,total_cards,set_slug'),
('collections_sets_owner','TABLE','dojo.set_collector_header','UPDATE','id'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','SELECT','id,set_collector_header_id,cards_owned,snapshot_date'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','INSERT','set_collector_header_id,snapshot_date,cards_owned,created_by'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','UPDATE','cards_owned,updated_at,updated_by'),
('collections_sets_owner','SEQUENCE','dojo.set_collector_snapshot_id_seq','USAGE',''),
('collections_sets_owner','TABLE','dojo.xp_set_allocation','SELECT','snapshot'),
('collections_sets_owner','TABLE','dojo.xp_set_change','SELECT','event,snapshot,previous_count,owned'),
('collections_sets_owner','TABLE','dojo.xp_set_change','INSERT','event,snapshot,previous_count,owned,reason'),
('experiences_meal_owner','SCHEMA','dojo','USAGE',''),
('experiences_meal_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_meal_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_meal_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_meal_owner','FUNCTION','dojo.xp_meal_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_meal_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_meal_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_meal_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_meal_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_meal_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_meal_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_meal_owner','TABLE','dojo.xp_meal_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_meal_owner','TABLE','dojo.xp_meal_receipt','INSERT','request_id,digest,response'),
('experiences_meal_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_meal_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_meal_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_meal_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_meal_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_meal_owner','TABLE','dojo.xp_reviewer','INSERT','id,identity_kind,label'),
('experiences_meal_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('experiences_meal_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_meal_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version'),
('experiences_meal_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_meal_owner','TABLE','dojo.xp_meal','SELECT','event,subject,day'),
('experiences_meal_owner','TABLE','dojo.xp_meal','INSERT','event,subject,day,meal_type,cuisine_style,price_range,occasion'),
('experiences_meal_owner','TABLE','dojo.xp_diner','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_diner','INSERT','meal,reviewer'),
('experiences_meal_owner','TABLE','dojo.xp_dish','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_dish','INSERT','meal,line,dish,order_again'),
('experiences_meal_owner','TABLE','dojo.xp_meal_photo','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_meal_photo','INSERT','meal,asset'),
('experiences_play_owner','SCHEMA','dojo','USAGE',''),
('experiences_play_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_play_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_play_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_play_owner','FUNCTION','dojo.xp_play_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_play_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_play_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_play_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_play_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_play_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_play_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_play_owner','TABLE','dojo.xp_play_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_play_owner','TABLE','dojo.xp_play_receipt','INSERT','request_id,digest,response'),
('experiences_play_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_play_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_play_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_play_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_play_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_play_owner','TABLE','dojo.xp_reviewer','INSERT','id,identity_kind,label'),
('experiences_play_owner','TABLE','dojo.xp_opinion','SELECT','id,subject,kind,event,reviewer'),
('experiences_play_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,reviewer'),
('experiences_play_owner','TABLE','dojo.xp_opinion','UPDATE','id'),
('experiences_play_owner','TABLE','dojo.xp_revision','SELECT','opinion,revision,effective_on,score,verdict'),
('experiences_play_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version,reason'),
('experiences_play_owner','TABLE','dojo.xp_answer','SELECT','opinion,revision,code,value'),
('experiences_play_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_play_owner','TABLE','dojo.xp_game','SELECT','subject'),
('experiences_play_owner','TABLE','dojo.xp_run','SELECT','id,run_key'),
('experiences_play_owner','TABLE','dojo.xp_run','INSERT','game,run_key'),
('experiences_play_owner','TABLE','dojo.xp_play','SELECT','event,subject,day,run,progress,minutes,platform,achievement,completed'),
('experiences_play_owner','TABLE','dojo.xp_play','INSERT','event,subject,day,run,progress,minutes,platform,achievement,completed'),
('experiences_play_owner','TABLE','dojo.xp_play_companion','SELECT','event,label'),
('experiences_play_owner','TABLE','dojo.xp_play_companion','INSERT','event,label'),
('collections_trade_owner','SCHEMA','dojo','USAGE',''),
('collections_trade_owner','SCHEMA','collections_private','USAGE',''),
('collections_trade_owner','SCHEMA','collections_api','USAGE',''),
('collections_trade_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_trade_owner','FUNCTION','dojo.xp_trade_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_trade_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_trade_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_trade_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_trade_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_trade_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_trade_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_trade_owner','TABLE','dojo.xp_trade_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_trade_owner','TABLE','dojo.xp_trade_receipt','INSERT','request_id,digest,response'),
('collections_trade_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('collections_trade_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('collections_trade_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('collections_trade_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('collections_trade_owner','TABLE','dojo.xp_trade','SELECT','subject,trade_pk'),
('collections_trade_owner','TABLE','dojo.tcdb_trade','SELECT','id,trade_id,trade_partner_id'),
('collections_trade_owner','TABLE','dojo.xp_milestone','SELECT','event,subject,side'),
('collections_trade_owner','TABLE','dojo.xp_milestone','INSERT','event,subject,day,side'),
('collections_trade_owner','TABLE','dojo.xp_lot','SELECT','id'),
('collections_trade_owner','TABLE','dojo.xp_lot','INSERT','receipt,lot_key,quantity'),
('collections_trade_owner','TABLE','dojo.xp_processing','SELECT','event,action'),
('collections_trade_owner','TABLE','dojo.xp_processing','INSERT','event,subject,day,action,notes,related'),
('experiences_listen_owner','SCHEMA','dojo','USAGE',''),
('experiences_listen_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_listen_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_listen_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_listen_owner','FUNCTION','dojo.xp_listen_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_listen_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_listen_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_listen_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_listen_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_listen_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_listen_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_listen_owner','TABLE','dojo.xp_listen_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_listen_owner','TABLE','dojo.xp_listen_receipt','INSERT','request_id,digest,response'),
('experiences_listen_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at,canonical,display_name'),
('experiences_listen_owner','TABLE','dojo.xp_subject','INSERT','id,kind,canonical,display_name'),
('experiences_listen_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_listen_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_listen_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_listen_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_listen_owner','TABLE','dojo.xp_opinion','SELECT','id,subject,kind,event,reviewer'),
('experiences_listen_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_listen_owner','TABLE','dojo.xp_revision','SELECT','opinion,revision,effective_on,score,verdict,assessment'),
('experiences_listen_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version,assessment'),
('experiences_listen_owner','TABLE','dojo.xp_answer','SELECT','opinion,revision,code,value'),
('experiences_listen_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_listen_owner','TABLE','dojo.xp_recording','SELECT','subject,artist,release_key,edition'),
('experiences_listen_owner','TABLE','dojo.xp_recording','INSERT','subject,artist,release_key,edition'),
('experiences_listen_owner','TABLE','dojo.xp_subject_tag','SELECT','subject,tag_id'),
('experiences_listen_owner','TABLE','dojo.xp_subject_tag','INSERT','subject,tag_id'),
('experiences_listen_owner','TABLE','dojo.xp_listen','SELECT','event,subject,day,medium'),
('experiences_listen_owner','TABLE','dojo.xp_listen','INSERT','event,subject,day,medium'),
('experiences_antique_owner','SCHEMA','dojo','USAGE',''),
('experiences_antique_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_antique_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_antique_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_antique_owner','FUNCTION','dojo.xp_antique_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_antique_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_antique_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_antique_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_antique_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_antique_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_antique_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_antique_owner','TABLE','dojo.xp_antique_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_antique_owner','TABLE','dojo.xp_antique_receipt','INSERT','request_id,digest,response'),
('experiences_antique_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_antique_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_antique_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop,withdrawn_at'),
('experiences_antique_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_antique_owner','TABLE','dojo.xp_event','UPDATE','id'),
('experiences_antique_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_antique_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('experiences_antique_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_antique_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version'),
('experiences_antique_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_antique_owner','TABLE','dojo.xp_shopping','SELECT','event,subject,day,specialty,purchased'),
('experiences_antique_owner','TABLE','dojo.xp_shopping','INSERT','event,subject,day,specialty,purchased'),
('experiences_antique_owner','TABLE','dojo.xp_booth','INSERT','visit,label'),
('experiences_antique_owner','TABLE','dojo.xp_find','SELECT','visit,line,title,booth,acquired,price,currency'),
('experiences_antique_owner','TABLE','dojo.xp_find','INSERT','visit,line,title,issue,condition,acquired,booth,specialty,price,currency'),
('experiences_antique_owner','TABLE','dojo.xp_find','UPDATE','line'),
('experiences_antique_owner','TABLE','dojo.xp_find_link','SELECT','visit,line,linked_on,related,gallery'),
('experiences_antique_owner','TABLE','dojo.xp_find_link','INSERT','visit,line,linked_on,related,gallery')
), expected AS (
 SELECT who::regrole::oid grantee, kind,
 CASE kind WHEN 'SCHEMA' THEN to_regnamespace(obj)::oid
 WHEN 'FUNCTION' THEN to_regprocedure(obj)::oid ELSE to_regclass(obj)::oid END target,
 priv, field, 'tullyelly_admin'::regrole::oid grantor,false is_grantable
 FROM requested CROSS JOIN LATERAL unnest(string_to_array(coalesce(nullif(cols,''),'-'),',')) fields(field)
)
SELECT FROM expected e
 WHERE target IS NULL OR CASE kind
 WHEN 'FUNCTION' THEN NOT EXISTS(SELECT FROM pg_proc WHERE oid=target AND proowner=grantor)
 WHEN 'SCHEMA' THEN NOT EXISTS(SELECT FROM pg_namespace WHERE oid=target AND nspowner=grantor)
 ELSE NOT EXISTS(SELECT FROM pg_class c WHERE c.oid=target AND c.relowner=grantor AND NOT c.relrowsecurity
 AND ((kind='SEQUENCE' AND c.relkind='S') OR (kind='TABLE' AND c.relkind='r'
 AND EXISTS(SELECT FROM pg_attribute WHERE attrelid=c.oid AND attname=field AND attnum>0 AND NOT attisdropped)
 AND NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid=c.oid AND NOT convalidated)
 AND NOT EXISTS(SELECT FROM pg_index WHERE indrelid=c.oid AND NOT indisvalid)))) END) OR (WITH requested(who,kind,obj,priv,cols) AS (VALUES
('collections_link_owner','SCHEMA','dojo','USAGE',''),
('collections_link_owner','SCHEMA','collections_private','USAGE',''),
('collections_link_owner','SCHEMA','collections_api','USAGE',''),
('collections_link_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_link_owner','FUNCTION','dojo.xp_link_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_link_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_link_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_link_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_link_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_link_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_link_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_link_owner','TABLE','dojo.xp_link_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_link_owner','TABLE','dojo.xp_link_receipt','INSERT','request_id,digest,response'),
('collections_link_owner','TABLE','dojo.set_collector_snapshot','SELECT','id,set_collector_header_id,cards_owned,snapshot_date'),
('collections_link_owner','TABLE','dojo.set_collector_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_set_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_set_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.homie_tcdb_snapshot','SELECT','id,homie_id,card_count,ranking_at'),
('collections_link_owner','TABLE','dojo.homie_tcdb_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_homie_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_homie_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.clan_tcdb_snapshot','SELECT','id,clan_id,card_count,ranking_at,sport'),
('collections_link_owner','TABLE','dojo.clan_tcdb_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_clan_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_clan_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.card_category_snapshot','SELECT','id,category_id,card_count,measured_on'),
('collections_link_owner','TABLE','dojo.card_category_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_category_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_category_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.xp_lot','SELECT','id,external_day,quantity,visit,receipt,lot_key'),
('collections_link_owner','TABLE','dojo.xp_lot','INSERT','lot_key,external_kind,external_day'),
('collections_link_owner','TABLE','dojo.xp_lot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_event','SELECT','id,occurred_on,withdrawn_at'),
('collections_link_owner','TABLE','dojo.xp_batch','SELECT','id,lot,sorted_on,ordinal,assigned'),
('collections_link_owner','TABLE','dojo.xp_batch','INSERT','lot,sorted_on,ordinal,assigned,sorting_confirmed'),
('collections_sets_owner','SCHEMA','dojo','USAGE',''),
('collections_sets_owner','SCHEMA','collections_private','USAGE',''),
('collections_sets_owner','SCHEMA','collections_api','USAGE',''),
('collections_sets_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_sets_owner','FUNCTION','dojo.xp_sets_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_sets_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_sets_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_sets_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_sets_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_sets_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_sets_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_sets_owner','TABLE','dojo.xp_sets_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_sets_owner','TABLE','dojo.xp_sets_receipt','INSERT','request_id,digest,response'),
('collections_sets_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('collections_sets_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('collections_sets_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('collections_sets_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('collections_sets_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('collections_sets_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('collections_sets_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('collections_sets_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score'),
('collections_sets_owner','TABLE','dojo.xp_card_set','SELECT','subject,header'),
('collections_sets_owner','TABLE','dojo.set_collector_header','SELECT','id,total_cards,set_slug'),
('collections_sets_owner','TABLE','dojo.set_collector_header','UPDATE','id'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','SELECT','id,set_collector_header_id,cards_owned,snapshot_date'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','INSERT','set_collector_header_id,snapshot_date,cards_owned,created_by'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','UPDATE','cards_owned,updated_at,updated_by'),
('collections_sets_owner','SEQUENCE','dojo.set_collector_snapshot_id_seq','USAGE',''),
('collections_sets_owner','TABLE','dojo.xp_set_allocation','SELECT','snapshot'),
('collections_sets_owner','TABLE','dojo.xp_set_change','SELECT','event,snapshot,previous_count,owned'),
('collections_sets_owner','TABLE','dojo.xp_set_change','INSERT','event,snapshot,previous_count,owned,reason'),
('experiences_meal_owner','SCHEMA','dojo','USAGE',''),
('experiences_meal_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_meal_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_meal_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_meal_owner','FUNCTION','dojo.xp_meal_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_meal_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_meal_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_meal_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_meal_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_meal_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_meal_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_meal_owner','TABLE','dojo.xp_meal_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_meal_owner','TABLE','dojo.xp_meal_receipt','INSERT','request_id,digest,response'),
('experiences_meal_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_meal_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_meal_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_meal_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_meal_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_meal_owner','TABLE','dojo.xp_reviewer','INSERT','id,identity_kind,label'),
('experiences_meal_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('experiences_meal_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_meal_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version'),
('experiences_meal_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_meal_owner','TABLE','dojo.xp_meal','SELECT','event,subject,day'),
('experiences_meal_owner','TABLE','dojo.xp_meal','INSERT','event,subject,day,meal_type,cuisine_style,price_range,occasion'),
('experiences_meal_owner','TABLE','dojo.xp_diner','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_diner','INSERT','meal,reviewer'),
('experiences_meal_owner','TABLE','dojo.xp_dish','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_dish','INSERT','meal,line,dish,order_again'),
('experiences_meal_owner','TABLE','dojo.xp_meal_photo','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_meal_photo','INSERT','meal,asset'),
('experiences_play_owner','SCHEMA','dojo','USAGE',''),
('experiences_play_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_play_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_play_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_play_owner','FUNCTION','dojo.xp_play_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_play_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_play_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_play_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_play_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_play_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_play_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_play_owner','TABLE','dojo.xp_play_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_play_owner','TABLE','dojo.xp_play_receipt','INSERT','request_id,digest,response'),
('experiences_play_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_play_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_play_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_play_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_play_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_play_owner','TABLE','dojo.xp_reviewer','INSERT','id,identity_kind,label'),
('experiences_play_owner','TABLE','dojo.xp_opinion','SELECT','id,subject,kind,event,reviewer'),
('experiences_play_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,reviewer'),
('experiences_play_owner','TABLE','dojo.xp_opinion','UPDATE','id'),
('experiences_play_owner','TABLE','dojo.xp_revision','SELECT','opinion,revision,effective_on,score,verdict'),
('experiences_play_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version,reason'),
('experiences_play_owner','TABLE','dojo.xp_answer','SELECT','opinion,revision,code,value'),
('experiences_play_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_play_owner','TABLE','dojo.xp_game','SELECT','subject'),
('experiences_play_owner','TABLE','dojo.xp_run','SELECT','id,run_key'),
('experiences_play_owner','TABLE','dojo.xp_run','INSERT','game,run_key'),
('experiences_play_owner','TABLE','dojo.xp_play','SELECT','event,subject,day,run,progress,minutes,platform,achievement,completed'),
('experiences_play_owner','TABLE','dojo.xp_play','INSERT','event,subject,day,run,progress,minutes,platform,achievement,completed'),
('experiences_play_owner','TABLE','dojo.xp_play_companion','SELECT','event,label'),
('experiences_play_owner','TABLE','dojo.xp_play_companion','INSERT','event,label'),
('collections_trade_owner','SCHEMA','dojo','USAGE',''),
('collections_trade_owner','SCHEMA','collections_private','USAGE',''),
('collections_trade_owner','SCHEMA','collections_api','USAGE',''),
('collections_trade_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_trade_owner','FUNCTION','dojo.xp_trade_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_trade_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_trade_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_trade_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_trade_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_trade_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_trade_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_trade_owner','TABLE','dojo.xp_trade_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_trade_owner','TABLE','dojo.xp_trade_receipt','INSERT','request_id,digest,response'),
('collections_trade_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('collections_trade_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('collections_trade_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('collections_trade_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('collections_trade_owner','TABLE','dojo.xp_trade','SELECT','subject,trade_pk'),
('collections_trade_owner','TABLE','dojo.tcdb_trade','SELECT','id,trade_id,trade_partner_id'),
('collections_trade_owner','TABLE','dojo.xp_milestone','SELECT','event,subject,side'),
('collections_trade_owner','TABLE','dojo.xp_milestone','INSERT','event,subject,day,side'),
('collections_trade_owner','TABLE','dojo.xp_lot','SELECT','id'),
('collections_trade_owner','TABLE','dojo.xp_lot','INSERT','receipt,lot_key,quantity'),
('collections_trade_owner','TABLE','dojo.xp_processing','SELECT','event,action'),
('collections_trade_owner','TABLE','dojo.xp_processing','INSERT','event,subject,day,action,notes,related'),
('experiences_listen_owner','SCHEMA','dojo','USAGE',''),
('experiences_listen_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_listen_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_listen_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_listen_owner','FUNCTION','dojo.xp_listen_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_listen_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_listen_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_listen_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_listen_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_listen_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_listen_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_listen_owner','TABLE','dojo.xp_listen_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_listen_owner','TABLE','dojo.xp_listen_receipt','INSERT','request_id,digest,response'),
('experiences_listen_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at,canonical,display_name'),
('experiences_listen_owner','TABLE','dojo.xp_subject','INSERT','id,kind,canonical,display_name'),
('experiences_listen_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_listen_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_listen_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_listen_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_listen_owner','TABLE','dojo.xp_opinion','SELECT','id,subject,kind,event,reviewer'),
('experiences_listen_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_listen_owner','TABLE','dojo.xp_revision','SELECT','opinion,revision,effective_on,score,verdict,assessment'),
('experiences_listen_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version,assessment'),
('experiences_listen_owner','TABLE','dojo.xp_answer','SELECT','opinion,revision,code,value'),
('experiences_listen_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_listen_owner','TABLE','dojo.xp_recording','SELECT','subject,artist,release_key,edition'),
('experiences_listen_owner','TABLE','dojo.xp_recording','INSERT','subject,artist,release_key,edition'),
('experiences_listen_owner','TABLE','dojo.xp_subject_tag','SELECT','subject,tag_id'),
('experiences_listen_owner','TABLE','dojo.xp_subject_tag','INSERT','subject,tag_id'),
('experiences_listen_owner','TABLE','dojo.xp_listen','SELECT','event,subject,day,medium'),
('experiences_listen_owner','TABLE','dojo.xp_listen','INSERT','event,subject,day,medium'),
('experiences_antique_owner','SCHEMA','dojo','USAGE',''),
('experiences_antique_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_antique_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_antique_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_antique_owner','FUNCTION','dojo.xp_antique_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_antique_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_antique_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_antique_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_antique_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_antique_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_antique_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_antique_owner','TABLE','dojo.xp_antique_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_antique_owner','TABLE','dojo.xp_antique_receipt','INSERT','request_id,digest,response'),
('experiences_antique_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_antique_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_antique_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop,withdrawn_at'),
('experiences_antique_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_antique_owner','TABLE','dojo.xp_event','UPDATE','id'),
('experiences_antique_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_antique_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('experiences_antique_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_antique_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version'),
('experiences_antique_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_antique_owner','TABLE','dojo.xp_shopping','SELECT','event,subject,day,specialty,purchased'),
('experiences_antique_owner','TABLE','dojo.xp_shopping','INSERT','event,subject,day,specialty,purchased'),
('experiences_antique_owner','TABLE','dojo.xp_booth','INSERT','visit,label'),
('experiences_antique_owner','TABLE','dojo.xp_find','SELECT','visit,line,title,booth,acquired,price,currency'),
('experiences_antique_owner','TABLE','dojo.xp_find','INSERT','visit,line,title,issue,condition,acquired,booth,specialty,price,currency'),
('experiences_antique_owner','TABLE','dojo.xp_find','UPDATE','line'),
('experiences_antique_owner','TABLE','dojo.xp_find_link','SELECT','visit,line,linked_on,related,gallery'),
('experiences_antique_owner','TABLE','dojo.xp_find_link','INSERT','visit,line,linked_on,related,gallery')
), expected AS (
 SELECT who::regrole::oid grantee, kind,
 CASE kind WHEN 'SCHEMA' THEN to_regnamespace(obj)::oid
 WHEN 'FUNCTION' THEN to_regprocedure(obj)::oid ELSE to_regclass(obj)::oid END target,
 priv, field, 'tullyelly_admin'::regrole::oid grantor,false is_grantable
 FROM requested CROSS JOIN LATERAL unnest(string_to_array(coalesce(nullif(cols,''),'-'),',')) fields(field)
)
SELECT jsonb_agg(jsonb_build_array(ns.nspname,c.relname,t.tgname,t.tgtype,t.tgenabled,t.tgattr::text, t.tgqual::text,fn.nspname,p.proname,p.prosecdef,
 pg_get_userbyid(p.proowner),encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')) ORDER BY ns.nspname,c.relname,t.tgname)
 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_proc p ON p.oid=t.tgfoid
 JOIN pg_namespace ns ON ns.oid=c.relnamespace JOIN pg_namespace fn ON fn.oid=p.pronamespace
 WHERE NOT t.tgisinternal AND t.tgrelid IN (SELECT target FROM expected WHERE kind='TABLE')) IS DISTINCT FROM ('[["collections_private", "enrollment", "drain_group", 19, "O", "", null, "collections_private", "drain_v1", false, "tullyelly_admin", "af29ce2c39bda6fc15b074874d2e1aba8a618e553335656842b9f686cc0c8472"], ["collections_private", "operation", "drain_operation", 19, "O", "", null, "collections_private", "drain_v1", false, "tullyelly_admin", "af29ce2c39bda6fc15b074874d2e1aba8a618e553335656842b9f686cc0c8472"], ["dojo", "card_category_snapshot", "trg_audit_card_category_snapshot", 23, "O", "", null, "dojo", "audit_stamp_generic", false, "tullyelly_admin", "a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"], ["dojo", "clan_tcdb_snapshot", "trg_audit_clan_tcdb_snapshot", 23, "O", "", null, "dojo", "audit_stamp_generic", false, "tullyelly_admin", "a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"], ["dojo", "clan_tcdb_snapshot", "trg_refresh_clan_tcdb_rankings_after_snapshot_row_write", 29, "O", "", null, "dojo", "refresh_clan_tcdb_rankings_after_snapshot_write", true, "tullyelly_admin", "105975c3f3f9abeddf7a52383ae404d690e8271766592b02ad9d0d0d6c07bdc5"], ["dojo", "clan_tcdb_snapshot", "trg_refresh_clan_tcdb_rankings_after_snapshot_truncate", 32, "O", "", null, "dojo", "refresh_clan_tcdb_rankings_after_snapshot_write", true, "tullyelly_admin", "105975c3f3f9abeddf7a52383ae404d690e8271766592b02ad9d0d0d6c07bdc5"], ["dojo", "homie_tcdb_snapshot", "trg_audit_homie_tcdb_snapshot", 23, "O", "", null, "dojo", "audit_stamp_generic", false, "tullyelly_admin", "a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"], ["dojo", "homie_tcdb_snapshot", "trg_refresh_homie_tcdb_rankings_after_snapshot_row_write", 29, "O", "", null, "dojo", "refresh_homie_tcdb_rankings_after_snapshot_write", true, "tullyelly_admin", "369d722b0cdc044c73fbef31e512392c713b84275f5d85a696c4824099c2571a"], ["dojo", "homie_tcdb_snapshot", "trg_refresh_homie_tcdb_rankings_after_snapshot_truncate", 32, "O", "", null, "dojo", "refresh_homie_tcdb_rankings_after_snapshot_write", true, "tullyelly_admin", "369d722b0cdc044c73fbef31e512392c713b84275f5d85a696c4824099c2571a"], ["dojo", "set_collector_header", "trg_audit_set_collector_header", 23, "O", "", null, "dojo", "audit_stamp_generic", false, "tullyelly_admin", "a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"], ["dojo", "set_collector_header", "trg_validate_set_collector_header_counts", 23, "O", "", null, "dojo", "validate_set_collector_progress", false, "tullyelly_admin", "6e1e7ee5d9b92a32fb1e7e25f7a1674954783834340351ef2af86c3d3a09274b"], ["dojo", "set_collector_snapshot", "trg_audit_set_collector_snapshot", 23, "O", "", null, "dojo", "audit_stamp_generic", false, "tullyelly_admin", "a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"], ["dojo", "set_collector_snapshot", "trg_validate_set_collector_snapshot_counts", 23, "O", "", null, "dojo", "validate_set_collector_progress", false, "tullyelly_admin", "6e1e7ee5d9b92a32fb1e7e25f7a1674954783834340351ef2af86c3d3a09274b"], ["dojo", "tcdb_trade", "trg_audit_tcdb_trade", 23, "O", "", null, "dojo", "audit_stamp_generic", false, "tullyelly_admin", "a162987ee9b893d7f004dc770e7cda18e61dc3b49d6185dd47dd6cc14f093bb2"], ["experiences_private", "enrollment", "drain_group", 19, "O", "", null, "experiences_private", "drain_v1", false, "tullyelly_admin", "' || (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='experiences_private.drain_v1()'::regprocedure) || '"], ["experiences_private", "operation", "drain_operation", 19, "O", "", null, "experiences_private", "drain_v1", false, "tullyelly_admin", "' || (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='experiences_private.drain_v1()'::regprocedure) || '"]]')::jsonb
 OR pg_get_serial_sequence('dojo.set_collector_snapshot','id')::regclass IS DISTINCT FROM 'dojo.set_collector_snapshot_id_seq'::regclass)),
(18,(EXISTS(WITH requested(who,kind,obj,priv,cols) AS (VALUES
('collections_link_owner','SCHEMA','dojo','USAGE',''),
('collections_link_owner','SCHEMA','collections_private','USAGE',''),
('collections_link_owner','SCHEMA','collections_api','USAGE',''),
('collections_link_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_link_owner','FUNCTION','dojo.xp_link_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_link_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_link_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_link_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_link_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_link_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_link_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_link_owner','TABLE','dojo.xp_link_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_link_owner','TABLE','dojo.xp_link_receipt','INSERT','request_id,digest,response'),
('collections_link_owner','TABLE','dojo.set_collector_snapshot','SELECT','id,set_collector_header_id,cards_owned,snapshot_date'),
('collections_link_owner','TABLE','dojo.set_collector_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_set_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_set_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.homie_tcdb_snapshot','SELECT','id,homie_id,card_count,ranking_at'),
('collections_link_owner','TABLE','dojo.homie_tcdb_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_homie_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_homie_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.clan_tcdb_snapshot','SELECT','id,clan_id,card_count,ranking_at,sport'),
('collections_link_owner','TABLE','dojo.clan_tcdb_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_clan_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_clan_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.card_category_snapshot','SELECT','id,category_id,card_count,measured_on'),
('collections_link_owner','TABLE','dojo.card_category_snapshot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_category_allocation','SELECT','snapshot,batch'),
('collections_link_owner','TABLE','dojo.xp_category_allocation','INSERT','snapshot,batch,evidence'),
('collections_link_owner','TABLE','dojo.xp_lot','SELECT','id,external_day,quantity,visit,receipt,lot_key'),
('collections_link_owner','TABLE','dojo.xp_lot','INSERT','lot_key,external_kind,external_day'),
('collections_link_owner','TABLE','dojo.xp_lot','UPDATE','id'),
('collections_link_owner','TABLE','dojo.xp_event','SELECT','id,occurred_on,withdrawn_at'),
('collections_link_owner','TABLE','dojo.xp_batch','SELECT','id,lot,sorted_on,ordinal,assigned'),
('collections_link_owner','TABLE','dojo.xp_batch','INSERT','lot,sorted_on,ordinal,assigned,sorting_confirmed'),
('collections_sets_owner','SCHEMA','dojo','USAGE',''),
('collections_sets_owner','SCHEMA','collections_private','USAGE',''),
('collections_sets_owner','SCHEMA','collections_api','USAGE',''),
('collections_sets_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_sets_owner','FUNCTION','dojo.xp_sets_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_sets_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_sets_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_sets_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_sets_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_sets_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_sets_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_sets_owner','TABLE','dojo.xp_sets_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_sets_owner','TABLE','dojo.xp_sets_receipt','INSERT','request_id,digest,response'),
('collections_sets_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('collections_sets_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('collections_sets_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('collections_sets_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('collections_sets_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('collections_sets_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('collections_sets_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('collections_sets_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score'),
('collections_sets_owner','TABLE','dojo.xp_card_set','SELECT','subject,header'),
('collections_sets_owner','TABLE','dojo.set_collector_header','SELECT','id,total_cards,set_slug'),
('collections_sets_owner','TABLE','dojo.set_collector_header','UPDATE','id'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','SELECT','id,set_collector_header_id,cards_owned,snapshot_date'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','INSERT','set_collector_header_id,snapshot_date,cards_owned,created_by'),
('collections_sets_owner','TABLE','dojo.set_collector_snapshot','UPDATE','cards_owned,updated_at,updated_by'),
('collections_sets_owner','SEQUENCE','dojo.set_collector_snapshot_id_seq','USAGE',''),
('collections_sets_owner','TABLE','dojo.xp_set_allocation','SELECT','snapshot'),
('collections_sets_owner','TABLE','dojo.xp_set_change','SELECT','event,snapshot,previous_count,owned'),
('collections_sets_owner','TABLE','dojo.xp_set_change','INSERT','event,snapshot,previous_count,owned,reason'),
('experiences_meal_owner','SCHEMA','dojo','USAGE',''),
('experiences_meal_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_meal_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_meal_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_meal_owner','FUNCTION','dojo.xp_meal_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_meal_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_meal_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_meal_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_meal_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_meal_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_meal_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_meal_owner','TABLE','dojo.xp_meal_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_meal_owner','TABLE','dojo.xp_meal_receipt','INSERT','request_id,digest,response'),
('experiences_meal_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_meal_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_meal_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_meal_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_meal_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_meal_owner','TABLE','dojo.xp_reviewer','INSERT','id,identity_kind,label'),
('experiences_meal_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('experiences_meal_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_meal_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version'),
('experiences_meal_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_meal_owner','TABLE','dojo.xp_meal','SELECT','event,subject,day'),
('experiences_meal_owner','TABLE','dojo.xp_meal','INSERT','event,subject,day,meal_type,cuisine_style,price_range,occasion'),
('experiences_meal_owner','TABLE','dojo.xp_diner','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_diner','INSERT','meal,reviewer'),
('experiences_meal_owner','TABLE','dojo.xp_dish','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_dish','INSERT','meal,line,dish,order_again'),
('experiences_meal_owner','TABLE','dojo.xp_meal_photo','SELECT','meal'),
('experiences_meal_owner','TABLE','dojo.xp_meal_photo','INSERT','meal,asset'),
('experiences_play_owner','SCHEMA','dojo','USAGE',''),
('experiences_play_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_play_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_play_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_play_owner','FUNCTION','dojo.xp_play_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_play_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_play_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_play_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_play_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_play_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_play_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_play_owner','TABLE','dojo.xp_play_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_play_owner','TABLE','dojo.xp_play_receipt','INSERT','request_id,digest,response'),
('experiences_play_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_play_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_play_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_play_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_play_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_play_owner','TABLE','dojo.xp_reviewer','INSERT','id,identity_kind,label'),
('experiences_play_owner','TABLE','dojo.xp_opinion','SELECT','id,subject,kind,event,reviewer'),
('experiences_play_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,reviewer'),
('experiences_play_owner','TABLE','dojo.xp_opinion','UPDATE','id'),
('experiences_play_owner','TABLE','dojo.xp_revision','SELECT','opinion,revision,effective_on,score,verdict'),
('experiences_play_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version,reason'),
('experiences_play_owner','TABLE','dojo.xp_answer','SELECT','opinion,revision,code,value'),
('experiences_play_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_play_owner','TABLE','dojo.xp_game','SELECT','subject'),
('experiences_play_owner','TABLE','dojo.xp_run','SELECT','id,run_key'),
('experiences_play_owner','TABLE','dojo.xp_run','INSERT','game,run_key'),
('experiences_play_owner','TABLE','dojo.xp_play','SELECT','event,subject,day,run,progress,minutes,platform,achievement,completed'),
('experiences_play_owner','TABLE','dojo.xp_play','INSERT','event,subject,day,run,progress,minutes,platform,achievement,completed'),
('experiences_play_owner','TABLE','dojo.xp_play_companion','SELECT','event,label'),
('experiences_play_owner','TABLE','dojo.xp_play_companion','INSERT','event,label'),
('collections_trade_owner','SCHEMA','dojo','USAGE',''),
('collections_trade_owner','SCHEMA','collections_private','USAGE',''),
('collections_trade_owner','SCHEMA','collections_api','USAGE',''),
('collections_trade_owner','FUNCTION','collections_private.result_guard_v1(text,boolean)','EXECUTE',''),
('collections_trade_owner','FUNCTION','dojo.xp_trade_save_v1(uuid,jsonb,text)','EXECUTE',''),
('collections_trade_owner','TABLE','collections_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('collections_trade_owner','TABLE','collections_private.enrollment','UPDATE','singleton'),
('collections_trade_owner','TABLE','collections_private.operation','SELECT','operation,enabled,approval,approved_at'),
('collections_trade_owner','TABLE','collections_private.operation','UPDATE','operation'),
('collections_trade_owner','TABLE','collections_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('collections_trade_owner','TABLE','collections_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('collections_trade_owner','TABLE','dojo.xp_trade_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('collections_trade_owner','TABLE','dojo.xp_trade_receipt','INSERT','request_id,digest,response'),
('collections_trade_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('collections_trade_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('collections_trade_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('collections_trade_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('collections_trade_owner','TABLE','dojo.xp_trade','SELECT','subject,trade_pk'),
('collections_trade_owner','TABLE','dojo.tcdb_trade','SELECT','id,trade_id,trade_partner_id'),
('collections_trade_owner','TABLE','dojo.xp_milestone','SELECT','event,subject,side'),
('collections_trade_owner','TABLE','dojo.xp_milestone','INSERT','event,subject,day,side'),
('collections_trade_owner','TABLE','dojo.xp_lot','SELECT','id'),
('collections_trade_owner','TABLE','dojo.xp_lot','INSERT','receipt,lot_key,quantity'),
('collections_trade_owner','TABLE','dojo.xp_processing','SELECT','event,action'),
('collections_trade_owner','TABLE','dojo.xp_processing','INSERT','event,subject,day,action,notes,related'),
('experiences_listen_owner','SCHEMA','dojo','USAGE',''),
('experiences_listen_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_listen_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_listen_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_listen_owner','FUNCTION','dojo.xp_listen_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_listen_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_listen_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_listen_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_listen_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_listen_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_listen_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_listen_owner','TABLE','dojo.xp_listen_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_listen_owner','TABLE','dojo.xp_listen_receipt','INSERT','request_id,digest,response'),
('experiences_listen_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at,canonical,display_name'),
('experiences_listen_owner','TABLE','dojo.xp_subject','INSERT','id,kind,canonical,display_name'),
('experiences_listen_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_listen_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop'),
('experiences_listen_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_listen_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_listen_owner','TABLE','dojo.xp_opinion','SELECT','id,subject,kind,event,reviewer'),
('experiences_listen_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_listen_owner','TABLE','dojo.xp_revision','SELECT','opinion,revision,effective_on,score,verdict,assessment'),
('experiences_listen_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version,assessment'),
('experiences_listen_owner','TABLE','dojo.xp_answer','SELECT','opinion,revision,code,value'),
('experiences_listen_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_listen_owner','TABLE','dojo.xp_recording','SELECT','subject,artist,release_key,edition'),
('experiences_listen_owner','TABLE','dojo.xp_recording','INSERT','subject,artist,release_key,edition'),
('experiences_listen_owner','TABLE','dojo.xp_subject_tag','SELECT','subject,tag_id'),
('experiences_listen_owner','TABLE','dojo.xp_subject_tag','INSERT','subject,tag_id'),
('experiences_listen_owner','TABLE','dojo.xp_listen','SELECT','event,subject,day,medium'),
('experiences_listen_owner','TABLE','dojo.xp_listen','INSERT','event,subject,day,medium'),
('experiences_antique_owner','SCHEMA','dojo','USAGE',''),
('experiences_antique_owner','SCHEMA','experiences_private','USAGE',''),
('experiences_antique_owner','SCHEMA','experiences_api','USAGE',''),
('experiences_antique_owner','FUNCTION','experiences_private.result_guard_v1(text,boolean)','EXECUTE',''),
('experiences_antique_owner','FUNCTION','dojo.xp_antique_save_v1(uuid,jsonb,text)','EXECUTE',''),
('experiences_antique_owner','TABLE','experiences_private.enrollment','SELECT','singleton,branch_id,login,actor,enabled,issued_at,expires_at'),
('experiences_antique_owner','TABLE','experiences_private.enrollment','UPDATE','singleton'),
('experiences_antique_owner','TABLE','experiences_private.operation','SELECT','operation,enabled,approval,approved_at'),
('experiences_antique_owner','TABLE','experiences_private.operation','UPDATE','operation'),
('experiences_antique_owner','TABLE','experiences_private.result_audit','SELECT','operation,request_id,caller,fingerprint,result_id'),
('experiences_antique_owner','TABLE','experiences_private.result_audit','INSERT','operation,request_id,result_id,fingerprint,approval'),
('experiences_antique_owner','TABLE','dojo.xp_antique_receipt','SELECT','request_id,digest,response,recorded_at,caller'),
('experiences_antique_owner','TABLE','dojo.xp_antique_receipt','INSERT','request_id,digest,response'),
('experiences_antique_owner','TABLE','dojo.xp_subject','SELECT','id,kind,retired_at'),
('experiences_antique_owner','TABLE','dojo.xp_subject','UPDATE','id'),
('experiences_antique_owner','TABLE','dojo.xp_event','SELECT','id,subject,occurred_on,stop,withdrawn_at'),
('experiences_antique_owner','TABLE','dojo.xp_event','INSERT','subject,kind,occurred_on,stop,actor'),
('experiences_antique_owner','TABLE','dojo.xp_event','UPDATE','id'),
('experiences_antique_owner','TABLE','dojo.xp_reviewer','SELECT','id,identity_kind'),
('experiences_antique_owner','TABLE','dojo.xp_opinion','SELECT','id'),
('experiences_antique_owner','TABLE','dojo.xp_opinion','INSERT','subject,kind,event,reviewer'),
('experiences_antique_owner','TABLE','dojo.xp_revision','INSERT','opinion,kind,revision,effective_on,actor,score,verdict,answer_code,answer_version'),
('experiences_antique_owner','TABLE','dojo.xp_answer','INSERT','opinion,revision,kind,code,version,value'),
('experiences_antique_owner','TABLE','dojo.xp_shopping','SELECT','event,subject,day,specialty,purchased'),
('experiences_antique_owner','TABLE','dojo.xp_shopping','INSERT','event,subject,day,specialty,purchased'),
('experiences_antique_owner','TABLE','dojo.xp_booth','INSERT','visit,label'),
('experiences_antique_owner','TABLE','dojo.xp_find','SELECT','visit,line,title,booth,acquired,price,currency'),
('experiences_antique_owner','TABLE','dojo.xp_find','INSERT','visit,line,title,issue,condition,acquired,booth,specialty,price,currency'),
('experiences_antique_owner','TABLE','dojo.xp_find','UPDATE','line'),
('experiences_antique_owner','TABLE','dojo.xp_find_link','SELECT','visit,line,linked_on,related,gallery'),
('experiences_antique_owner','TABLE','dojo.xp_find_link','INSERT','visit,line,linked_on,related,gallery')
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
 SELECT FROM differences))),
(19,(EXISTS(SELECT FROM unnest(ARRAY['experiences_meal_owner','experiences_antique_owner','experiences_play_owner','experiences_listen_owner','collections_trade_owner','collections_sets_owner','collections_link_owner',CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'collections_runtime_dev' ELSE 'collections_runtime_prod' END]) u(principal_name)
 LEFT JOIN (SELECT oid principal_id,rolname,rolconfig FROM pg_roles) r ON r.rolname=u.principal_name
 WHERE principal_id IS NULL OR rolconfig IS NOT NULL OR (NOT EXISTS(SELECT FROM pg_auth_members WHERE roleid=principal_id AND member='tullyelly_admin'::regrole
    AND grantor='cloud_admin'::regrole AND admin_option AND NOT inherit_option AND NOT set_option)
  OR EXISTS(SELECT FROM pg_auth_members WHERE member=principal_id OR (roleid=principal_id AND
   (member<>'tullyelly_admin'::regrole OR grantor<>'cloud_admin'::regrole OR inherit_option OR set_option)))
  OR EXISTS(SELECT FROM pg_db_role_setting WHERE setrole=principal_id)
  OR EXISTS(SELECT FROM pg_database d CROSS JOIN LATERAL aclexplode(d.datacl) a WHERE a.grantee=principal_id)
  OR (principal_name NOT IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner') AND (
EXISTS(SELECT FROM pg_namespace n CROSS JOIN LATERAL aclexplode(n.nspacl) a WHERE a.grantee=principal_id)
  OR EXISTS(SELECT FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a WHERE a.grantee=principal_id)
  OR EXISTS(SELECT FROM pg_attribute t CROSS JOIN LATERAL aclexplode(t.attacl) a WHERE t.attacl IS NOT NULL AND a.grantee=principal_id)
  OR EXISTS(SELECT FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) a WHERE a.grantee=principal_id AND p.proowner<>principal_id)))) OR ((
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
 WHERE n.nspname IN ('dojo','auth')) IS DISTINCT FROM (CASE principal_name
 WHEN 'collections_link_owner' THEN '67a9f5187fc4a9ec5afafe7905e0e174bd1a9e339d85de0b9dc86f45a6b366cf'
 WHEN 'collections_sets_owner' THEN 'cde1daeaf32dec5d556823662e77b35acc15b252c8da2266468f66209e230d41'
 WHEN 'experiences_meal_owner' THEN 'c7b763a0196796e798c072ef398755d6b2b0b71d5b196d02f2433c21100062cc'
 WHEN 'experiences_play_owner' THEN 'be1c460149b463c463dad62b523fface7ab10e7c3a0f8f0349ffc265dd367998'
 WHEN 'collections_trade_owner' THEN 'ef1f46cbf1e3a9ebacf4bdf4b110b58a36568bf86e6a96b845ba92649bc95345'
 WHEN 'experiences_listen_owner' THEN '16d24de30c6a12ba2b8e276e02bb119e896bf8d8219f4c8b878a131a917b59ef'
 WHEN 'experiences_antique_owner' THEN '216e0891139f3b29ea2e4dbef9350b52002910ef73f1bd8f4623670156e8c490'
 ELSE '6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30' END))))),
(20,(NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename='141_group_owner_rights.sql'
 AND checksum='4363a20318bec6f30fb93930a3942cc8905957b44b7a29c0f97ed16454bf57d4' AND status='applied' AND checksum_algorithm='sha256' AND applied_at IS NOT NULL AND error_message IS NULL))))
 SELECT current_database() db,current_setting('neon.branch_id') branch,count(*) checks,
 array_agg(idx ORDER BY idx) FILTER(WHERE failed IS NOT FALSE) failures FROM checks),
 target AS (SELECT (CASE current_setting('neon.branch_id',true)
 WHEN 'br-crimson-fog-ae22ws22' THEN 'experiences_runtime_dev'
 WHEN 'br-withered-snow-aea0yck6' THEN 'experiences_runtime_prod' END)::name client),
 methods(sig,owner_name,hash) AS (VALUES ('experiences_api.lcs_commit_v1(uuid, text)','experiences_lcs_owner','aea33bba9e015a24465a2d304135d044485a8c674420a198ca782e18d9fc4346'),
('experiences_api.lcs_read_v1(uuid, jsonb)','experiences_lcs_owner','e759bc86159b59e1b3ca1d5791eaa971d9005366653ea8b160540ae41efac4ec'),
('experiences_api.lcs_ready_v1()','experiences_lcs_owner','d5728ca7b2b0203b2ff75305fd9bcf1acbc29349bc8bbdb62cfa6c2378216203'),
('experiences_api.lcs_save_v1(uuid, jsonb, text)','experiences_lcs_owner','5ce3d5e1046654ca2d3b73bb483b6bce3bdedb696bacc9c1031213c82ae731df'),
('experiences_api.postal_commit_v1(uuid, text)','experiences_postal_owner','d1413e511dda53575be99d7fc43892c29056f8b80039f983bf610f2d12898b09'),
('experiences_api.postal_read_v1(uuid, jsonb)','experiences_postal_owner','3e7539cd6037d75d0592de8b30b6c22b6b9efc09d044589b0bbc4ca7564352f1'),
('experiences_api.postal_ready_v1()','experiences_postal_owner','a3f92fd7e8021a199972d7d820e1d8c5702096fb9885c0ce36585f883c01a758'),
('experiences_api.postal_save_v1(uuid, jsonb, text)','experiences_postal_owner','964a8f355582d15012a1bf6f2f20d651771c10c8eae649f971c43fe6c0709570')),
 checks AS (
 SELECT prior.branch,prior.db,prior.failures AS prior_failures,
 prior.checks=20 AND prior.failures IS NULL AND prior.db='tullyelly_db' AND client IS NOT NULL AS history_ok,
 NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '142%') AS ledger_ok,
 EXISTS(SELECT FROM (SELECT current_setting('neon.branch_id') branch, (
WITH subject AS (SELECT (select login from experiences_private.enrollment)::name AS login),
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
FROM functions,databases,schemas,relations) native,(
WITH subject AS (SELECT 'experiences_lcs_owner'::name AS login),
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
FROM functions,databases,schemas,relations) lcs_native,(SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('experiences_lcs_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='experiences_lcs_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) lcs,(
WITH subject AS (SELECT 'experiences_postal_owner'::name AS login),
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
FROM functions,databases,schemas,relations) postal_native,(SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object(
 'schema',n.nspname,'name',p.proname,'oid',p.oid::integer,'args',p.proargtypes::text,
 'returns',p.prorettype::integer,'owner',pg_get_userbyid(p.proowner),'definer',p.prosecdef,
 'config',p.proconfig,'body',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
 'execute',has_function_privilege('experiences_postal_owner',p.oid,'EXECUTE'),
 'direct',coalesce((SELECT jsonb_agg(jsonb_build_array(acl.privilege_type,acl.is_grantable) ORDER BY acl.privilege_type)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=(SELECT oid FROM pg_roles WHERE rolname='experiences_postal_owner')),'[]'::jsonb)
 ) ORDER BY n.nspname,p.oid),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('dojo','auth')) postal) pins
 WHERE native='793a79a611960fa551d8656758b301abc72585a663c1b19162a33fe9a4a6b319'
 AND native=lcs_native AND native=postal_native
 AND lcs='448859b6a7b2588ab01b413b0cb24d238ced3fc1251643b96895ce6b934acc6f'
 AND postal='b58c11e129747c0d1f2e7f20595aa1490c854821251e28ea0085b98b3253a5e1') AS dependencies_ok,
 EXISTS(SELECT FROM pg_constraint WHERE conrelid='experiences_private.enrollment'::regclass
 AND conname='enrollment_target_v1' AND convalidated AND pg_get_constraintdef(oid)=$binding$CHECK ((((branch_id = 'br-crimson-fog-ae22ws22'::text) AND (login = 'experiences_runtime_dev'::name)) OR ((branch_id = 'br-withered-snow-aea0yck6'::text) AND (login = 'experiences_runtime_prod'::name))))$binding$) AS binding_ok,
 EXISTS(SELECT FROM experiences_private.enrollment e JOIN pg_roles r ON r.rolname=e.login
 WHERE e.login=client AND e.actor='3139edc3-2957-4804-aabc-814070eab5d2' AND NOT e.enabled AND r.rolconnlimit=2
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
 OR has_function_privilege(client,p.oid,'EXECUTE') IS DISTINCT FROM false) AS pilot_ok,
 NOT EXISTS(SELECT FROM pg_proc p CROSS JOIN pg_roles r
 WHERE p.pronamespace IN ('experiences_api'::regnamespace,'collections_api'::regnamespace)
 AND r.rolname ~ '^(experiences|collections)_runtime_(dev|prod)$'
 AND has_function_privilege(r.oid,p.oid,'EXECUTE') IS DISTINCT FROM
 (false AND r.rolname=client AND p.oid IN (SELECT to_regprocedure(sig) FROM methods)))
 AND has_schema_privilege(client,'experiences_api','USAGE') IS NOT DISTINCT FROM false
 AND NOT has_schema_privilege(client,'experiences_api','CREATE')
 AND NOT has_schema_privilege(client,'experiences_api','USAGE WITH GRANT OPTION') AS scope_ok,
 (SELECT count(*)=2 AND bool_and(p.proowner='tullyelly_admin'::regrole AND NOT p.prosecdef
 AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp'] AND p.proacl IS NOT NULL
 AND NOT EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner
 AND (p.proname<>'guard_v1' OR a.grantee NOT IN ('experiences_lcs_owner'::regrole,'experiences_postal_owner'::regrole) OR a.is_grantable))
 AND CASE WHEN p.proname='guard_v1' THEN
 has_function_privilege('experiences_lcs_owner',p.oid,'EXECUTE')
 AND has_function_privilege('experiences_postal_owner',p.oid,'EXECUTE')
 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('75de04c867f17add0f26591afa46b52518050588a66193c393d1fd0d0ed1360d', '8276b08a2ccf2e323de42249abef8b7f9a7f4fce694e70a5bcffc50dc20ecfd9')
 ELSE encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('c590163bb25ec25b262de97aca489a544677c4d97057f336b7b7b650a4fdff1e', '5de781e6f9cddd2e0b4e2b30c84d22ba7f3378ba8ced091a8fc97b116aa70c9a') END)
 FROM pg_proc p WHERE p.oid IN ('experiences_private.guard_v1(text,boolean)'::regprocedure,
 'experiences_private.drain_v1()'::regprocedure)) AS guards_ok
 FROM prior CROSS JOIN target)
SELECT * FROM checks) validation;
 IF result.history_ok IS NOT TRUE OR result.ledger_ok IS NOT TRUE
 OR result.dependencies_ok IS NOT TRUE OR result.binding_ok IS NOT TRUE
 OR result.enrollment_ok IS NOT TRUE OR result.membership_ok IS NOT TRUE
 OR result.pilot_ok IS NOT TRUE OR result.scope_ok IS NOT TRUE OR result.guards_ok IS NOT TRUE
 THEN RAISE EXCEPTION '142 effects failed: %',row_to_json(result); END IF;
END $verify$;
COMMIT;
