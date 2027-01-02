-- WU-1663. James only. Add isolated candidate readers without routing changes.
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
LOCK TABLE dojo.bricks_day, dojo.bricks_header, dojo.lcs_day, dojo.lcs_header, dojo.review_reference, dojo.review_subject, dojo.review_type, dojo.set_collector_header, dojo.set_collector_snapshot, dojo.tcdb_trade, dojo.tcdb_trade_day, dojo.usps_day, dojo.usps_header IN SHARE MODE;
LOCK TABLE dojo.xp_alias, dojo.xp_build, dojo.xp_card_set, dojo.xp_dealer, dojo.xp_document, dojo.xp_event, dojo.xp_game, dojo.xp_historical_score, dojo.xp_import_digest, dojo.xp_import_section, dojo.xp_kit, dojo.xp_milestone, dojo.xp_office, dojo.xp_origin, dojo.xp_postal, dojo.xp_restaurant, dojo.xp_shop, dojo.xp_snapshot_trade, dojo.xp_subject, dojo.xp_trade, dojo.xp_visit IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE dojo.xp_opinion,dojo.xp_revision,dojo.xp_reviewer IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE dojo.xp_passage,dojo.xp_passage_subject,dojo.xp_citation,dojo.xp_fragment IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE dojo.tcdb_trade_partner IN SHARE MODE;
DO $trade_readers$
DECLARE result record;
BEGIN
 PERFORM pg_stat_clear_snapshot();
 SELECT * INTO STRICT result FROM (WITH previous AS (WITH previous AS (WITH baseline AS (WITH profile AS (WITH clients(domain,account) AS (
 SELECT 'experiences',login::regrole::oid FROM experiences_private.enrollment
 UNION ALL SELECT 'collections',login::regrole::oid FROM collections_private.enrollment),
 api_plan AS (SELECT account,(domain||'_api')::regnamespace::oid ns,sig::regprocedure::oid fn,
 owner_name::regrole::oid owner_id FROM clients JOIN (VALUES
 ('experiences','experiences_api.lcs_ready_v1()','experiences_lcs_owner'),
 ('experiences','experiences_api.lcs_save_v1(uuid,jsonb,text)','experiences_lcs_owner'),
 ('experiences','experiences_api.lcs_commit_v1(uuid,text)','experiences_lcs_owner'),
 ('experiences','experiences_api.lcs_read_v1(uuid,jsonb)','experiences_lcs_owner'),
 ('experiences','experiences_api.postal_ready_v1()','experiences_postal_owner'),
 ('experiences','experiences_api.postal_save_v1(uuid,jsonb,text)','experiences_postal_owner'),
 ('experiences','experiences_api.postal_commit_v1(uuid,text)','experiences_postal_owner'),
 ('experiences','experiences_api.postal_read_v1(uuid,jsonb)','experiences_postal_owner'),
 ('experiences','experiences_api.meal_ready_v1()','experiences_meal_owner'),
 ('experiences','experiences_api.meal_save_v1(uuid,jsonb,text)','experiences_meal_owner'),
 ('experiences','experiences_api.meal_commit_v1(uuid,text)','experiences_meal_owner'),
 ('experiences','experiences_api.meal_read_v1(uuid,jsonb)','experiences_meal_owner'),
 ('experiences','experiences_api.antique_ready_v1()','experiences_antique_owner'),
 ('experiences','experiences_api.antique_save_v1(uuid,jsonb,text)','experiences_antique_owner'),
 ('experiences','experiences_api.antique_commit_v1(uuid,text)','experiences_antique_owner'),
 ('experiences','experiences_api.antique_read_v1(uuid,jsonb)','experiences_antique_owner'),
 ('experiences','experiences_api.play_ready_v1()','experiences_play_owner'),
 ('experiences','experiences_api.play_save_v1(uuid,jsonb,text)','experiences_play_owner'),
 ('experiences','experiences_api.play_commit_v1(uuid,text)','experiences_play_owner'),
 ('experiences','experiences_api.play_read_v1(uuid,jsonb)','experiences_play_owner'),
 ('experiences','experiences_api.listen_ready_v1()','experiences_listen_owner'),
 ('experiences','experiences_api.listen_save_v1(uuid,jsonb,text)','experiences_listen_owner'),
 ('experiences','experiences_api.listen_commit_v1(uuid,text)','experiences_listen_owner'),
 ('experiences','experiences_api.listen_read_v1(uuid,jsonb)','experiences_listen_owner'),
 ('collections','collections_api.trade_ready_v1()','collections_trade_owner'),
 ('collections','collections_api.trade_save_v1(uuid,jsonb,text)','collections_trade_owner'),
 ('collections','collections_api.trade_commit_v1(uuid,text)','collections_trade_owner'),
 ('collections','collections_api.trade_read_v1(uuid,jsonb)','collections_trade_owner'),
 ('collections','collections_api.sets_ready_v1()','collections_sets_owner'),
 ('collections','collections_api.sets_save_v1(uuid,jsonb,text)','collections_sets_owner'),
 ('collections','collections_api.sets_commit_v1(uuid,text)','collections_sets_owner'),
 ('collections','collections_api.sets_read_v1(uuid,jsonb)','collections_sets_owner'),
 ('collections','collections_api.link_ready_v1()','collections_link_owner'),
 ('collections','collections_api.link_save_v1(uuid,jsonb,text)','collections_link_owner'),
 ('collections','collections_api.link_commit_v1(uuid,text)','collections_link_owner'),
 ('collections','collections_api.link_read_v1(uuid,jsonb)','collections_link_owner')) v(domain,sig,owner_name) USING(domain)),
 inventory AS (
 SELECT 'schema' kind,n.oid obj,a.* FROM pg_namespace n CROSS JOIN LATERAL aclexplode(n.nspacl) a
 UNION ALL SELECT 'function',p.oid,a.* FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) a),
 observed AS (SELECT * FROM inventory WHERE grantee IN (SELECT account FROM clients)),
 planned AS (
 SELECT DISTINCT 'schema'::text kind,ns obj,'tullyelly_admin'::regrole::oid grantor,account grantee,'USAGE'::text privilege_type,false is_grantable FROM api_plan
 UNION ALL SELECT 'function',fn,owner_id,account,'EXECUTE',false FROM api_plan), delta AS (
 (SELECT * FROM observed EXCEPT ALL SELECT * FROM planned)
 UNION ALL (SELECT * FROM planned EXCEPT ALL SELECT * FROM observed)),
 base AS (WITH checked AS (WITH recipients(branch,client,cert,deadline) AS (VALUES ('br-crimson-fog-ae22ws22','collections_runtime_dev','99018d046b3755d1010c00924de0a6690f759ea1f9e356b65b4d1514906520383b5fa4c8cab43ec9eaa3b087a808edbe2ac67358b16422e92ef79b8834a3d70c477b01320dd5d3a9fe796e843a3bbf4052ec918c27195713e35f6900ebf6eeb080d6e57d623e44dd0d44118a41c65675c92b286cccd04974bf4b45f6778d1113945cef48aa885e90beb1d1604701ca0ee21ad755867747ff22f1e4a639a09b5c50e98fc705426566e788cab9d1f4ac4b715e9372d6dad865000806585fa494007b6a1f0bd73dc1b59c7294b57819e330e69c8908f18f32a0b95cd4f73ed0f50f81087e3744fccfd49cc09b3051fa9827c67e6b0af05cd679bf4685d61c991fc1dd99d02d78fc2beb241d26a0335c829f9b8a4aa277e5a608ab9f1bceebbedb8139c112d96f8b3b5ed5ed98f1448cc8bce91fc9a6440ca6ad63f0a8a36a52052fc119659fb8caabb7fb3cae72da64ccbec378a946d058dd79cd37e7f3dff8147a17c39a70f30c0a24a3b4ba444e217412a414659ed542fd02871f2284c4652c2e78be3b1b4f2f64abcc99650011010001b41657553136363320636f6c6c656374696f6e732d6465768901d70413010a004116210485f0aad4be772b5a3134f8ef8fab10ed976383e905026b3755d1021b01050900093a80050b0908070202220206150a09080b020416020301021e07021780000a09108fab10ed976383e9882f0bff5d97a0639eb27eb8e7a5d22b5268952dbb3bca1e8769c204b2854974098fd5f9d9f1465c8b2f01dd4e00e5adf5c2210826be2727bbf29acc7c9b0dbbbff68467413ee3fee4e9fe966bf2848f929b081f9912893af5d9450fcd9a26a64121fee4e9f785f97558630c9e47e2faaca351c36650bf9e614136832d200360d63be439c081ded03281316babdc786036ad588d9e9576a7409dac130347306b325ed95e3ac2d0b3afb823d154d38034566e625f15b0bc8bae917c044fa958c3808e2acde35fa2fa993652cf755f3faefd753ffde04893faa4423e73b0598884b64e7dc74635ef35f0faf842665ddb7cb0ff29c2346c07bae320c43027dcda09cdc44a63cde5a70b3d9cc8b1a5e31a2f6103feccbf8a610b67a820984f0f6fa70ed1cea263fb0c7183f790b6bc85d0fd604bacb2614669086a4c6d8fe0b53b395d76607c555a5c5df0e6fc79f38ef60f0aab77ba42e21ba5a2d45622c612c03a4537df8c701283c85f1f15adc89f018aa9e7f8dcf79589c370a7ac446ec09e0a6de1debdb9018d046b3755d2010c00cf8154f53f1bf34a499cbe9cfcefe4b148cd98b5ed533f5ad8ddb5f9f9e87db2c6e7e129be692b9e36123fe648255a3738ffc6ea19ced9631e321641387f9d0deab57a250ace0ba13ddd4af6481aa05d89132d4d4d6f31ab6d43d8e20053d8d3c0596ec90d90dd92543968cc4f27ed7a229aab4de74949190d401f85190a48509acbe7351ca6b90ce9843276379b1078301eb1511ccca4d571acb7424da22b489ace71f9c91eee818883e6001d8ebde4416605225dd31c930a2f5c0c3ab6669bec4201db3030fd7dd904f7ab67845c25f543c63d1a77f4fb17605eceb4ea86b47e021d0dba8653b67cadfabd3d5b7182a48061ea95d8e933e54ff70de1bd06ebb8ce2521fbdbfd86bfd0ba10268e6bed19cbb12a28bbfbc0365ebfe72844dda93708844dee4d6f035845b10036dc6f82d70e86bb9c422ce03f59b92670a0f9e04c2892a993d471428f0eab6a50983d51000ca99d81a0cc0b3c496e57cec745d3215e5ffa32980d54ef86ed942abddfcb5bb11c45b7bc9568593c8b444d6649dd00110100018901bc0418010a002616210485f0aad4be772b5a3134f8ef8fab10ed976383e905026b3755d2021b0c050900093a80000a09108fab10ed976383e921d80bfe35bd7ffcf3fca0d85bab2592405c45c549fa12ce295e69e905108ef1122737359fb2d429963636e8bb91588d4195b6f277f57639d4b9537e990e87035ba57f6af16cdbd03526d16174e8873d081fca39659b6d59196ae68d8efc01a7468971deb1df5238b84aa59e663b47f85cab9668e1101cecfc1237968b91cd1ba5baef61dadc9e4fff85b65419edcf4e8ea3028d588832a636a505b620b50f496d144b5eb27ad80a1c55c0555461cca4fb1f82e865123e44ed2fedae9a662ba9b7defb8a07d4a678ec6ecb6137c55d6163f88d0fae73a01a932260865e2f6bef1b0a50f62f1c95b434054296a6e2bc7261306f88a2d797bcf134576fc6f7e491e22fd03685e7789e14a33603578c0534841c9570495126c36cbe0e57e0cdd6406f2e438dc47e412efc50a352f2419d18428f6eba068529c672578b7d3b385a10bacc2e3f918b1932460c2cc069d786b7ce94609895080ea229c6617cb69e4f1695ad016eef3f406a371f37207b87351fdd065468ebcad282d9ea49d2a18f42e572e36ccb',1799393361),
('br-withered-snow-aea0yck6','collections_runtime_prod','99018d046b3755d2010c00eb6d19c7ba06b42c5f9c7a76c0abe72db3219ce2b03c2b2b44980375c020625676c52ceecc39d016805d8cc53f25a882367b7a10fca3647c572c9fc733a72659ce003b3f157f1d351a556c71491d3c3192fefbf9c8ec9d5bfe75d820a7160fd47f1b33e820222d53a51299bf1cb048c9e07020143451e7385c23042eacd99f239513ac777e6c19d185e90647e03836fcd19e2a267bece88ee428f59429f86810eeabe2b8887aeeb61616ba5c406d3a90530beed4aa9f6a5b9f3ae81fd266d313f9f1309691310d7449b2946131d4935ac99368a20135c8f2f5b398ce2065377faed81df20faefafeb063b135c876f0e30f5dcaaf613666d4b09ffdda2f29a3566dfd8be99ee826395c39dbd8bbab2582c33064300f349124737a74a0a1a912fc3792d4687576864c72aadc21fb04cc914df8e30fc4317342b81a0ddca73a42de1ab244002d0e05b983ae5b86f13398de51c143ac1a6801b7444a3b7f3bc0c2177b63b7b5cb7f6c88038e3e4cdb135110aebf8c143f5745230a03e3d0653dd7870011010001b41757553136363320636f6c6c656374696f6e732d70726f648901d70413010a004116210487441814c36782e8c9ab3759a78eedbcfb2faff505026b3755d2021b01050900093a80050b0908070202220206150a09080b020416020301021e07021780000a0910a78eedbcfb2faff5d2e10bff4e6d630e598ca6e8f1066fa15d5a8d2ac222b69186f79e078dbc7c9d11b22d084fbfceeaf796718cecd624b18461edb7108a47540766886de7191496f7ca210661c530a2e2e8d9a8acfdcbeb2322447b5a4dc02c6fcd042068656182428f30bac1fa508320bfc4208df22fa370cd3207769ffba56ed2bd7f32429d921a436b794c7754fc0429be407be63d397517da46b1ddcf7213af6777576e430033431d6d3d394688280b67e6b876b2a298d3dccae725794a784542c3cf5476b3be9a5d1d59ae1829f512ceedb3874bb11e4c76807e0780878416d20d3994bd2ac3aa622887eec756b6bd95275ec5b62cd5d55ddb03f1b23eb1622fa14716c2e250ae55a7937a26b5ec8432bbad18da1b137b6719a88a9431645741df33875c5cbb004e7e4426697b4193191d2c9b8546963e57dcd493092ac1033e7807a9b694073d91e4c62f08f2bd399d2f58261d9580233b4ddbf46f4db3222d88ca691c054afae9dd543279af889b74739bec702c6fe6d790a2990330cf58ef9145cdb4b4713c6adfb9018d046b3755d3010c00bb02b1a1cdc74889d6a6a7c77fdb9b7453e23f6dfdcde714e372321bcff7f096f48f2e916f0bd7e6ecb065b484079beb640801b41b83aac6ac4bdecee483c6ed0ee342ecef4466cb107097e56e90bb4e84746a3be6e24db04761dbca19dc0a718ca20264c8b1300bc6a0c450f43c2728f4ac0994426cb9cb3487e9e19d44f8e27aba794d941f701a20e2dea89ef85b001f029ec657d47e25ff658c262beea3d0ff322c8fe6c3993d53c2f1c9ad2a0601a3425407dbeef49d919d1fef80f62c847154526d6817e4a4e29af07198ac7f454cf69813d946ce76bb183ba66e72affb6637c84297a5a2c5ef2b80d932fa567f9bb7dfa5d5a3d7ac0970094e5f4ccf6fd923610a0ed89fe468be63183b756c4766f39e3bbca25960b036bf17ad3084b1f41c2e5afff604ba8c6385a16e3e844fcfadaf184ed78dba6d8098dd6d19b75c843dcacd865e520d158dcb78e19fe48a310df65b14cb04bc21379865eef206ad2c26ecd09207b347d81489e87f3388d079a670f8198a5eea59c71f327ab5bff100110100018901bc0418010a002616210487441814c36782e8c9ab3759a78eedbcfb2faff505026b3755d3021b0c050900093a80000a0910a78eedbcfb2faff59f8e0bfe284f89395a0409ca30d6fcff4896feafb98ef656cf5a6a0c3f58e3d35b9519a9e76c0e133026f251586043c477de95447c4dd2e1758f9a3484d47139067c5a4e3ec1def1ace09e8aedf79a5eda7bde361f1ce1c483a0b106f92435253dd26735d4f52f9b6ac380e5473114d0d150d2488496d13a7b770ed0d15eefd2b1a5282a072c289bc2047c51def35f5aab5bcc6c1b159d1187f52a4b30fa8757f273007d52354a224e469987cd677d08c9f3dd9000cb4ca59ad38595ff09905e9fe87438d9a7111b0d61f8f0eaa330807a402ca8b8f44749725ba7b1545dd61cb5c0b2a82425dae48ca5e0c89e8411344356d5331f76a9408036d42bd6e6156ae2906cc2acd9cf051562954fd4d66f608f7bddbdbc8cf982269682be0c09983a9e02c23e1f77937900119474d124526e418360a28674968b34ba6e814f6b75786d2a7410a3298c2046aa8947b22edf352bb7126c21d280113f022210b1d8b845d81b9d2c00ab6c65a3b7433b6a2b8907d443d7f752b15b96c4a65517b6e8e361b777b0cc',1799393362),
('br-withered-snow-aea0yck6','experiences_runtime_prod','99018d046b3755d4010c009e0232c76cd1d61deb9af4a33078ed792600f3a7577bf63858f20dd2d73bd50a79b922f391914cf1e360fbb49e13c140dae909ead8546bfda754548b2019c5a8b8aa2a2351c1887a730da1afc59f851848c68f165336223f51d293e155fa280fd15088965dfb209f80886a831d2a0eda7c108b7145dc0d0ae6ce9731b5e4d01acfe61d888ed6a796a3939a8b7d895e6610c48efadd23926f9a423aa7e4ca04850da559bdab487557c40ea89e9a24e5481ab0de8971f96b7b75f592b0f24b8166eb8ea84065e0f95cca5215be4605ca06f80609b30dd930f6cabbc3c792fb0670101160eaadebd3364fdbcd0c554b9de79f54844f7ac294966051814d6838868439f210c1a03a3e792057000067b2a73cad0dfd75b135945e88e8a262eaf6b738696782469643decc026eb31a7baefbe817c44ed6c1f50223208f4a6470fc89ea3a7ecd732591d136194fa48a4d61036131ca14a941d37a501b523c288a01910f51900d0f8f358b4b471774b2029e94f5aa53d3ad4cf4ee73be55274ddc0b22250011010001b41757553136363320657870657269656e6365732d70726f648901d70413010a0041162104f55e1e71759897af9594cbe974718aa4df2b2bf805026b3755d4021b01050900093a80050b0908070202220206150a09080b020416020301021e07021780000a091074718aa4df2b2bf855160bfe2ac1288bb10f567e65995d5f9a64316d9197fee80a2a950c4dc0324b23cc8c54c431bf88e003b9ed5277a87cd3b2e8dd4b81c412fb4ac90a33746292fe641df3ede68ff9ec7eec5f4178f3e9379ee00bceacf40ac29b9a015055db2d4b9b41f934967017aa770f92c85674f0b5d64ed5c442daf89d6f3bf82ed3b0d2ab1aa682f4e77e3d5222d7bb157a0f7eacff5e0700f52c34f5a5ac335791f2a38fd4e21497bc45f26dc2bc27c5d2559dbe0f780e5d91f5ae210b188d222279caa50943b68f06a183a3d24f5747aa4f4978108026a516bc0e17dec12557ef352c5c50ccebcc514a24f8d319a1dc84f59bfecb4aafd70a5d49c986f486f95dab306479214e9bb807f8c0f1eafa34f8fde13b2272186d09e0f49a443aee767ecaaf4f83b31a220255b2068d820a2d1a3f29c0dd1c18aa0e9d4bac5e0893cf8dd6bbfbf4311c1422e1b3b974e6a0c850181cd37e2f434f9615ed41f3f2129bdf0730b27de50cf3c448e0b945669aead51b94dd42adfb51de5903bf570e091b360625e0794a4db9018d046b3755d4010c00b870c221e21002c4d9fe56f6eacb8a8163127e5a241342d849b47b902231c18431d6ecc89145b1d349e415a17a374ec584cd6fdd34bbc3a39cccb7a77f266775216c2a5a63a5ed5d547be38e18c58ed4501c61bb898267ac3ce1accb161428102ec11881a3718b3c843a52a534147b4fb66a8cc7c841dd77e9b7e92c0a95aeb53296eafbb03d06858fc4fdf2b987c758f99d20d456655e7d762af0fba84bd1ec001ebea0555385a0cd33657c95002a0bf612050f2edea1419c8eb9917a546fac80f03f1a1e339afc01cfd906b6f8a9f06646592ebff3e0cc8771e9dc5b2afb0f4a34b61920226dab2eb2a0744f39212a8a2e67b0bdab978532c52217dab4289890fe32c22c65dd11239e519a18f1f178b2cb646f47ecb331a12f5a4ffeb233a0b0c241fc85f5fed0a84e8d52cea94d359845a40105b875eca6227a9561b87de03806b58206e82206f86ff5dbaf3ceff9eff348b8832f3c6e0fb74d552ef97af4605bc030d7224daa972b491e0862ff2a1091c0c895cd1594bd5b4a3c8f8da5d500110100018901bc0418010a0026162104f55e1e71759897af9594cbe974718aa4df2b2bf805026b3755d4021b0c050900093a80000a091074718aa4df2b2bf89bc40bfe27966509d51dbfc3b5e91f6bacfe5c8270c97e91e6c2a01c7dfda7879e9981cbc9bd199f763b27f1b6e7e07b727d16cb957a8b273ad988211da8267023775711ef07cdadc6f0d31155f340257e290bff90136104d3fe3f608a1e85319026b30a65367ad7f5ac705b44538331617259f65f73f3f25ad758ae20fbdd8d765883f0ef48e5fb85330f577bc10216c5500b60a8a884bf427a8b0fdde8b604fb47dc9fa4c1ceca0f2a2e8ed55a59082cb363e90d5e38facffeed4e576f3890fdf6311dc9fec3ad3bfa3d8bb5f90d7236876cd55bd3695c22c8eb24caf0002b3febdf6616f7608865ad2ba7b16d98b7f8f0856e8b2a77e3b8eb36426cd34a3026cc6601cb1beca8b167170f16bd2883a0ab08ce26d644b287292e6474de8d5d52c3fdeb2dec85c5176c18facd01f7bd1b77fe4f3129f2c4efdad77758ccbd724b6f5b64068630a65971e5635816c806d5065ff71977487b0a43231ac41fef20f81b529db281a40c9720b9052c10e94151d6cceaa6f41e97f6a6c71d2b47a55f896ed8a8',1799393364)),
 selected AS (SELECT * FROM recipients WHERE branch=current_setting('neon.branch_id')), baseline AS (WITH prior AS (WITH checks(idx,failed) AS (VALUES (1,(EXISTS(WITH expected(filename,checksum) AS (VALUES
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
 AND filename NOT IN ('141_group_owner_rights.sql','142_group_branch_binding.sql','143_group_enrollment.sql','144_group_login.sql','145_group_access.sql','146_experience_public.sql','147_experience_links.sql','148_experience_readers.sql','149_experience_trade_readers.sql'))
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
 WHERE singleton AND NOT enabled AND issued_at IS NOT NULL AND expires_at=r.rolvaliduntil
 AND branch_id=current_setting('neon.branch_id') AND login=CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'collections_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'collections_runtime_prod' END AND actor='3139edc3-2957-4804-aabc-814070eab5d2'
 AND r.rolcanlogin AND NOT (r.rolinherit OR r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls)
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
 OR p.proacl IS NULL OR EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner
 AND NOT EXISTS(SELECT FROM api_plan x WHERE x.fn=p.oid AND x.account=a.grantee)
 AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner'))))
 OR (SELECT count(*) FROM pg_proc WHERE pronamespace IN ('experiences_api'::regnamespace,'collections_api'::regnamespace))<>36)),
(16,(EXISTS(SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE ((n.nspname='collections_private' AND c.relkind='r') OR (n.nspname='experiences_private' AND c.relname='result_audit'))
 AND (c.relowner<>'tullyelly_admin'::regrole OR c.relrowsecurity OR EXISTS(SELECT FROM aclexplode(c.relacl) a WHERE a.grantee<>c.relowner AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner')))
 OR EXISTS(SELECT FROM pg_attribute CROSS JOIN LATERAL aclexplode(attacl) a WHERE attrelid=c.oid AND attacl IS NOT NULL AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner')))
 OR EXISTS(SELECT FROM pg_constraint WHERE conrelid=c.oid AND NOT convalidated)
 OR EXISTS(SELECT FROM pg_index WHERE indrelid=c.oid AND NOT indisvalid)))
 OR EXISTS(SELECT FROM pg_namespace n WHERE n.nspname IN ('collections_private','collections_api') AND
 (n.nspowner<>'tullyelly_admin'::regrole OR EXISTS(SELECT FROM aclexplode(n.nspacl) a WHERE a.grantee<>n.nspowner AND NOT EXISTS(SELECT FROM api_plan x WHERE x.ns=n.oid AND x.account=a.grantee) AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner'))))))),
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
EXISTS(SELECT FROM pg_namespace n CROSS JOIN LATERAL aclexplode(n.nspacl) a WHERE a.grantee=principal_id AND NOT EXISTS(SELECT FROM api_plan x WHERE x.ns=n.oid AND x.account=principal_id))
  OR EXISTS(SELECT FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a WHERE a.grantee=principal_id)
  OR EXISTS(SELECT FROM pg_attribute t CROSS JOIN LATERAL aclexplode(t.attacl) a WHERE t.attacl IS NOT NULL AND a.grantee=principal_id)
  OR EXISTS(SELECT FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) a WHERE a.grantee=principal_id AND p.proowner<>principal_id AND NOT EXISTS(SELECT FROM api_plan x WHERE x.fn=p.oid AND x.account=principal_id))))) OR ((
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
 EXISTS(SELECT FROM dojo.schema_migration WHERE filename='142_group_branch_binding.sql'
 AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL
 AND checksum_algorithm='sha256' AND checksum='6d0f37f9c9cb9c502fbc89de62c703401ede55c82adb9bc809246742d03fdf66') AS ledger_ok,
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
 ELSE r.rolcanlogin AND e.issued_at IS NOT NULL AND e.expires_at=r.rolvaliduntil END) AS enrollment_ok,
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
 EXISTS(SELECT FROM api_plan x WHERE x.account=r.oid AND x.fn=p.oid))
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
 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('75de04c867f17add0f26591afa46b52518050588a66193c393d1fd0d0ed1360d', '8276b08a2ccf2e323de42249abef8b7f9a7f4fce694e70a5bcffc50dc20ecfd9')
 ELSE encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('c590163bb25ec25b262de97aca489a544677c4d97057f336b7b7b650a4fdff1e', '5de781e6f9cddd2e0b4e2b30c84d22ba7f3378ba8ced091a8fc97b116aa70c9a') END)
 FROM pg_proc p WHERE p.oid IN ('experiences_private.guard_v1(text,boolean)'::regprocedure,
 'experiences_private.drain_v1()'::regprocedure)) AS guards_ok
 FROM prior CROSS JOIN target)
SELECT * FROM checks), bindings AS (
 SELECT login,issued_at,expires_at FROM collections_private.enrollment
 UNION ALL SELECT login,issued_at,expires_at FROM experiences_private.enrollment)
SELECT branch,db,(history_ok AND ledger_ok AND dependencies_ok AND binding_ok AND enrollment_ok
 AND membership_ok AND pilot_ok AND scope_ok AND guards_ok) AS closed_ok,(current_setting('neon.branch_id')<>'br-crimson-fog-ae22ws22' OR EXISTS(
 SELECT FROM experiences_private.enrollment WHERE login='experiences_runtime_dev'
 AND issued_at='2027-01-01 01:30:05.746746+00'::timestamptz
 AND expires_at='2027-03-31 06:00:19.647403+00'::timestamptz AND expires_at>clock_timestamp())) AS preserved_ok,
 (SELECT count(*) FROM collections_private.delivery_143)=(SELECT count(*) FROM selected)
 AND (SELECT count(*) FROM dojo.audit_log WHERE request_id LIKE 'WU-1663:143:%')=(SELECT count(*) FROM selected)
 AND EXISTS(SELECT FROM pg_class c WHERE oid='collections_private.delivery_143'::regclass AND relowner='tullyelly_admin'::regrole
 AND relkind='r' AND NOT relrowsecurity AND NOT EXISTS(SELECT FROM aclexplode(c.relacl) WHERE grantee<>c.relowner)
 AND NOT EXISTS(SELECT FROM pg_attribute WHERE attrelid=c.oid AND attacl IS NOT NULL)
 AND NOT EXISTS(SELECT FROM pg_trigger WHERE tgrelid=c.oid))
 AND NOT EXISTS(SELECT FROM selected s WHERE NOT EXISTS(
 SELECT FROM collections_private.delivery_143 d JOIN bindings b ON b.login=d.client JOIN pg_roles r ON r.rolname=b.login
 JOIN dojo.audit_log a ON a.request_id='WU-1663:143:'||s.client
 WHERE d.client=s.client AND r.rolcanlogin AND b.issued_at=d.issued AND b.expires_at=r.rolvaliduntil
 AND b.expires_at=d.issued+interval '2160 hours' AND b.expires_at>clock_timestamp()
 AND auth.pgp_key_id(d.packet)=auth.pgp_key_id(decode(s.cert,'hex'))
 AND a.actor_user_id='3139edc3-2957-4804-aabc-814070eab5d2' AND a.action='groups.credential.stage.v1' AND a.feature_key='groups.credential.stage.v1' AND a.effect='success'
 AND a.meta=jsonb_build_object('enabled',false,'host','pending','sha256',encode(sha256(d.packet),'hex')))) AS packet_ok,
 EXISTS(SELECT FROM dojo.schema_migration WHERE filename='143_group_enrollment.sql' AND checksum='89420608025e7c25f89a271e003304ec88ec7a86e2c317dbb77b8c019d00e878'
 AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL) AS recorded_ok
 FROM baseline), targets(branch,client,expiry) AS (VALUES
 ('br-crimson-fog-ae22ws22','collections_runtime_dev','2027-04-01 07:47:08+00'::timestamptz),
 ('br-withered-snow-aea0yck6','collections_runtime_prod','2027-04-01 07:48:55+00'::timestamptz),
 ('br-withered-snow-aea0yck6','experiences_runtime_prod','2027-04-01 07:48:55+00'::timestamptz),
 ('br-crimson-fog-ae22ws22','experiences_runtime_dev','2027-03-31 06:00:19.647403+00'::timestamptz)),
 local_roles AS (SELECT t.*,r.oid FROM targets t JOIN pg_roles r ON r.rolname=t.client
 WHERE t.branch=current_setting('neon.branch_id') AND r.rolcanlogin=(true)
 AND r.rolvaliduntil=t.expiry AND t.expiry>clock_timestamp() AND r.rolconnlimit=2
 AND r.rolconfig IS NULL AND NOT (r.rolsuper OR r.rolinherit OR r.rolcreaterole OR r.rolcreatedb
 OR r.rolreplication OR r.rolbypassrls) AND has_database_privilege(r.oid,current_database(),'CONNECT')
 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid OR (roleid=r.oid AND member<>'tullyelly_admin'::regrole))
 AND NOT EXISTS(SELECT FROM pg_db_role_setting WHERE setrole=r.oid))
SELECT checked.*,(EXISTS(SELECT FROM dojo.schema_migration WHERE filename='144_group_login.sql' AND checksum='726ef0e44c65ad043b856421cb0358609c022cf1c96a23f3b0bd780389a73ebd'
 AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)) AS slot_ok,
 (SELECT count(*) FROM local_roles)=2 AND NOT EXISTS(
 SELECT FROM local_roles l JOIN pg_namespace n ON n.nspname NOT IN ('pg_catalog','information_schema','public')
 WHERE n.nspname !~ '^pg_(temp|toast)' AND (has_schema_privilege(l.oid,n.oid,'CREATE') OR has_schema_privilege(l.oid,n.oid,'USAGE')
 IS DISTINCT FROM EXISTS(SELECT FROM api_plan x WHERE x.account=l.oid AND x.ns=n.oid))) AS isolation_ok,
 NOT EXISTS(SELECT FROM local_roles l CROSS JOIN pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname !~ '^pg_(temp|toast)'
 AND CASE WHEN c.relkind='S' THEN has_sequence_privilege(l.oid,c.oid,'USAGE,SELECT,UPDATE')
 WHEN c.relkind IN ('r','p','v','m','f') THEN has_table_privilege(l.oid,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
 OR has_any_column_privilege(l.oid,c.oid,'SELECT,INSERT,UPDATE,REFERENCES') ELSE false END) AS tables_ok,
 NOT EXISTS(SELECT FROM local_roles l CROSS JOIN pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('collections_api','experiences_api') AND has_function_privilege(l.oid,p.oid,'EXECUTE') IS DISTINCT FROM
 EXISTS(SELECT FROM api_plan x WHERE x.account=l.oid AND x.fn=p.oid)) AS methods_ok
 FROM checked)
 SELECT base.*,(EXISTS(SELECT FROM dojo.schema_migration WHERE filename='145_group_access.sql' AND checksum='d459e3f15d6f647eac7faf7eca4849f272e0a33b23d088fefa329c31c9f1f3c9'
 AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)) AS access_ledger_ok,
 (SELECT count(*) FROM planned)=38 AND NOT EXISTS(SELECT FROM delta)
 AND NOT EXISTS(SELECT FROM api_plan x JOIN pg_proc p ON p.oid=x.fn JOIN pg_namespace n ON n.oid=x.ns
 WHERE p.proowner<>x.owner_id OR p.pronamespace<>x.ns OR NOT p.prosecdef OR n.nspowner<>'tullyelly_admin'::regrole
 OR EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner AND a.grantee<>x.account))
 AND NOT EXISTS(SELECT FROM clients c CROSS JOIN pg_class t CROSS JOIN LATERAL aclexplode(t.relacl) a WHERE a.grantee=c.account)
 AND NOT EXISTS(SELECT FROM clients c CROSS JOIN pg_attribute t CROSS JOIN LATERAL aclexplode(t.attacl) a WHERE t.attacl IS NOT NULL AND a.grantee=c.account)
 AS access_ok FROM base), comparisons AS (
(WITH expected AS (
VALUES
('agents','save-point','minecraft','minecraft',4,'0719d9e5eb3a8ccf65590f7c215653d59c5d5754c4ce9f0a4fe536a445de09db','efdf8153ff31f520c8c5f376b8b9927776a22acdcf2079ef5ad0902dfc3d65b2',1820,2552),
('call-a-save-point','save-point','mewgenics','mewgenics',1,'7bd72d176ae9e4ccc04be997ea0244edb66fdd1907f88cdd3db7cd222f4957c8','a728ee48766bf892c06e761979837dcf1ab1468b5eb8b1dbf8232d6da310e458',133,1663),
('day-two','save-point','gta-vi','gta-vi',2,'1da7787ecee4760f6b6ea20b35ecf30c97d351c864303918c7d3f076871560f8','373884f5b1f7177101bf32f076d893f2b21a8ac2c236aa477b75cbffab6e3254',228,821),
('deadpool-chrome','table-schema','10','harvest-bread',2,'30821607d5b2c18c4f7398356c7935436e90108746c41763d17fc3013f5825f1','83da76568054e538b488037c2ea6abf578b0b3816d11da0e356aa77d615f97e1',1498,2009),
('desolation-of-smaug','save-point','gta-vi','gta-vi',3,'c3b43b923ddee87e5341fbed939cc8b60f6c642920abf94dd7e779ca15666f20','9e8dd1f8bec1196a8ae300ddaf8a01db4153777283c6b7022d0b79b11f68aab2',3196,3647),
('dr-no','save-point','gta-vi','gta-vi',2,'74d3e0d8aec871349e1692b98b536bc2a5d8a3b0fbb7ced78cfd9a8a76a9d41d','4bea2cc645dbf0f327c922a669f4755643717f1764486bdd9117de151e7457f2',656,917),
('draft','table-schema','2','draft-gastropub',1,'e8feb4c9777da954c5ba3ab24dc08ae5e3232a426370ada57f2dd42a3e1b8aec','d5042f727cd33d6969ebdb1a7dddac03069ddefe024717ea87353cbbb293694c',126,1344),
('gta-vi-released','save-point','gta-vi','gta-vi',2,'3913f241454c7c63d88512b14880a3ab7e8de8674ee453a0dd1bed4c1fd35a01','ff26ea8ac015337b61984deccccd7013d02a2fdf788f7c5265281f95496b25cc',1323,2092),
('have-box-will-travel','golden-age','antique-up','antique-up',2,'90f5388b6cf72868cbbf75d64f119f606a8a5594ca4f29273a9747b8ced2501b','c166f9a881d0bd8962ef9d087da3c87e839907429c441d396c90fd369ed4861a',598,1593),
('interviews','save-point','gta-vi','gta-vi',4,'5cd4c7822c2d6d3fb7a7fc7ad8ceff9b29e281817de973decd9fc1fa4e7e1ecf','72daa4ecf51fe6e19f5a2a3e09fbcfc5d0ab5b224a65112b0787f434637758c6',2585,2966),
('self-care','golden-age','originals','originals',2,'da89028e70f9cb444f175b61112b3069ae00487fddc366f6963ccb0865a40e6f','7e0372feb8b4885862a5576b647d0502f0733b5515eb33fc66a1b7ff5f3e58e8',675,2076),
('skyfall','save-point','gta-vi','gta-vi',1,'bf9032d61d06d884ab5ff1ec14f0b3ab99f1d1e75f92a86bbfd537aa77f3a69e','a0fe67a991d2e089d321fa73f0160a54dc511060662bdbae8293ad3b5fcdf750',112,441),
('skyfall','save-point','gta-vi','gta-vi',3,'bf9032d61d06d884ab5ff1ec14f0b3ab99f1d1e75f92a86bbfd537aa77f3a69e','12fab7ab676dc86dfedfb2dc45ede24b0047f5f9bb91d2dd940432d143f01917',1761,2492),
('trouble-mountain','save-point','gta-vi','gta-vi',2,'9957647d41c0275ca73f24c289963df60f21442399a589b56777d25f6a2c1e29','cb087ded6641d71a289e22bba6cb5114473b6a9f89d7d0a6acdf0cb334b40a6a',696,1043),
('usa-usa-usa','table-schema','1','colossal-cafe',2,'1540abd0c9535e38833f25e3f1fe4439ab322f7ae05b7fa66dde7aa7208dede0','17a66d499c1ee4bfe26defc247247f2901d65242051e32939c1099b8696d24c0',528,1334),
('wuthering-heights','golden-age','half-price','half-price',4,'6b9e272df35116ec2a92cf04b5d0c103197b8a7513ab1f53217cff00985f004e','b12daa9b0ce02c6815a82be7fd5bb0e391576328a2f7eb890fd0f2837ae73a64',1433,2334)
), actual AS (SELECT slug,kind,token,external_key,ordinal,file_hash,section_hash,first_byte,end_byte FROM dojo.xp_import_section )
SELECT 'import_section' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT 'review_type',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.review_type
UNION ALL
SELECT 'review_subject',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.review_subject
UNION ALL
SELECT 'review_reference',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.review_reference
UNION ALL
SELECT 'lcs_header',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.lcs_header
UNION ALL
SELECT 'usps_header',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.usps_header
UNION ALL
SELECT 'bricks_header',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.bricks_header
UNION ALL
SELECT 'lcs_day',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.lcs_day
UNION ALL
SELECT 'usps_day',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.usps_day
UNION ALL
SELECT 'bricks_day',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.bricks_day
UNION ALL
SELECT 'tcdb_trade',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.tcdb_trade
UNION ALL
SELECT 'tcdb_trade_day',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.tcdb_trade_day
UNION ALL
SELECT 'set_collector_header',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.set_collector_header
UNION ALL
SELECT 'set_collector_snapshot',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.set_collector_snapshot
), actual AS (SELECT relation_name,source_id,created_at,created_by,updated_at,updated_by FROM dojo.xp_origin )
SELECT 'origin' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT 'review_type',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.review_type src
UNION ALL
SELECT 'review_subject',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.review_subject src
UNION ALL
SELECT 'review_reference',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.review_reference src
UNION ALL
SELECT 'lcs_header',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.lcs_header src
UNION ALL
SELECT 'usps_header',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.usps_header src
UNION ALL
SELECT 'bricks_header',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.bricks_header src
UNION ALL
SELECT 'lcs_day',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.lcs_day src
UNION ALL
SELECT 'usps_day',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.usps_day src
UNION ALL
SELECT 'bricks_day',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.bricks_day src
UNION ALL
SELECT 'tcdb_trade',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.tcdb_trade src
UNION ALL
SELECT 'tcdb_trade_day',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.tcdb_trade_day src
UNION ALL
SELECT 'set_collector_header',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.set_collector_header src
UNION ALL
SELECT 'set_collector_snapshot',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.set_collector_snapshot src
), actual AS (SELECT relation_name,source_id,digest FROM dojo.xp_import_digest )
SELECT 'import_digest' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT t.slug,s.external_id,s.name,s.url FROM dojo.review_subject s JOIN dojo.review_type t ON t.id=s.review_type_id
UNION ALL SELECT 'lcs',lcs_slug,lcs_name,url FROM dojo.lcs_header
UNION ALL SELECT 'usps',city_slug,city_name,NULL FROM dojo.usps_header
UNION ALL SELECT 'bricks',lego_id,set_name,NULL FROM dojo.bricks_header
UNION ALL SELECT 'trade',trade_id,NULL,NULL FROM dojo.tcdb_trade
UNION ALL SELECT 'sets',set_slug,set_name,tcdb_set_url FROM dojo.set_collector_header
), actual AS (SELECT kind,canonical,display_name,url FROM dojo.xp_subject )
SELECT 'subject' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT kind,'canonical',canonical,id,'original key' FROM dojo.xp_subject
UNION ALL SELECT t.slug,'review_subject',s.id::text,x.id,'legacy subject'
 FROM dojo.review_subject s JOIN dojo.review_type t ON t.id=s.review_type_id
 JOIN dojo.xp_subject x ON (x.kind,x.canonical)=(t.slug,s.external_id)
UNION ALL SELECT m.kind,'mdx',m.token,x.id,m.slug
 FROM dojo.xp_import_section m JOIN dojo.xp_subject x ON (x.kind,x.canonical)=(m.kind,m.external_key)
 WHERE m.kind='table-schema'
), actual AS (SELECT kind,namespace,token,subject,evidence FROM dojo.xp_alias )
SELECT 'alias' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.id,s.id,s.city,s.state FROM dojo.lcs_header s JOIN dojo.xp_subject x ON x.kind='lcs' AND x.canonical=s.lcs_slug
), actual AS (SELECT subject,legacy_id,city,state FROM dojo.xp_shop )
SELECT 'shop' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.id,s.id,s.state FROM dojo.usps_header s JOIN dojo.xp_subject x ON x.kind='usps' AND x.canonical=s.city_slug
), actual AS (SELECT subject,legacy_id,state FROM dojo.xp_office )
SELECT 'office' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.id,s.id,s.subset,s.lego_id,s.tag,s.piece_count FROM dojo.bricks_header s JOIN dojo.xp_subject x ON x.kind='bricks' AND x.canonical=s.lego_id
), actual AS (SELECT subject,legacy_id,subset,lego_id,tag,pieces FROM dojo.xp_kit )
SELECT 'kit' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.id,s.id FROM dojo.tcdb_trade s JOIN dojo.xp_subject x ON x.kind='trade' AND x.canonical=s.trade_id
), actual AS (SELECT subject,trade_pk FROM dojo.xp_trade )
SELECT 'trade' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.id,s.id FROM dojo.set_collector_header s JOIN dojo.xp_subject x ON x.kind='sets' AND x.canonical=s.set_slug
), actual AS (SELECT subject,header FROM dojo.xp_card_set )
SELECT 'card_set' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT id FROM dojo.xp_subject WHERE kind='save-point'
), actual AS (SELECT subject FROM dojo.xp_game )
SELECT 'game' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT id FROM dojo.xp_subject WHERE kind='table-schema'
), actual AS (SELECT subject FROM dojo.xp_restaurant )
SELECT 'restaurant' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT id FROM dojo.xp_subject WHERE kind='golden-age'
), actual AS (SELECT subject FROM dojo.xp_dealer )
SELECT 'dealer' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.subject,'lcs',d.visit_date,row_number() OVER (PARTITION BY x.subject,d.visit_date ORDER BY d.id)::integer,
 d.created_at,coalesce(d.created_by,'unknown'),'lcs_day',d.id::bigint
 FROM dojo.lcs_day d JOIN dojo.xp_shop x ON x.legacy_id=d.lcs_header_id
UNION ALL
SELECT x.subject,'usps',d.visit_date,row_number() OVER (PARTITION BY x.subject,d.visit_date ORDER BY d.id)::integer,
 d.created_at,coalesce(d.created_by,'unknown'),'usps_day',d.id::bigint
 FROM dojo.usps_day d JOIN dojo.xp_office x ON x.legacy_id=d.usps_header_id
UNION ALL
SELECT x.subject,'bricks',d.build_date,row_number() OVER (PARTITION BY x.subject,d.build_date ORDER BY d.id)::integer,
 d.created_at,coalesce(d.created_by,'unknown'),'bricks_day',d.id::bigint
 FROM dojo.bricks_day d JOIN dojo.xp_kit x ON x.legacy_id=d.bricks_header_id
UNION ALL
SELECT x.subject,'trade',d.trade_date,row_number() OVER (PARTITION BY x.subject,d.trade_date ORDER BY d.id)::integer,
 d.created_at,coalesce(d.created_by,'unknown'),'tcdb_trade_day',d.id::bigint
 FROM dojo.tcdb_trade_day d JOIN dojo.tcdb_trade h ON h.trade_id=d.trade_id JOIN dojo.xp_trade x ON x.trade_pk=h.id
), actual AS (SELECT subject,kind,occurred_on,stop,logged_at,actor,source_table,source_id FROM dojo.xp_event )
SELECT 'event' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT e.id,e.subject,d.visit_date FROM dojo.xp_event e JOIN dojo.lcs_day d ON e.source_table='lcs_day' AND e.source_id=d.id
), actual AS (SELECT event,subject,day FROM dojo.xp_visit )
SELECT 'visit' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT e.id,e.subject,d.visit_date FROM dojo.xp_event e JOIN dojo.usps_day d ON e.source_table='usps_day' AND e.source_id=d.id
), actual AS (SELECT event,subject,day FROM dojo.xp_postal )
SELECT 'postal' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT e.id,e.subject,d.build_date,d.bags FROM dojo.xp_event e JOIN dojo.bricks_day d ON e.source_table='bricks_day' AND e.source_id=d.id
), actual AS (SELECT event,subject,day,bags FROM dojo.xp_build )
SELECT 'build' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT e.id,e.subject,d.trade_date,d.side FROM dojo.xp_event e JOIN dojo.tcdb_trade_day d ON e.source_table='tcdb_trade_day' AND e.source_id=d.id
), actual AS (SELECT event,subject,day,side FROM dojo.xp_milestone )
SELECT 'milestone' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT 'lcs_header',h.id::bigint,x.id,NULL::text,h.rating,'undated' FROM dojo.lcs_header h
 JOIN dojo.xp_subject x ON x.kind='lcs' AND x.canonical=h.lcs_slug WHERE h.rating IS NOT NULL
UNION ALL
SELECT 'usps_header',h.id::bigint,x.id,NULL::text,h.rating,'undated' FROM dojo.usps_header h
 JOIN dojo.xp_subject x ON x.kind='usps' AND x.canonical=h.city_slug WHERE h.rating IS NOT NULL
UNION ALL
SELECT 'bricks_header',h.id::bigint,x.id,NULL::text,h.review_score,'undated' FROM dojo.bricks_header h
 JOIN dojo.xp_subject x ON x.kind='bricks' AND x.canonical=h.lego_id WHERE h.review_score IS NOT NULL
UNION ALL
SELECT 'set_collector_header',h.id::bigint,x.id,NULL::text,h.rating,'undated' FROM dojo.set_collector_header h
 JOIN dojo.xp_subject x ON x.kind='sets' AND x.canonical=h.set_slug WHERE h.rating IS NOT NULL
UNION ALL
SELECT 'review_reference',r.id,a.subject,r.rating_raw,r.rating_numeric,
 CASE WHEN r.post_slug IN ('draft','usa-usa-usa') THEN 'aggregate' ELSE 'unknown' END
 FROM dojo.review_reference r JOIN dojo.xp_alias a ON a.namespace='review_subject' AND a.token=r.review_subject_id::text
 WHERE r.rating_raw IS NOT NULL OR r.rating_numeric IS NOT NULL
), actual AS (SELECT source_table,source_id,subject,raw_score,score,attribution FROM dojo.xp_historical_score )
SELECT 'historical_score' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT s.id,t.id,'legacy-related' FROM dojo.set_collector_snapshot s JOIN dojo.tcdb_trade t ON t.trade_id=s.tcdb_trade_id
), actual AS (SELECT snapshot,trade,evidence FROM dojo.xp_snapshot_trade )
SELECT 'snapshot_trade' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT DISTINCT r.post_slug,r.post_url,r.post_title,r.post_date,m.file_hash,'published'
 FROM dojo.review_reference r JOIN dojo.xp_import_section m ON m.slug=r.post_slug
), actual AS (SELECT slug,url,title,published_on,source_hash,status FROM dojo.xp_document )
SELECT 'document' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT d.id,m.ordinal,m.section_hash,m.first_byte,m.end_byte
 FROM dojo.xp_document d JOIN dojo.xp_import_section m USING(slug)
), actual AS (SELECT document,ordinal,section_hash,start_offset,end_offset FROM dojo.xp_passage )
SELECT 'passage' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT document,'release-section-'||ordinal,id FROM dojo.xp_passage
), actual AS (SELECT document,anchor,passage FROM dojo.xp_fragment )
SELECT 'fragment' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT p.id,x.id FROM dojo.xp_document d JOIN dojo.xp_import_section m USING(slug)
 JOIN dojo.xp_passage p ON p.document=d.id AND p.ordinal=m.ordinal
 JOIN dojo.xp_subject x ON (x.kind,x.canonical)=(m.kind,m.external_key)
), actual AS (SELECT passage,target FROM dojo.xp_passage_subject )
SELECT 'passage_subject' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT r.id,a.subject,p.id,r.section_ordinal
 FROM dojo.review_reference r JOIN dojo.xp_alias a ON a.namespace='review_subject' AND a.token=r.review_subject_id::text
 JOIN dojo.xp_document d ON d.slug=r.post_slug JOIN dojo.xp_passage p ON p.document=d.id
 JOIN dojo.xp_passage_subject ps ON ps.passage=p.id AND ps.target=a.subject
 WHERE d.slug<>'skyfall' OR p.ordinal=r.section_ordinal
), actual AS (SELECT reference_id,subject,passage,original_ordinal FROM dojo.xp_citation )
SELECT 'citation' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(SELECT 'coverage' AS relation_name, count(*) AS differences FROM (
 SELECT id FROM dojo.review_reference EXCEPT SELECT reference_id FROM dojo.xp_citation
) missing)
UNION ALL
(SELECT 'conservation' AS relation_name, count(*) AS differences FROM (VALUES
 ((SELECT count(*) FROM dojo.xp_event),(SELECT count(*) FROM dojo.lcs_day)+(SELECT count(*) FROM dojo.bricks_day)+(SELECT count(*) FROM dojo.usps_day)+(SELECT count(*) FROM dojo.tcdb_trade_day)),
 ((SELECT count(*) FROM dojo.xp_snapshot_trade),(SELECT count(*) FROM dojo.set_collector_snapshot WHERE tcdb_trade_id IS NOT NULL)),
 ((SELECT count(*) FROM dojo.xp_passage_subject),(SELECT count(*) FROM dojo.xp_passage)),
 ((SELECT count(*) FROM dojo.xp_alias WHERE namespace='mdx'),3::bigint),
 ((SELECT count(*) FROM dojo.xp_subject),(SELECT count(*) FROM dojo.review_subject)+(SELECT count(*) FROM dojo.lcs_header)+(SELECT count(*) FROM dojo.usps_header)+(SELECT count(*) FROM dojo.bricks_header)+(SELECT count(*) FROM dojo.tcdb_trade)+(SELECT count(*) FROM dojo.set_collector_header))
) c(actual,expected) WHERE actual<>expected)
)
SELECT profile.*,(NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '146%' AND filename<>'146_experience_public.sql') AND EXISTS(SELECT FROM dojo.schema_migration WHERE filename='146_experience_public.sql'
 AND checksum='769dc53944ed5749527a6f7d4f947933edd14c58adabc313cefb916236001485' AND checksum_algorithm='sha256' AND status='applied'
 AND applied_at IS NOT NULL AND error_message IS NULL)) AS publication_ledger_ok,
 (SELECT count(*)=27 AND bool_and(differences=0) FROM comparisons) AS parity_ok,
 (SELECT count(*)=3 FROM pg_attrdef d JOIN pg_attribute a
 ON a.attrelid=d.adrelid AND a.attnum=d.adnum
 WHERE d.adrelid IN ('dojo.xp_subject'::regclass,'dojo.xp_event'::regclass,'dojo.xp_revision'::regclass)
 AND a.attname='public' AND a.attnotnull AND pg_get_expr(d.adbin,d.adrelid)='true') AS defaults_ok,
 (NOT EXISTS(SELECT FROM pg_trigger WHERE NOT tgisinternal AND tgrelid IN
 ('dojo.xp_subject'::regclass,'dojo.xp_event'::regclass,'dojo.xp_revision'::regclass))
 AND NOT EXISTS(SELECT FROM dojo.xp_subject WHERE public IS DISTINCT FROM true OR retired_at IS NOT NULL)
 AND NOT EXISTS(SELECT FROM dojo.xp_event WHERE public IS DISTINCT FROM true OR withdrawn_at IS NOT NULL
 OR source_id IS NULL OR source_table NOT IN ('bricks_day','lcs_day','usps_day','tcdb_trade_day'))
 AND NOT EXISTS(SELECT FROM dojo.xp_opinion) AND NOT EXISTS(SELECT FROM dojo.xp_revision)
 AND (SELECT count(*)=1 AND bool_and(identity_kind='owner') FROM dojo.xp_reviewer)) AS imported_ok
FROM profile), comparison AS (-- WU-1663. Shadow projection only. Only cited published passages contribute reviews.
WITH active AS (
 SELECT id,kind,canonical,display_name FROM dojo.xp_subject
 WHERE public AND retired_at IS NULL
), events AS (
 SELECT s.*,e.id event,e.occurred_on FROM active s
 JOIN dojo.xp_event e ON e.subject=s.id WHERE e.public AND e.withdrawn_at IS NULL
), candidate AS (
 SELECT s.occurred_on AS activity_date,
    'tcdb_trade'::text AS activity_type,
    day.side AS activity_subtype,
    s.canonical AS source_id,
    partner.tcdb_username AS title,
        CASE
            WHEN day.side = 'sent'::text THEN trade.sent
            ELSE trade.received
        END::bigint AS activity_value,
    '/cardattack/tcdb-trades/'::text || s.canonical AS destination_path,
    jsonb_strip_nulls(jsonb_build_object('tradePartnerId', partner.id, 'tcdbUsername', partner.tcdb_username, 'sent', trade.sent, 'received', trade.received)) AS metadata
   FROM events s
 JOIN dojo.xp_milestone day ON day.event=s.event
 JOIN dojo.xp_trade x ON x.subject=s.id
 JOIN dojo.tcdb_trade trade ON trade.id=x.trade_pk
 JOIN dojo.tcdb_trade_partner partner ON partner.id=trade.trade_partner_id
 WHERE s.kind='trade' AND day.side IN ('sent','received')
UNION ALL
 SELECT s.occurred_on AS activity_date,
    'lcs_visit'::text AS activity_type,
    NULL::text AS activity_subtype,
    s.canonical AS source_id,
    s.display_name AS title,
    NULL::bigint AS activity_value,
    '/cardattack/lcs/'::text || s.canonical AS destination_path,
    jsonb_strip_nulls(jsonb_build_object('city', header.city, 'state', header.state, 'rating', h.score)) AS metadata
   FROM events s
 JOIN dojo.xp_shop header ON header.subject=s.id
 JOIN dojo.xp_visit day ON day.event=s.event
 LEFT JOIN dojo.xp_historical_score h ON h.subject=s.id AND h.source_table='lcs_header'
 AND h.source_id=header.legacy_id AND h.attribution='undated'
 WHERE s.kind='lcs'
UNION ALL
 SELECT s.occurred_on AS activity_date,
    'usps_visit'::text AS activity_type,
    NULL::text AS activity_subtype,
    s.canonical AS source_id,
    s.display_name AS title,
    NULL::bigint AS activity_value,
    '/cardattack/usps/'::text || s.canonical AS destination_path,
    jsonb_build_object('state', header.state, 'rating', h.score) AS metadata
   FROM events s
 JOIN dojo.xp_office header ON header.subject=s.id
 JOIN dojo.xp_postal day ON day.event=s.event
 LEFT JOIN dojo.xp_historical_score h ON h.subject=s.id AND h.source_table='usps_header'
 AND h.source_id=header.legacy_id AND h.attribution='undated'
 WHERE s.kind='usps'
UNION ALL
 SELECT s.occurred_on AS activity_date,
    'bricks_build'::text AS activity_type,
    header.subset AS activity_subtype,
    s.canonical AS source_id,
    s.display_name AS title,
    NULL::numeric AS activity_value,
    '/unclejimmy/bricks/'::text || s.canonical AS destination_path,
    jsonb_strip_nulls(jsonb_build_object('bags', day.bags, 'pieces', header.pieces)) AS metadata
   FROM events s
 JOIN dojo.xp_kit header ON header.subject=s.id
 JOIN dojo.xp_build day ON day.event=s.event
 WHERE s.kind='bricks'
UNION ALL
 SELECT snapshot.snapshot_date AS activity_date,
    'set_collector'::text AS activity_type,
    NULL::text AS activity_subtype,
    s.canonical AS source_id,
    s.display_name AS title,
    snapshot.cards_owned AS activity_value,
    '/cardattack/set-collector/'::text || s.canonical AS destination_path,
    jsonb_strip_nulls(jsonb_build_object('cardsOwned', snapshot.cards_owned, 'totalCards', header.total_cards, 'tradeId', snapshot.tcdb_trade_id)) AS metadata
   FROM active s
 JOIN dojo.xp_card_set x ON x.subject=s.id
 JOIN dojo.set_collector_header header ON header.id=x.header
 JOIN dojo.set_collector_snapshot snapshot ON snapshot.set_collector_header_id=x.header
 WHERE s.kind='sets'
UNION ALL
 SELECT d.published_on, 'review'::text, s.kind, s.canonical, coalesce(s.display_name,d.title),
 h.score,d.url,jsonb_strip_nulls(jsonb_build_object('reviewType',t.label,'rating',h.raw_score,'chronicleTitle',d.title))
 FROM dojo.xp_citation c
 JOIN active s ON s.id=c.subject
 JOIN dojo.review_type t ON t.slug=s.kind
 JOIN dojo.xp_passage p ON p.id=c.passage
 JOIN dojo.xp_document d ON d.id=p.document
 LEFT JOIN dojo.xp_historical_score h ON h.source_table='review_reference'
 AND h.source_id=c.reference_id AND h.subject=s.id
 WHERE p.verified AND d.status='published' AND d.published_on<=(now() AT TIME ZONE 'America/Chicago')::date
), live AS (
 SELECT activity_date,activity_type,activity_subtype,source_id,title,activity_value,destination_path,metadata
 FROM dojo.v_shaolin_site_activity
), missing AS (TABLE live EXCEPT ALL TABLE candidate),
extra AS (TABLE candidate EXCEPT ALL TABLE live)
SELECT current_setting('neon.branch_id') branch,
 (SELECT count(*) FROM live) live_rows,(SELECT count(*) FROM candidate) projected_rows,
 (SELECT count(*) FROM missing) missing_rows,(SELECT count(*) FROM extra) extra_rows)
SELECT b.*,(NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '147%' AND filename<>'147_experience_links.sql') AND EXISTS(SELECT FROM dojo.schema_migration WHERE filename='147_experience_links.sql'
 AND checksum='5a979ab9770773900f84fbe4155107712e0bd23ad16316e7f1f8015d0ce8f6f6' AND checksum_algorithm='sha256' AND status='applied'
 AND applied_at IS NOT NULL AND error_message IS NULL)) AS links_ledger_ok,
 (a.live_rows=a.projected_rows AND a.missing_rows=0 AND a.extra_rows=0) AS activity_ok,
 (NOT EXISTS(SELECT FROM pg_trigger WHERE NOT tgisinternal
 AND tgrelid IN ('dojo.xp_document'::regclass,'dojo.xp_passage'::regclass))
 AND (SELECT count(*)=15 FROM dojo.xp_document)
 AND (SELECT count(*)=15 AND count(DISTINCT passage)=15 FROM dojo.xp_citation)
 AND (SELECT count(*)=16 AND bool_and(p.verified=(true AND EXISTS(
 SELECT FROM dojo.xp_citation c WHERE c.passage=p.id))) FROM dojo.xp_passage p)) AS links_ok
FROM baseline b CROSS JOIN comparison a)
SELECT previous.*,(NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '148%' AND filename<>'148_experience_readers.sql') AND EXISTS(SELECT FROM dojo.schema_migration WHERE filename='148_experience_readers.sql'
 AND checksum='967538dce965b8fb42c3f8572957be46e3de351494f1c3c0fd0c9d4f22c79e54' AND checksum_algorithm='sha256' AND status='applied'
 AND applied_at IS NOT NULL AND error_message IS NULL)) AS readers_ledger_ok,
 (SELECT count(*)=3 AND coalesce(bool_and(
 c.relkind='v' AND c.relowner='tullyelly_admin'::regrole
 AND coalesce(c.reloptions @> ARRAY['security_invoker=true','security_barrier=true'],false)
 AND NOT EXISTS(SELECT FROM aclexplode(c.relacl) a WHERE a.grantee<>c.relowner)
 AND NOT EXISTS(SELECT FROM pg_attribute WHERE attrelid=c.oid AND attacl IS NOT NULL)),true)
 FROM pg_class c WHERE c.relnamespace='dojo'::regnamespace AND c.relname IN ('v_experience_activity','v_experience_visits','v_experience_ratings')) AS views_ok,
 NOT EXISTS(SELECT FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) a
 WHERE defaclrole='tullyelly_admin'::regrole AND defaclobjtype='r'
 AND defaclnamespace IN (0,'dojo'::regnamespace) AND grantee<>defaclrole) AS defaults_acl_ok,
 NOT EXISTS(WITH original AS (SELECT * FROM dojo.v_shaolin_site_activity), shadow AS (SELECT * FROM dojo.v_experience_activity)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS activity_parity_ok,
NOT EXISTS(WITH original AS (SELECT 'lcs'::text kind,h.lcs_slug slug,h.lcs_name title,
 h.city city,h.state,h.url url,h.rating,d.visit_date
 FROM dojo.lcs_header h LEFT JOIN dojo.lcs_day d ON d.lcs_header_id=h.id
UNION ALL
SELECT 'usps'::text kind,h.city_slug slug,h.city_name title,
 NULL::text city,h.state,NULL::text url,h.rating,d.visit_date
 FROM dojo.usps_header h LEFT JOIN dojo.usps_day d ON d.usps_header_id=h.id), shadow AS (SELECT * FROM dojo.v_experience_visits)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS visits_parity_ok,
NOT EXISTS(WITH original AS (-- Only structured ratings. Resolve the latest revision before testing eligibility.
SELECT s.kind, s.canonical, e.occurred_on, e.stop, v.effective_on, v.score, v.verdict
FROM dojo.xp_opinion o
JOIN dojo.xp_subject s ON s.id=o.subject
JOIN dojo.xp_reviewer r ON r.id=o.reviewer
LEFT JOIN dojo.xp_event e ON e.id=o.event AND e.subject=s.id
JOIN LATERAL (
 SELECT effective_on, score, verdict, public, withdrawn
 FROM dojo.xp_revision WHERE opinion=o.id ORDER BY revision DESC LIMIT 1
) v ON true
WHERE s.public AND s.retired_at IS NULL AND v.public AND NOT v.withdrawn
 AND (o.event IS NULL OR (e.public AND e.withdrawn_at IS NULL))
 AND (r.identity_kind='owner' OR (r.identity_kind='guest' AND r.consent))
 AND (v.score IS NOT NULL OR v.verdict IS NOT NULL)), shadow AS (SELECT * FROM dojo.v_experience_ratings)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS ratings_parity_ok
FROM previous),v_experience_trade AS (SELECT t.id,t.trade_id,t.trade_partner_id,t.sent,t.received
 FROM dojo.tcdb_trade t JOIN dojo.xp_trade x ON x.trade_pk=t.id
 JOIN dojo.xp_subject s ON s.id=x.subject AND s.canonical=t.trade_id
 WHERE s.kind='trade' AND s.public AND s.retired_at IS NULL),
v_experience_trade_day AS (SELECT e.id,s.canonical trade_id,e.occurred_on trade_date,m.side
 FROM dojo.xp_subject s JOIN dojo.xp_event e ON e.subject=s.id
 JOIN dojo.xp_milestone m ON m.event=e.id
 WHERE s.kind='trade' AND s.public AND s.retired_at IS NULL
 AND e.public AND e.withdrawn_at IS NULL),
v_experience_trade_card_traffic_trade AS (SELECT
  trade.trade_id,
  MIN(day.trade_date) FILTER (WHERE day.side = 'sent') AS sent_date,
  MIN(day.trade_date)
    FILTER (WHERE day.side IN ('received', 'archived')) AS received_date,
  COALESCE(trade.sent, 0) AS sent,
  COALESCE(trade.received, 0) AS received
FROM v_experience_trade AS trade
LEFT JOIN v_experience_trade_day AS day
  ON day.trade_id = trade.trade_id
GROUP BY trade.trade_id, trade.sent, trade.received),
v_experience_trade_card_traffic_day AS (WITH traffic_events AS (
  SELECT
    traffic.sent_date AS traffic_date,
    traffic.sent,
    0::bigint AS received,
    1::bigint AS sent_trade_count,
    0::bigint AS received_trade_count
  FROM v_experience_trade_card_traffic_trade AS traffic
  WHERE traffic.sent_date IS NOT NULL

  UNION ALL

  SELECT
    traffic.received_date AS traffic_date,
    0::bigint AS sent,
    traffic.received,
    0::bigint AS sent_trade_count,
    1::bigint AS received_trade_count
  FROM v_experience_trade_card_traffic_trade AS traffic
  WHERE traffic.received_date IS NOT NULL
)
SELECT
  traffic.traffic_date,
  SUM(traffic.sent) AS sent,
  SUM(traffic.received) AS received,
  SUM(traffic.sent_trade_count) AS sent_trade_count,
  SUM(traffic.received_trade_count) AS received_trade_count
FROM traffic_events AS traffic
GROUP BY traffic.traffic_date),
v_experience_trade_hall_of_fame_induction AS (WITH latest_snapshot AS (
  SELECT DISTINCT ON (collector.set_collector_header_id) collector.*
  FROM dojo.v_set_collector_header_snapshot collector
  WHERE collector.set_collector_snapshot_id IS NOT NULL
  ORDER BY collector.set_collector_header_id, collector.snapshot_date DESC, collector.set_collector_snapshot_id DESC
)
SELECT latest.set_collector_header_id, latest.set_slug, latest.set_name, latest.release_year,
  latest.manufacturer, NULLIF(BTRIM(latest.category_tag), '') AS category_tag,
  trade.trade_id, partner.id AS trade_partner_id, partner.tcdb_username, partner.name,
  COALESCE(MAX(day.trade_date) FILTER (WHERE day.side IN ('received', 'archived')), latest.snapshot_date) AS inducted_date,
  latest.cards_owned, latest.total_cards
FROM latest_snapshot latest JOIN v_experience_trade trade ON trade.trade_id = latest.tcdb_trade_id
JOIN dojo.tcdb_trade_partner partner ON partner.id = trade.trade_partner_id
LEFT JOIN v_experience_trade_day day ON day.trade_id = trade.trade_id
WHERE latest.cards_owned = latest.total_cards
GROUP BY latest.set_collector_header_id, latest.set_slug, latest.set_name, latest.release_year,
  latest.manufacturer, NULLIF(BTRIM(latest.category_tag), ''), trade.trade_id, partner.id,
  partner.tcdb_username, partner.name, latest.snapshot_date, latest.cards_owned, latest.total_cards),
v_experience_trade_hall_of_famer AS (SELECT induction.trade_partner_id, induction.tcdb_username, induction.name,
  ARRAY_REMOVE(ARRAY_AGG(DISTINCT induction.category_tag ORDER BY induction.category_tag), NULL::TEXT) AS category_tags,
  COUNT(*) AS induction_count, MAX(induction.inducted_date) AS latest_inducted_date
FROM v_experience_trade_hall_of_fame_induction AS induction
GROUP BY induction.trade_partner_id, induction.tcdb_username, induction.name),
v_experience_trade_partner_summary AS (WITH trade_rollup AS (
  SELECT trade_partner_id, COUNT(*) AS trade_count, COALESCE(SUM(sent), 0) AS cards_sent, COALESCE(SUM(received), 0) AS cards_received
  FROM v_experience_trade GROUP BY trade_partner_id
), trade_dates AS (
  SELECT trade.trade_partner_id, MIN(day.trade_date) AS first_trade_date, MAX(day.trade_date) AS latest_trade_date
  FROM v_experience_trade trade JOIN v_experience_trade_day day ON day.trade_id = trade.trade_id GROUP BY trade.trade_partner_id
), hof AS (
  SELECT trade_partner_id, COUNT(*) AS hall_of_fame_count FROM v_experience_trade_hall_of_fame_induction GROUP BY trade_partner_id
)
SELECT partner.id AS trade_partner_id, partner.tcdb_username, partner.name, partner.city_state, partner.country,
  COALESCE(trade_rollup.trade_count, 0) AS trade_count, COALESCE(trade_rollup.cards_sent, 0) AS cards_sent,
  COALESCE(trade_rollup.cards_received, 0) AS cards_received,
  COALESCE(trade_rollup.cards_sent, 0) + COALESCE(trade_rollup.cards_received, 0) AS total_cards_exchanged,
  trade_dates.first_trade_date, trade_dates.latest_trade_date, COALESCE(hof.hall_of_fame_count, 0) AS hall_of_fame_count
FROM dojo.tcdb_trade_partner partner LEFT JOIN trade_rollup ON trade_rollup.trade_partner_id = partner.id
LEFT JOIN trade_dates ON trade_dates.trade_partner_id = partner.id LEFT JOIN hof ON hof.trade_partner_id = partner.id)
SELECT previous.*,(NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '149%')) AS trade_ledger_ok,
 (SELECT count(*)=0 AND coalesce(bool_and(
 c.relkind='v' AND c.relowner='tullyelly_admin'::regrole
 AND coalesce(c.reloptions @> ARRAY['security_invoker=true','security_barrier=true'],false)
 AND NOT EXISTS(SELECT FROM aclexplode(c.relacl) a WHERE a.grantee<>c.relowner)
 AND NOT EXISTS(SELECT FROM pg_attribute WHERE attrelid=c.oid AND attacl IS NOT NULL)),true)
 FROM pg_class c WHERE c.relnamespace='dojo'::regnamespace AND c.relname IN ('v_experience_trade','v_experience_trade_day','v_experience_trade_card_traffic_trade','v_experience_trade_card_traffic_day','v_experience_trade_hall_of_fame_induction','v_experience_trade_hall_of_famer','v_experience_trade_partner_summary')) AS trade_views_ok,
 NOT EXISTS(SELECT FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) a
 WHERE defaclrole='tullyelly_admin'::regrole AND defaclobjtype='r'
 AND defaclnamespace IN (0,'dojo'::regnamespace) AND grantee<>defaclrole) AS trade_acl_ok,
 NOT EXISTS(WITH original AS (SELECT id,trade_id,trade_partner_id,sent,received FROM dojo.tcdb_trade), shadow AS (SELECT * FROM v_experience_trade)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS trade_parity_ok,
NOT EXISTS(WITH original AS (SELECT trade_id,trade_date,side FROM dojo.tcdb_trade_day), shadow AS (SELECT trade_id,trade_date,side FROM v_experience_trade_day)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS trade_day_parity_ok,
NOT EXISTS(WITH original AS (SELECT * FROM dojo.v_tcdb_trade_card_traffic_trade), shadow AS (SELECT * FROM v_experience_trade_card_traffic_trade)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS trade_card_traffic_trade_parity_ok,
NOT EXISTS(WITH original AS (SELECT * FROM dojo.v_tcdb_trade_card_traffic_day), shadow AS (SELECT * FROM v_experience_trade_card_traffic_day)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS trade_card_traffic_day_parity_ok,
NOT EXISTS(WITH original AS (SELECT * FROM dojo.v_tcdb_trade_hall_of_fame_induction), shadow AS (SELECT * FROM v_experience_trade_hall_of_fame_induction)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS trade_hall_of_fame_induction_parity_ok,
NOT EXISTS(WITH original AS (SELECT * FROM dojo.v_tcdb_trade_hall_of_famer), shadow AS (SELECT * FROM v_experience_trade_hall_of_famer)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS trade_hall_of_famer_parity_ok,
NOT EXISTS(WITH original AS (SELECT * FROM dojo.v_tcdb_trade_partner_summary), shadow AS (SELECT * FROM v_experience_trade_partner_summary)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS trade_partner_summary_parity_ok
FROM previous) snapshot;
 IF EXISTS(SELECT FROM jsonb_each(to_jsonb(result)) WHERE right(key,3)='_ok' AND value IS DISTINCT FROM 'true'::jsonb)
 THEN RAISE EXCEPTION '149 reader mismatch %',row_to_json(result); END IF;
END $trade_readers$;
CREATE VIEW dojo.v_experience_trade WITH (security_invoker=true,security_barrier=true) AS
SELECT t.id,t.trade_id,t.trade_partner_id,t.sent,t.received
 FROM dojo.tcdb_trade t JOIN dojo.xp_trade x ON x.trade_pk=t.id
 JOIN dojo.xp_subject s ON s.id=x.subject AND s.canonical=t.trade_id
 WHERE s.kind='trade' AND s.public AND s.retired_at IS NULL;
REVOKE ALL ON dojo.v_experience_trade FROM PUBLIC;
CREATE VIEW dojo.v_experience_trade_day WITH (security_invoker=true,security_barrier=true) AS
SELECT e.id,s.canonical trade_id,e.occurred_on trade_date,m.side
 FROM dojo.xp_subject s JOIN dojo.xp_event e ON e.subject=s.id
 JOIN dojo.xp_milestone m ON m.event=e.id
 WHERE s.kind='trade' AND s.public AND s.retired_at IS NULL
 AND e.public AND e.withdrawn_at IS NULL;
REVOKE ALL ON dojo.v_experience_trade_day FROM PUBLIC;
CREATE VIEW dojo.v_experience_trade_card_traffic_trade WITH (security_invoker=true,security_barrier=true) AS
SELECT
  trade.trade_id,
  MIN(day.trade_date) FILTER (WHERE day.side = 'sent') AS sent_date,
  MIN(day.trade_date)
    FILTER (WHERE day.side IN ('received', 'archived')) AS received_date,
  COALESCE(trade.sent, 0) AS sent,
  COALESCE(trade.received, 0) AS received
FROM dojo.v_experience_trade AS trade
LEFT JOIN dojo.v_experience_trade_day AS day
  ON day.trade_id = trade.trade_id
GROUP BY trade.trade_id, trade.sent, trade.received;
REVOKE ALL ON dojo.v_experience_trade_card_traffic_trade FROM PUBLIC;
CREATE VIEW dojo.v_experience_trade_card_traffic_day WITH (security_invoker=true,security_barrier=true) AS
WITH traffic_events AS (
  SELECT
    traffic.sent_date AS traffic_date,
    traffic.sent,
    0::bigint AS received,
    1::bigint AS sent_trade_count,
    0::bigint AS received_trade_count
  FROM dojo.v_experience_trade_card_traffic_trade AS traffic
  WHERE traffic.sent_date IS NOT NULL

  UNION ALL

  SELECT
    traffic.received_date AS traffic_date,
    0::bigint AS sent,
    traffic.received,
    0::bigint AS sent_trade_count,
    1::bigint AS received_trade_count
  FROM dojo.v_experience_trade_card_traffic_trade AS traffic
  WHERE traffic.received_date IS NOT NULL
)
SELECT
  traffic.traffic_date,
  SUM(traffic.sent) AS sent,
  SUM(traffic.received) AS received,
  SUM(traffic.sent_trade_count) AS sent_trade_count,
  SUM(traffic.received_trade_count) AS received_trade_count
FROM traffic_events AS traffic
GROUP BY traffic.traffic_date;
REVOKE ALL ON dojo.v_experience_trade_card_traffic_day FROM PUBLIC;
CREATE VIEW dojo.v_experience_trade_hall_of_fame_induction WITH (security_invoker=true,security_barrier=true) AS
WITH latest_snapshot AS (
  SELECT DISTINCT ON (collector.set_collector_header_id) collector.*
  FROM dojo.v_set_collector_header_snapshot collector
  WHERE collector.set_collector_snapshot_id IS NOT NULL
  ORDER BY collector.set_collector_header_id, collector.snapshot_date DESC, collector.set_collector_snapshot_id DESC
)
SELECT latest.set_collector_header_id, latest.set_slug, latest.set_name, latest.release_year,
  latest.manufacturer, NULLIF(BTRIM(latest.category_tag), '') AS category_tag,
  trade.trade_id, partner.id AS trade_partner_id, partner.tcdb_username, partner.name,
  COALESCE(MAX(day.trade_date) FILTER (WHERE day.side IN ('received', 'archived')), latest.snapshot_date) AS inducted_date,
  latest.cards_owned, latest.total_cards
FROM latest_snapshot latest JOIN dojo.v_experience_trade trade ON trade.trade_id = latest.tcdb_trade_id
JOIN dojo.tcdb_trade_partner partner ON partner.id = trade.trade_partner_id
LEFT JOIN dojo.v_experience_trade_day day ON day.trade_id = trade.trade_id
WHERE latest.cards_owned = latest.total_cards
GROUP BY latest.set_collector_header_id, latest.set_slug, latest.set_name, latest.release_year,
  latest.manufacturer, NULLIF(BTRIM(latest.category_tag), ''), trade.trade_id, partner.id,
  partner.tcdb_username, partner.name, latest.snapshot_date, latest.cards_owned, latest.total_cards;
REVOKE ALL ON dojo.v_experience_trade_hall_of_fame_induction FROM PUBLIC;
CREATE VIEW dojo.v_experience_trade_hall_of_famer WITH (security_invoker=true,security_barrier=true) AS
SELECT induction.trade_partner_id, induction.tcdb_username, induction.name,
  ARRAY_REMOVE(ARRAY_AGG(DISTINCT induction.category_tag ORDER BY induction.category_tag), NULL::TEXT) AS category_tags,
  COUNT(*) AS induction_count, MAX(induction.inducted_date) AS latest_inducted_date
FROM dojo.v_experience_trade_hall_of_fame_induction AS induction
GROUP BY induction.trade_partner_id, induction.tcdb_username, induction.name;
REVOKE ALL ON dojo.v_experience_trade_hall_of_famer FROM PUBLIC;
CREATE VIEW dojo.v_experience_trade_partner_summary WITH (security_invoker=true,security_barrier=true) AS
WITH trade_rollup AS (
  SELECT trade_partner_id, COUNT(*) AS trade_count, COALESCE(SUM(sent), 0) AS cards_sent, COALESCE(SUM(received), 0) AS cards_received
  FROM dojo.v_experience_trade GROUP BY trade_partner_id
), trade_dates AS (
  SELECT trade.trade_partner_id, MIN(day.trade_date) AS first_trade_date, MAX(day.trade_date) AS latest_trade_date
  FROM dojo.v_experience_trade trade JOIN dojo.v_experience_trade_day day ON day.trade_id = trade.trade_id GROUP BY trade.trade_partner_id
), hof AS (
  SELECT trade_partner_id, COUNT(*) AS hall_of_fame_count FROM dojo.v_experience_trade_hall_of_fame_induction GROUP BY trade_partner_id
)
SELECT partner.id AS trade_partner_id, partner.tcdb_username, partner.name, partner.city_state, partner.country,
  COALESCE(trade_rollup.trade_count, 0) AS trade_count, COALESCE(trade_rollup.cards_sent, 0) AS cards_sent,
  COALESCE(trade_rollup.cards_received, 0) AS cards_received,
  COALESCE(trade_rollup.cards_sent, 0) + COALESCE(trade_rollup.cards_received, 0) AS total_cards_exchanged,
  trade_dates.first_trade_date, trade_dates.latest_trade_date, COALESCE(hof.hall_of_fame_count, 0) AS hall_of_fame_count
FROM dojo.tcdb_trade_partner partner LEFT JOIN trade_rollup ON trade_rollup.trade_partner_id = partner.id
LEFT JOIN trade_dates ON trade_dates.trade_partner_id = partner.id LEFT JOIN hof ON hof.trade_partner_id = partner.id;
REVOKE ALL ON dojo.v_experience_trade_partner_summary FROM PUBLIC;
DO $trade_readers$
DECLARE result record;
BEGIN
 PERFORM pg_stat_clear_snapshot();
 SELECT * INTO STRICT result FROM (WITH previous AS (WITH previous AS (WITH baseline AS (WITH profile AS (WITH clients(domain,account) AS (
 SELECT 'experiences',login::regrole::oid FROM experiences_private.enrollment
 UNION ALL SELECT 'collections',login::regrole::oid FROM collections_private.enrollment),
 api_plan AS (SELECT account,(domain||'_api')::regnamespace::oid ns,sig::regprocedure::oid fn,
 owner_name::regrole::oid owner_id FROM clients JOIN (VALUES
 ('experiences','experiences_api.lcs_ready_v1()','experiences_lcs_owner'),
 ('experiences','experiences_api.lcs_save_v1(uuid,jsonb,text)','experiences_lcs_owner'),
 ('experiences','experiences_api.lcs_commit_v1(uuid,text)','experiences_lcs_owner'),
 ('experiences','experiences_api.lcs_read_v1(uuid,jsonb)','experiences_lcs_owner'),
 ('experiences','experiences_api.postal_ready_v1()','experiences_postal_owner'),
 ('experiences','experiences_api.postal_save_v1(uuid,jsonb,text)','experiences_postal_owner'),
 ('experiences','experiences_api.postal_commit_v1(uuid,text)','experiences_postal_owner'),
 ('experiences','experiences_api.postal_read_v1(uuid,jsonb)','experiences_postal_owner'),
 ('experiences','experiences_api.meal_ready_v1()','experiences_meal_owner'),
 ('experiences','experiences_api.meal_save_v1(uuid,jsonb,text)','experiences_meal_owner'),
 ('experiences','experiences_api.meal_commit_v1(uuid,text)','experiences_meal_owner'),
 ('experiences','experiences_api.meal_read_v1(uuid,jsonb)','experiences_meal_owner'),
 ('experiences','experiences_api.antique_ready_v1()','experiences_antique_owner'),
 ('experiences','experiences_api.antique_save_v1(uuid,jsonb,text)','experiences_antique_owner'),
 ('experiences','experiences_api.antique_commit_v1(uuid,text)','experiences_antique_owner'),
 ('experiences','experiences_api.antique_read_v1(uuid,jsonb)','experiences_antique_owner'),
 ('experiences','experiences_api.play_ready_v1()','experiences_play_owner'),
 ('experiences','experiences_api.play_save_v1(uuid,jsonb,text)','experiences_play_owner'),
 ('experiences','experiences_api.play_commit_v1(uuid,text)','experiences_play_owner'),
 ('experiences','experiences_api.play_read_v1(uuid,jsonb)','experiences_play_owner'),
 ('experiences','experiences_api.listen_ready_v1()','experiences_listen_owner'),
 ('experiences','experiences_api.listen_save_v1(uuid,jsonb,text)','experiences_listen_owner'),
 ('experiences','experiences_api.listen_commit_v1(uuid,text)','experiences_listen_owner'),
 ('experiences','experiences_api.listen_read_v1(uuid,jsonb)','experiences_listen_owner'),
 ('collections','collections_api.trade_ready_v1()','collections_trade_owner'),
 ('collections','collections_api.trade_save_v1(uuid,jsonb,text)','collections_trade_owner'),
 ('collections','collections_api.trade_commit_v1(uuid,text)','collections_trade_owner'),
 ('collections','collections_api.trade_read_v1(uuid,jsonb)','collections_trade_owner'),
 ('collections','collections_api.sets_ready_v1()','collections_sets_owner'),
 ('collections','collections_api.sets_save_v1(uuid,jsonb,text)','collections_sets_owner'),
 ('collections','collections_api.sets_commit_v1(uuid,text)','collections_sets_owner'),
 ('collections','collections_api.sets_read_v1(uuid,jsonb)','collections_sets_owner'),
 ('collections','collections_api.link_ready_v1()','collections_link_owner'),
 ('collections','collections_api.link_save_v1(uuid,jsonb,text)','collections_link_owner'),
 ('collections','collections_api.link_commit_v1(uuid,text)','collections_link_owner'),
 ('collections','collections_api.link_read_v1(uuid,jsonb)','collections_link_owner')) v(domain,sig,owner_name) USING(domain)),
 inventory AS (
 SELECT 'schema' kind,n.oid obj,a.* FROM pg_namespace n CROSS JOIN LATERAL aclexplode(n.nspacl) a
 UNION ALL SELECT 'function',p.oid,a.* FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) a),
 observed AS (SELECT * FROM inventory WHERE grantee IN (SELECT account FROM clients)),
 planned AS (
 SELECT DISTINCT 'schema'::text kind,ns obj,'tullyelly_admin'::regrole::oid grantor,account grantee,'USAGE'::text privilege_type,false is_grantable FROM api_plan
 UNION ALL SELECT 'function',fn,owner_id,account,'EXECUTE',false FROM api_plan), delta AS (
 (SELECT * FROM observed EXCEPT ALL SELECT * FROM planned)
 UNION ALL (SELECT * FROM planned EXCEPT ALL SELECT * FROM observed)),
 base AS (WITH checked AS (WITH recipients(branch,client,cert,deadline) AS (VALUES ('br-crimson-fog-ae22ws22','collections_runtime_dev','99018d046b3755d1010c00924de0a6690f759ea1f9e356b65b4d1514906520383b5fa4c8cab43ec9eaa3b087a808edbe2ac67358b16422e92ef79b8834a3d70c477b01320dd5d3a9fe796e843a3bbf4052ec918c27195713e35f6900ebf6eeb080d6e57d623e44dd0d44118a41c65675c92b286cccd04974bf4b45f6778d1113945cef48aa885e90beb1d1604701ca0ee21ad755867747ff22f1e4a639a09b5c50e98fc705426566e788cab9d1f4ac4b715e9372d6dad865000806585fa494007b6a1f0bd73dc1b59c7294b57819e330e69c8908f18f32a0b95cd4f73ed0f50f81087e3744fccfd49cc09b3051fa9827c67e6b0af05cd679bf4685d61c991fc1dd99d02d78fc2beb241d26a0335c829f9b8a4aa277e5a608ab9f1bceebbedb8139c112d96f8b3b5ed5ed98f1448cc8bce91fc9a6440ca6ad63f0a8a36a52052fc119659fb8caabb7fb3cae72da64ccbec378a946d058dd79cd37e7f3dff8147a17c39a70f30c0a24a3b4ba444e217412a414659ed542fd02871f2284c4652c2e78be3b1b4f2f64abcc99650011010001b41657553136363320636f6c6c656374696f6e732d6465768901d70413010a004116210485f0aad4be772b5a3134f8ef8fab10ed976383e905026b3755d1021b01050900093a80050b0908070202220206150a09080b020416020301021e07021780000a09108fab10ed976383e9882f0bff5d97a0639eb27eb8e7a5d22b5268952dbb3bca1e8769c204b2854974098fd5f9d9f1465c8b2f01dd4e00e5adf5c2210826be2727bbf29acc7c9b0dbbbff68467413ee3fee4e9fe966bf2848f929b081f9912893af5d9450fcd9a26a64121fee4e9f785f97558630c9e47e2faaca351c36650bf9e614136832d200360d63be439c081ded03281316babdc786036ad588d9e9576a7409dac130347306b325ed95e3ac2d0b3afb823d154d38034566e625f15b0bc8bae917c044fa958c3808e2acde35fa2fa993652cf755f3faefd753ffde04893faa4423e73b0598884b64e7dc74635ef35f0faf842665ddb7cb0ff29c2346c07bae320c43027dcda09cdc44a63cde5a70b3d9cc8b1a5e31a2f6103feccbf8a610b67a820984f0f6fa70ed1cea263fb0c7183f790b6bc85d0fd604bacb2614669086a4c6d8fe0b53b395d76607c555a5c5df0e6fc79f38ef60f0aab77ba42e21ba5a2d45622c612c03a4537df8c701283c85f1f15adc89f018aa9e7f8dcf79589c370a7ac446ec09e0a6de1debdb9018d046b3755d2010c00cf8154f53f1bf34a499cbe9cfcefe4b148cd98b5ed533f5ad8ddb5f9f9e87db2c6e7e129be692b9e36123fe648255a3738ffc6ea19ced9631e321641387f9d0deab57a250ace0ba13ddd4af6481aa05d89132d4d4d6f31ab6d43d8e20053d8d3c0596ec90d90dd92543968cc4f27ed7a229aab4de74949190d401f85190a48509acbe7351ca6b90ce9843276379b1078301eb1511ccca4d571acb7424da22b489ace71f9c91eee818883e6001d8ebde4416605225dd31c930a2f5c0c3ab6669bec4201db3030fd7dd904f7ab67845c25f543c63d1a77f4fb17605eceb4ea86b47e021d0dba8653b67cadfabd3d5b7182a48061ea95d8e933e54ff70de1bd06ebb8ce2521fbdbfd86bfd0ba10268e6bed19cbb12a28bbfbc0365ebfe72844dda93708844dee4d6f035845b10036dc6f82d70e86bb9c422ce03f59b92670a0f9e04c2892a993d471428f0eab6a50983d51000ca99d81a0cc0b3c496e57cec745d3215e5ffa32980d54ef86ed942abddfcb5bb11c45b7bc9568593c8b444d6649dd00110100018901bc0418010a002616210485f0aad4be772b5a3134f8ef8fab10ed976383e905026b3755d2021b0c050900093a80000a09108fab10ed976383e921d80bfe35bd7ffcf3fca0d85bab2592405c45c549fa12ce295e69e905108ef1122737359fb2d429963636e8bb91588d4195b6f277f57639d4b9537e990e87035ba57f6af16cdbd03526d16174e8873d081fca39659b6d59196ae68d8efc01a7468971deb1df5238b84aa59e663b47f85cab9668e1101cecfc1237968b91cd1ba5baef61dadc9e4fff85b65419edcf4e8ea3028d588832a636a505b620b50f496d144b5eb27ad80a1c55c0555461cca4fb1f82e865123e44ed2fedae9a662ba9b7defb8a07d4a678ec6ecb6137c55d6163f88d0fae73a01a932260865e2f6bef1b0a50f62f1c95b434054296a6e2bc7261306f88a2d797bcf134576fc6f7e491e22fd03685e7789e14a33603578c0534841c9570495126c36cbe0e57e0cdd6406f2e438dc47e412efc50a352f2419d18428f6eba068529c672578b7d3b385a10bacc2e3f918b1932460c2cc069d786b7ce94609895080ea229c6617cb69e4f1695ad016eef3f406a371f37207b87351fdd065468ebcad282d9ea49d2a18f42e572e36ccb',1799393361),
('br-withered-snow-aea0yck6','collections_runtime_prod','99018d046b3755d2010c00eb6d19c7ba06b42c5f9c7a76c0abe72db3219ce2b03c2b2b44980375c020625676c52ceecc39d016805d8cc53f25a882367b7a10fca3647c572c9fc733a72659ce003b3f157f1d351a556c71491d3c3192fefbf9c8ec9d5bfe75d820a7160fd47f1b33e820222d53a51299bf1cb048c9e07020143451e7385c23042eacd99f239513ac777e6c19d185e90647e03836fcd19e2a267bece88ee428f59429f86810eeabe2b8887aeeb61616ba5c406d3a90530beed4aa9f6a5b9f3ae81fd266d313f9f1309691310d7449b2946131d4935ac99368a20135c8f2f5b398ce2065377faed81df20faefafeb063b135c876f0e30f5dcaaf613666d4b09ffdda2f29a3566dfd8be99ee826395c39dbd8bbab2582c33064300f349124737a74a0a1a912fc3792d4687576864c72aadc21fb04cc914df8e30fc4317342b81a0ddca73a42de1ab244002d0e05b983ae5b86f13398de51c143ac1a6801b7444a3b7f3bc0c2177b63b7b5cb7f6c88038e3e4cdb135110aebf8c143f5745230a03e3d0653dd7870011010001b41757553136363320636f6c6c656374696f6e732d70726f648901d70413010a004116210487441814c36782e8c9ab3759a78eedbcfb2faff505026b3755d2021b01050900093a80050b0908070202220206150a09080b020416020301021e07021780000a0910a78eedbcfb2faff5d2e10bff4e6d630e598ca6e8f1066fa15d5a8d2ac222b69186f79e078dbc7c9d11b22d084fbfceeaf796718cecd624b18461edb7108a47540766886de7191496f7ca210661c530a2e2e8d9a8acfdcbeb2322447b5a4dc02c6fcd042068656182428f30bac1fa508320bfc4208df22fa370cd3207769ffba56ed2bd7f32429d921a436b794c7754fc0429be407be63d397517da46b1ddcf7213af6777576e430033431d6d3d394688280b67e6b876b2a298d3dccae725794a784542c3cf5476b3be9a5d1d59ae1829f512ceedb3874bb11e4c76807e0780878416d20d3994bd2ac3aa622887eec756b6bd95275ec5b62cd5d55ddb03f1b23eb1622fa14716c2e250ae55a7937a26b5ec8432bbad18da1b137b6719a88a9431645741df33875c5cbb004e7e4426697b4193191d2c9b8546963e57dcd493092ac1033e7807a9b694073d91e4c62f08f2bd399d2f58261d9580233b4ddbf46f4db3222d88ca691c054afae9dd543279af889b74739bec702c6fe6d790a2990330cf58ef9145cdb4b4713c6adfb9018d046b3755d3010c00bb02b1a1cdc74889d6a6a7c77fdb9b7453e23f6dfdcde714e372321bcff7f096f48f2e916f0bd7e6ecb065b484079beb640801b41b83aac6ac4bdecee483c6ed0ee342ecef4466cb107097e56e90bb4e84746a3be6e24db04761dbca19dc0a718ca20264c8b1300bc6a0c450f43c2728f4ac0994426cb9cb3487e9e19d44f8e27aba794d941f701a20e2dea89ef85b001f029ec657d47e25ff658c262beea3d0ff322c8fe6c3993d53c2f1c9ad2a0601a3425407dbeef49d919d1fef80f62c847154526d6817e4a4e29af07198ac7f454cf69813d946ce76bb183ba66e72affb6637c84297a5a2c5ef2b80d932fa567f9bb7dfa5d5a3d7ac0970094e5f4ccf6fd923610a0ed89fe468be63183b756c4766f39e3bbca25960b036bf17ad3084b1f41c2e5afff604ba8c6385a16e3e844fcfadaf184ed78dba6d8098dd6d19b75c843dcacd865e520d158dcb78e19fe48a310df65b14cb04bc21379865eef206ad2c26ecd09207b347d81489e87f3388d079a670f8198a5eea59c71f327ab5bff100110100018901bc0418010a002616210487441814c36782e8c9ab3759a78eedbcfb2faff505026b3755d3021b0c050900093a80000a0910a78eedbcfb2faff59f8e0bfe284f89395a0409ca30d6fcff4896feafb98ef656cf5a6a0c3f58e3d35b9519a9e76c0e133026f251586043c477de95447c4dd2e1758f9a3484d47139067c5a4e3ec1def1ace09e8aedf79a5eda7bde361f1ce1c483a0b106f92435253dd26735d4f52f9b6ac380e5473114d0d150d2488496d13a7b770ed0d15eefd2b1a5282a072c289bc2047c51def35f5aab5bcc6c1b159d1187f52a4b30fa8757f273007d52354a224e469987cd677d08c9f3dd9000cb4ca59ad38595ff09905e9fe87438d9a7111b0d61f8f0eaa330807a402ca8b8f44749725ba7b1545dd61cb5c0b2a82425dae48ca5e0c89e8411344356d5331f76a9408036d42bd6e6156ae2906cc2acd9cf051562954fd4d66f608f7bddbdbc8cf982269682be0c09983a9e02c23e1f77937900119474d124526e418360a28674968b34ba6e814f6b75786d2a7410a3298c2046aa8947b22edf352bb7126c21d280113f022210b1d8b845d81b9d2c00ab6c65a3b7433b6a2b8907d443d7f752b15b96c4a65517b6e8e361b777b0cc',1799393362),
('br-withered-snow-aea0yck6','experiences_runtime_prod','99018d046b3755d4010c009e0232c76cd1d61deb9af4a33078ed792600f3a7577bf63858f20dd2d73bd50a79b922f391914cf1e360fbb49e13c140dae909ead8546bfda754548b2019c5a8b8aa2a2351c1887a730da1afc59f851848c68f165336223f51d293e155fa280fd15088965dfb209f80886a831d2a0eda7c108b7145dc0d0ae6ce9731b5e4d01acfe61d888ed6a796a3939a8b7d895e6610c48efadd23926f9a423aa7e4ca04850da559bdab487557c40ea89e9a24e5481ab0de8971f96b7b75f592b0f24b8166eb8ea84065e0f95cca5215be4605ca06f80609b30dd930f6cabbc3c792fb0670101160eaadebd3364fdbcd0c554b9de79f54844f7ac294966051814d6838868439f210c1a03a3e792057000067b2a73cad0dfd75b135945e88e8a262eaf6b738696782469643decc026eb31a7baefbe817c44ed6c1f50223208f4a6470fc89ea3a7ecd732591d136194fa48a4d61036131ca14a941d37a501b523c288a01910f51900d0f8f358b4b471774b2029e94f5aa53d3ad4cf4ee73be55274ddc0b22250011010001b41757553136363320657870657269656e6365732d70726f648901d70413010a0041162104f55e1e71759897af9594cbe974718aa4df2b2bf805026b3755d4021b01050900093a80050b0908070202220206150a09080b020416020301021e07021780000a091074718aa4df2b2bf855160bfe2ac1288bb10f567e65995d5f9a64316d9197fee80a2a950c4dc0324b23cc8c54c431bf88e003b9ed5277a87cd3b2e8dd4b81c412fb4ac90a33746292fe641df3ede68ff9ec7eec5f4178f3e9379ee00bceacf40ac29b9a015055db2d4b9b41f934967017aa770f92c85674f0b5d64ed5c442daf89d6f3bf82ed3b0d2ab1aa682f4e77e3d5222d7bb157a0f7eacff5e0700f52c34f5a5ac335791f2a38fd4e21497bc45f26dc2bc27c5d2559dbe0f780e5d91f5ae210b188d222279caa50943b68f06a183a3d24f5747aa4f4978108026a516bc0e17dec12557ef352c5c50ccebcc514a24f8d319a1dc84f59bfecb4aafd70a5d49c986f486f95dab306479214e9bb807f8c0f1eafa34f8fde13b2272186d09e0f49a443aee767ecaaf4f83b31a220255b2068d820a2d1a3f29c0dd1c18aa0e9d4bac5e0893cf8dd6bbfbf4311c1422e1b3b974e6a0c850181cd37e2f434f9615ed41f3f2129bdf0730b27de50cf3c448e0b945669aead51b94dd42adfb51de5903bf570e091b360625e0794a4db9018d046b3755d4010c00b870c221e21002c4d9fe56f6eacb8a8163127e5a241342d849b47b902231c18431d6ecc89145b1d349e415a17a374ec584cd6fdd34bbc3a39cccb7a77f266775216c2a5a63a5ed5d547be38e18c58ed4501c61bb898267ac3ce1accb161428102ec11881a3718b3c843a52a534147b4fb66a8cc7c841dd77e9b7e92c0a95aeb53296eafbb03d06858fc4fdf2b987c758f99d20d456655e7d762af0fba84bd1ec001ebea0555385a0cd33657c95002a0bf612050f2edea1419c8eb9917a546fac80f03f1a1e339afc01cfd906b6f8a9f06646592ebff3e0cc8771e9dc5b2afb0f4a34b61920226dab2eb2a0744f39212a8a2e67b0bdab978532c52217dab4289890fe32c22c65dd11239e519a18f1f178b2cb646f47ecb331a12f5a4ffeb233a0b0c241fc85f5fed0a84e8d52cea94d359845a40105b875eca6227a9561b87de03806b58206e82206f86ff5dbaf3ceff9eff348b8832f3c6e0fb74d552ef97af4605bc030d7224daa972b491e0862ff2a1091c0c895cd1594bd5b4a3c8f8da5d500110100018901bc0418010a0026162104f55e1e71759897af9594cbe974718aa4df2b2bf805026b3755d4021b0c050900093a80000a091074718aa4df2b2bf89bc40bfe27966509d51dbfc3b5e91f6bacfe5c8270c97e91e6c2a01c7dfda7879e9981cbc9bd199f763b27f1b6e7e07b727d16cb957a8b273ad988211da8267023775711ef07cdadc6f0d31155f340257e290bff90136104d3fe3f608a1e85319026b30a65367ad7f5ac705b44538331617259f65f73f3f25ad758ae20fbdd8d765883f0ef48e5fb85330f577bc10216c5500b60a8a884bf427a8b0fdde8b604fb47dc9fa4c1ceca0f2a2e8ed55a59082cb363e90d5e38facffeed4e576f3890fdf6311dc9fec3ad3bfa3d8bb5f90d7236876cd55bd3695c22c8eb24caf0002b3febdf6616f7608865ad2ba7b16d98b7f8f0856e8b2a77e3b8eb36426cd34a3026cc6601cb1beca8b167170f16bd2883a0ab08ce26d644b287292e6474de8d5d52c3fdeb2dec85c5176c18facd01f7bd1b77fe4f3129f2c4efdad77758ccbd724b6f5b64068630a65971e5635816c806d5065ff71977487b0a43231ac41fef20f81b529db281a40c9720b9052c10e94151d6cceaa6f41e97f6a6c71d2b47a55f896ed8a8',1799393364)),
 selected AS (SELECT * FROM recipients WHERE branch=current_setting('neon.branch_id')), baseline AS (WITH prior AS (WITH checks(idx,failed) AS (VALUES (1,(EXISTS(WITH expected(filename,checksum) AS (VALUES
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
 AND filename NOT IN ('141_group_owner_rights.sql','142_group_branch_binding.sql','143_group_enrollment.sql','144_group_login.sql','145_group_access.sql','146_experience_public.sql','147_experience_links.sql','148_experience_readers.sql','149_experience_trade_readers.sql'))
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
 WHERE singleton AND NOT enabled AND issued_at IS NOT NULL AND expires_at=r.rolvaliduntil
 AND branch_id=current_setting('neon.branch_id') AND login=CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 'collections_runtime_dev' WHEN 'br-withered-snow-aea0yck6' THEN 'collections_runtime_prod' END AND actor='3139edc3-2957-4804-aabc-814070eab5d2'
 AND r.rolcanlogin AND NOT (r.rolinherit OR r.rolsuper OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls)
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
 OR p.proacl IS NULL OR EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner
 AND NOT EXISTS(SELECT FROM api_plan x WHERE x.fn=p.oid AND x.account=a.grantee)
 AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner'))))
 OR (SELECT count(*) FROM pg_proc WHERE pronamespace IN ('experiences_api'::regnamespace,'collections_api'::regnamespace))<>36)),
(16,(EXISTS(SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE ((n.nspname='collections_private' AND c.relkind='r') OR (n.nspname='experiences_private' AND c.relname='result_audit'))
 AND (c.relowner<>'tullyelly_admin'::regrole OR c.relrowsecurity OR EXISTS(SELECT FROM aclexplode(c.relacl) a WHERE a.grantee<>c.relowner AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner')))
 OR EXISTS(SELECT FROM pg_attribute CROSS JOIN LATERAL aclexplode(attacl) a WHERE attrelid=c.oid AND attacl IS NOT NULL AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner')))
 OR EXISTS(SELECT FROM pg_constraint WHERE conrelid=c.oid AND NOT convalidated)
 OR EXISTS(SELECT FROM pg_index WHERE indrelid=c.oid AND NOT indisvalid)))
 OR EXISTS(SELECT FROM pg_namespace n WHERE n.nspname IN ('collections_private','collections_api') AND
 (n.nspowner<>'tullyelly_admin'::regrole OR EXISTS(SELECT FROM aclexplode(n.nspacl) a WHERE a.grantee<>n.nspowner AND NOT EXISTS(SELECT FROM api_plan x WHERE x.ns=n.oid AND x.account=a.grantee) AND a.grantee NOT IN (SELECT oid FROM pg_roles WHERE rolname IN ('collections_link_owner','collections_sets_owner','experiences_meal_owner','experiences_play_owner','collections_trade_owner','experiences_listen_owner','experiences_antique_owner'))))))),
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
EXISTS(SELECT FROM pg_namespace n CROSS JOIN LATERAL aclexplode(n.nspacl) a WHERE a.grantee=principal_id AND NOT EXISTS(SELECT FROM api_plan x WHERE x.ns=n.oid AND x.account=principal_id))
  OR EXISTS(SELECT FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a WHERE a.grantee=principal_id)
  OR EXISTS(SELECT FROM pg_attribute t CROSS JOIN LATERAL aclexplode(t.attacl) a WHERE t.attacl IS NOT NULL AND a.grantee=principal_id)
  OR EXISTS(SELECT FROM pg_proc p CROSS JOIN LATERAL aclexplode(p.proacl) a WHERE a.grantee=principal_id AND p.proowner<>principal_id AND NOT EXISTS(SELECT FROM api_plan x WHERE x.fn=p.oid AND x.account=principal_id))))) OR ((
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
 EXISTS(SELECT FROM dojo.schema_migration WHERE filename='142_group_branch_binding.sql'
 AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL
 AND checksum_algorithm='sha256' AND checksum='6d0f37f9c9cb9c502fbc89de62c703401ede55c82adb9bc809246742d03fdf66') AS ledger_ok,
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
 ELSE r.rolcanlogin AND e.issued_at IS NOT NULL AND e.expires_at=r.rolvaliduntil END) AS enrollment_ok,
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
 EXISTS(SELECT FROM api_plan x WHERE x.account=r.oid AND x.fn=p.oid))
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
 AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('75de04c867f17add0f26591afa46b52518050588a66193c393d1fd0d0ed1360d', '8276b08a2ccf2e323de42249abef8b7f9a7f4fce694e70a5bcffc50dc20ecfd9')
 ELSE encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IN ('c590163bb25ec25b262de97aca489a544677c4d97057f336b7b7b650a4fdff1e', '5de781e6f9cddd2e0b4e2b30c84d22ba7f3378ba8ced091a8fc97b116aa70c9a') END)
 FROM pg_proc p WHERE p.oid IN ('experiences_private.guard_v1(text,boolean)'::regprocedure,
 'experiences_private.drain_v1()'::regprocedure)) AS guards_ok
 FROM prior CROSS JOIN target)
SELECT * FROM checks), bindings AS (
 SELECT login,issued_at,expires_at FROM collections_private.enrollment
 UNION ALL SELECT login,issued_at,expires_at FROM experiences_private.enrollment)
SELECT branch,db,(history_ok AND ledger_ok AND dependencies_ok AND binding_ok AND enrollment_ok
 AND membership_ok AND pilot_ok AND scope_ok AND guards_ok) AS closed_ok,(current_setting('neon.branch_id')<>'br-crimson-fog-ae22ws22' OR EXISTS(
 SELECT FROM experiences_private.enrollment WHERE login='experiences_runtime_dev'
 AND issued_at='2027-01-01 01:30:05.746746+00'::timestamptz
 AND expires_at='2027-03-31 06:00:19.647403+00'::timestamptz AND expires_at>clock_timestamp())) AS preserved_ok,
 (SELECT count(*) FROM collections_private.delivery_143)=(SELECT count(*) FROM selected)
 AND (SELECT count(*) FROM dojo.audit_log WHERE request_id LIKE 'WU-1663:143:%')=(SELECT count(*) FROM selected)
 AND EXISTS(SELECT FROM pg_class c WHERE oid='collections_private.delivery_143'::regclass AND relowner='tullyelly_admin'::regrole
 AND relkind='r' AND NOT relrowsecurity AND NOT EXISTS(SELECT FROM aclexplode(c.relacl) WHERE grantee<>c.relowner)
 AND NOT EXISTS(SELECT FROM pg_attribute WHERE attrelid=c.oid AND attacl IS NOT NULL)
 AND NOT EXISTS(SELECT FROM pg_trigger WHERE tgrelid=c.oid))
 AND NOT EXISTS(SELECT FROM selected s WHERE NOT EXISTS(
 SELECT FROM collections_private.delivery_143 d JOIN bindings b ON b.login=d.client JOIN pg_roles r ON r.rolname=b.login
 JOIN dojo.audit_log a ON a.request_id='WU-1663:143:'||s.client
 WHERE d.client=s.client AND r.rolcanlogin AND b.issued_at=d.issued AND b.expires_at=r.rolvaliduntil
 AND b.expires_at=d.issued+interval '2160 hours' AND b.expires_at>clock_timestamp()
 AND auth.pgp_key_id(d.packet)=auth.pgp_key_id(decode(s.cert,'hex'))
 AND a.actor_user_id='3139edc3-2957-4804-aabc-814070eab5d2' AND a.action='groups.credential.stage.v1' AND a.feature_key='groups.credential.stage.v1' AND a.effect='success'
 AND a.meta=jsonb_build_object('enabled',false,'host','pending','sha256',encode(sha256(d.packet),'hex')))) AS packet_ok,
 EXISTS(SELECT FROM dojo.schema_migration WHERE filename='143_group_enrollment.sql' AND checksum='89420608025e7c25f89a271e003304ec88ec7a86e2c317dbb77b8c019d00e878'
 AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL) AS recorded_ok
 FROM baseline), targets(branch,client,expiry) AS (VALUES
 ('br-crimson-fog-ae22ws22','collections_runtime_dev','2027-04-01 07:47:08+00'::timestamptz),
 ('br-withered-snow-aea0yck6','collections_runtime_prod','2027-04-01 07:48:55+00'::timestamptz),
 ('br-withered-snow-aea0yck6','experiences_runtime_prod','2027-04-01 07:48:55+00'::timestamptz),
 ('br-crimson-fog-ae22ws22','experiences_runtime_dev','2027-03-31 06:00:19.647403+00'::timestamptz)),
 local_roles AS (SELECT t.*,r.oid FROM targets t JOIN pg_roles r ON r.rolname=t.client
 WHERE t.branch=current_setting('neon.branch_id') AND r.rolcanlogin=(true)
 AND r.rolvaliduntil=t.expiry AND t.expiry>clock_timestamp() AND r.rolconnlimit=2
 AND r.rolconfig IS NULL AND NOT (r.rolsuper OR r.rolinherit OR r.rolcreaterole OR r.rolcreatedb
 OR r.rolreplication OR r.rolbypassrls) AND has_database_privilege(r.oid,current_database(),'CONNECT')
 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid OR (roleid=r.oid AND member<>'tullyelly_admin'::regrole))
 AND NOT EXISTS(SELECT FROM pg_db_role_setting WHERE setrole=r.oid))
SELECT checked.*,(EXISTS(SELECT FROM dojo.schema_migration WHERE filename='144_group_login.sql' AND checksum='726ef0e44c65ad043b856421cb0358609c022cf1c96a23f3b0bd780389a73ebd'
 AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)) AS slot_ok,
 (SELECT count(*) FROM local_roles)=2 AND NOT EXISTS(
 SELECT FROM local_roles l JOIN pg_namespace n ON n.nspname NOT IN ('pg_catalog','information_schema','public')
 WHERE n.nspname !~ '^pg_(temp|toast)' AND (has_schema_privilege(l.oid,n.oid,'CREATE') OR has_schema_privilege(l.oid,n.oid,'USAGE')
 IS DISTINCT FROM EXISTS(SELECT FROM api_plan x WHERE x.account=l.oid AND x.ns=n.oid))) AS isolation_ok,
 NOT EXISTS(SELECT FROM local_roles l CROSS JOIN pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname !~ '^pg_(temp|toast)'
 AND CASE WHEN c.relkind='S' THEN has_sequence_privilege(l.oid,c.oid,'USAGE,SELECT,UPDATE')
 WHEN c.relkind IN ('r','p','v','m','f') THEN has_table_privilege(l.oid,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
 OR has_any_column_privilege(l.oid,c.oid,'SELECT,INSERT,UPDATE,REFERENCES') ELSE false END) AS tables_ok,
 NOT EXISTS(SELECT FROM local_roles l CROSS JOIN pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('collections_api','experiences_api') AND has_function_privilege(l.oid,p.oid,'EXECUTE') IS DISTINCT FROM
 EXISTS(SELECT FROM api_plan x WHERE x.account=l.oid AND x.fn=p.oid)) AS methods_ok
 FROM checked)
 SELECT base.*,(EXISTS(SELECT FROM dojo.schema_migration WHERE filename='145_group_access.sql' AND checksum='d459e3f15d6f647eac7faf7eca4849f272e0a33b23d088fefa329c31c9f1f3c9'
 AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)) AS access_ledger_ok,
 (SELECT count(*) FROM planned)=38 AND NOT EXISTS(SELECT FROM delta)
 AND NOT EXISTS(SELECT FROM api_plan x JOIN pg_proc p ON p.oid=x.fn JOIN pg_namespace n ON n.oid=x.ns
 WHERE p.proowner<>x.owner_id OR p.pronamespace<>x.ns OR NOT p.prosecdef OR n.nspowner<>'tullyelly_admin'::regrole
 OR EXISTS(SELECT FROM aclexplode(p.proacl) a WHERE a.grantee<>p.proowner AND a.grantee<>x.account))
 AND NOT EXISTS(SELECT FROM clients c CROSS JOIN pg_class t CROSS JOIN LATERAL aclexplode(t.relacl) a WHERE a.grantee=c.account)
 AND NOT EXISTS(SELECT FROM clients c CROSS JOIN pg_attribute t CROSS JOIN LATERAL aclexplode(t.attacl) a WHERE t.attacl IS NOT NULL AND a.grantee=c.account)
 AS access_ok FROM base), comparisons AS (
(WITH expected AS (
VALUES
('agents','save-point','minecraft','minecraft',4,'0719d9e5eb3a8ccf65590f7c215653d59c5d5754c4ce9f0a4fe536a445de09db','efdf8153ff31f520c8c5f376b8b9927776a22acdcf2079ef5ad0902dfc3d65b2',1820,2552),
('call-a-save-point','save-point','mewgenics','mewgenics',1,'7bd72d176ae9e4ccc04be997ea0244edb66fdd1907f88cdd3db7cd222f4957c8','a728ee48766bf892c06e761979837dcf1ab1468b5eb8b1dbf8232d6da310e458',133,1663),
('day-two','save-point','gta-vi','gta-vi',2,'1da7787ecee4760f6b6ea20b35ecf30c97d351c864303918c7d3f076871560f8','373884f5b1f7177101bf32f076d893f2b21a8ac2c236aa477b75cbffab6e3254',228,821),
('deadpool-chrome','table-schema','10','harvest-bread',2,'30821607d5b2c18c4f7398356c7935436e90108746c41763d17fc3013f5825f1','83da76568054e538b488037c2ea6abf578b0b3816d11da0e356aa77d615f97e1',1498,2009),
('desolation-of-smaug','save-point','gta-vi','gta-vi',3,'c3b43b923ddee87e5341fbed939cc8b60f6c642920abf94dd7e779ca15666f20','9e8dd1f8bec1196a8ae300ddaf8a01db4153777283c6b7022d0b79b11f68aab2',3196,3647),
('dr-no','save-point','gta-vi','gta-vi',2,'74d3e0d8aec871349e1692b98b536bc2a5d8a3b0fbb7ced78cfd9a8a76a9d41d','4bea2cc645dbf0f327c922a669f4755643717f1764486bdd9117de151e7457f2',656,917),
('draft','table-schema','2','draft-gastropub',1,'e8feb4c9777da954c5ba3ab24dc08ae5e3232a426370ada57f2dd42a3e1b8aec','d5042f727cd33d6969ebdb1a7dddac03069ddefe024717ea87353cbbb293694c',126,1344),
('gta-vi-released','save-point','gta-vi','gta-vi',2,'3913f241454c7c63d88512b14880a3ab7e8de8674ee453a0dd1bed4c1fd35a01','ff26ea8ac015337b61984deccccd7013d02a2fdf788f7c5265281f95496b25cc',1323,2092),
('have-box-will-travel','golden-age','antique-up','antique-up',2,'90f5388b6cf72868cbbf75d64f119f606a8a5594ca4f29273a9747b8ced2501b','c166f9a881d0bd8962ef9d087da3c87e839907429c441d396c90fd369ed4861a',598,1593),
('interviews','save-point','gta-vi','gta-vi',4,'5cd4c7822c2d6d3fb7a7fc7ad8ceff9b29e281817de973decd9fc1fa4e7e1ecf','72daa4ecf51fe6e19f5a2a3e09fbcfc5d0ab5b224a65112b0787f434637758c6',2585,2966),
('self-care','golden-age','originals','originals',2,'da89028e70f9cb444f175b61112b3069ae00487fddc366f6963ccb0865a40e6f','7e0372feb8b4885862a5576b647d0502f0733b5515eb33fc66a1b7ff5f3e58e8',675,2076),
('skyfall','save-point','gta-vi','gta-vi',1,'bf9032d61d06d884ab5ff1ec14f0b3ab99f1d1e75f92a86bbfd537aa77f3a69e','a0fe67a991d2e089d321fa73f0160a54dc511060662bdbae8293ad3b5fcdf750',112,441),
('skyfall','save-point','gta-vi','gta-vi',3,'bf9032d61d06d884ab5ff1ec14f0b3ab99f1d1e75f92a86bbfd537aa77f3a69e','12fab7ab676dc86dfedfb2dc45ede24b0047f5f9bb91d2dd940432d143f01917',1761,2492),
('trouble-mountain','save-point','gta-vi','gta-vi',2,'9957647d41c0275ca73f24c289963df60f21442399a589b56777d25f6a2c1e29','cb087ded6641d71a289e22bba6cb5114473b6a9f89d7d0a6acdf0cb334b40a6a',696,1043),
('usa-usa-usa','table-schema','1','colossal-cafe',2,'1540abd0c9535e38833f25e3f1fe4439ab322f7ae05b7fa66dde7aa7208dede0','17a66d499c1ee4bfe26defc247247f2901d65242051e32939c1099b8696d24c0',528,1334),
('wuthering-heights','golden-age','half-price','half-price',4,'6b9e272df35116ec2a92cf04b5d0c103197b8a7513ab1f53217cff00985f004e','b12daa9b0ce02c6815a82be7fd5bb0e391576328a2f7eb890fd0f2837ae73a64',1433,2334)
), actual AS (SELECT slug,kind,token,external_key,ordinal,file_hash,section_hash,first_byte,end_byte FROM dojo.xp_import_section )
SELECT 'import_section' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT 'review_type',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.review_type
UNION ALL
SELECT 'review_subject',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.review_subject
UNION ALL
SELECT 'review_reference',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.review_reference
UNION ALL
SELECT 'lcs_header',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.lcs_header
UNION ALL
SELECT 'usps_header',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.usps_header
UNION ALL
SELECT 'bricks_header',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.bricks_header
UNION ALL
SELECT 'lcs_day',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.lcs_day
UNION ALL
SELECT 'usps_day',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.usps_day
UNION ALL
SELECT 'bricks_day',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.bricks_day
UNION ALL
SELECT 'tcdb_trade',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.tcdb_trade
UNION ALL
SELECT 'tcdb_trade_day',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.tcdb_trade_day
UNION ALL
SELECT 'set_collector_header',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.set_collector_header
UNION ALL
SELECT 'set_collector_snapshot',id::bigint,created_at,created_by::text,updated_at,updated_by::text FROM dojo.set_collector_snapshot
), actual AS (SELECT relation_name,source_id,created_at,created_by,updated_at,updated_by FROM dojo.xp_origin )
SELECT 'origin' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT 'review_type',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.review_type src
UNION ALL
SELECT 'review_subject',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.review_subject src
UNION ALL
SELECT 'review_reference',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.review_reference src
UNION ALL
SELECT 'lcs_header',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.lcs_header src
UNION ALL
SELECT 'usps_header',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.usps_header src
UNION ALL
SELECT 'bricks_header',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.bricks_header src
UNION ALL
SELECT 'lcs_day',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.lcs_day src
UNION ALL
SELECT 'usps_day',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.usps_day src
UNION ALL
SELECT 'bricks_day',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.bricks_day src
UNION ALL
SELECT 'tcdb_trade',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.tcdb_trade src
UNION ALL
SELECT 'tcdb_trade_day',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.tcdb_trade_day src
UNION ALL
SELECT 'set_collector_header',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.set_collector_header src
UNION ALL
SELECT 'set_collector_snapshot',id::bigint,sha256(convert_to(to_jsonb(src)::text,'UTF8')) FROM dojo.set_collector_snapshot src
), actual AS (SELECT relation_name,source_id,digest FROM dojo.xp_import_digest )
SELECT 'import_digest' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT t.slug,s.external_id,s.name,s.url FROM dojo.review_subject s JOIN dojo.review_type t ON t.id=s.review_type_id
UNION ALL SELECT 'lcs',lcs_slug,lcs_name,url FROM dojo.lcs_header
UNION ALL SELECT 'usps',city_slug,city_name,NULL FROM dojo.usps_header
UNION ALL SELECT 'bricks',lego_id,set_name,NULL FROM dojo.bricks_header
UNION ALL SELECT 'trade',trade_id,NULL,NULL FROM dojo.tcdb_trade
UNION ALL SELECT 'sets',set_slug,set_name,tcdb_set_url FROM dojo.set_collector_header
), actual AS (SELECT kind,canonical,display_name,url FROM dojo.xp_subject )
SELECT 'subject' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT kind,'canonical',canonical,id,'original key' FROM dojo.xp_subject
UNION ALL SELECT t.slug,'review_subject',s.id::text,x.id,'legacy subject'
 FROM dojo.review_subject s JOIN dojo.review_type t ON t.id=s.review_type_id
 JOIN dojo.xp_subject x ON (x.kind,x.canonical)=(t.slug,s.external_id)
UNION ALL SELECT m.kind,'mdx',m.token,x.id,m.slug
 FROM dojo.xp_import_section m JOIN dojo.xp_subject x ON (x.kind,x.canonical)=(m.kind,m.external_key)
 WHERE m.kind='table-schema'
), actual AS (SELECT kind,namespace,token,subject,evidence FROM dojo.xp_alias )
SELECT 'alias' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.id,s.id,s.city,s.state FROM dojo.lcs_header s JOIN dojo.xp_subject x ON x.kind='lcs' AND x.canonical=s.lcs_slug
), actual AS (SELECT subject,legacy_id,city,state FROM dojo.xp_shop )
SELECT 'shop' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.id,s.id,s.state FROM dojo.usps_header s JOIN dojo.xp_subject x ON x.kind='usps' AND x.canonical=s.city_slug
), actual AS (SELECT subject,legacy_id,state FROM dojo.xp_office )
SELECT 'office' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.id,s.id,s.subset,s.lego_id,s.tag,s.piece_count FROM dojo.bricks_header s JOIN dojo.xp_subject x ON x.kind='bricks' AND x.canonical=s.lego_id
), actual AS (SELECT subject,legacy_id,subset,lego_id,tag,pieces FROM dojo.xp_kit )
SELECT 'kit' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.id,s.id FROM dojo.tcdb_trade s JOIN dojo.xp_subject x ON x.kind='trade' AND x.canonical=s.trade_id
), actual AS (SELECT subject,trade_pk FROM dojo.xp_trade )
SELECT 'trade' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.id,s.id FROM dojo.set_collector_header s JOIN dojo.xp_subject x ON x.kind='sets' AND x.canonical=s.set_slug
), actual AS (SELECT subject,header FROM dojo.xp_card_set )
SELECT 'card_set' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT id FROM dojo.xp_subject WHERE kind='save-point'
), actual AS (SELECT subject FROM dojo.xp_game )
SELECT 'game' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT id FROM dojo.xp_subject WHERE kind='table-schema'
), actual AS (SELECT subject FROM dojo.xp_restaurant )
SELECT 'restaurant' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT id FROM dojo.xp_subject WHERE kind='golden-age'
), actual AS (SELECT subject FROM dojo.xp_dealer )
SELECT 'dealer' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT x.subject,'lcs',d.visit_date,row_number() OVER (PARTITION BY x.subject,d.visit_date ORDER BY d.id)::integer,
 d.created_at,coalesce(d.created_by,'unknown'),'lcs_day',d.id::bigint
 FROM dojo.lcs_day d JOIN dojo.xp_shop x ON x.legacy_id=d.lcs_header_id
UNION ALL
SELECT x.subject,'usps',d.visit_date,row_number() OVER (PARTITION BY x.subject,d.visit_date ORDER BY d.id)::integer,
 d.created_at,coalesce(d.created_by,'unknown'),'usps_day',d.id::bigint
 FROM dojo.usps_day d JOIN dojo.xp_office x ON x.legacy_id=d.usps_header_id
UNION ALL
SELECT x.subject,'bricks',d.build_date,row_number() OVER (PARTITION BY x.subject,d.build_date ORDER BY d.id)::integer,
 d.created_at,coalesce(d.created_by,'unknown'),'bricks_day',d.id::bigint
 FROM dojo.bricks_day d JOIN dojo.xp_kit x ON x.legacy_id=d.bricks_header_id
UNION ALL
SELECT x.subject,'trade',d.trade_date,row_number() OVER (PARTITION BY x.subject,d.trade_date ORDER BY d.id)::integer,
 d.created_at,coalesce(d.created_by,'unknown'),'tcdb_trade_day',d.id::bigint
 FROM dojo.tcdb_trade_day d JOIN dojo.tcdb_trade h ON h.trade_id=d.trade_id JOIN dojo.xp_trade x ON x.trade_pk=h.id
), actual AS (SELECT subject,kind,occurred_on,stop,logged_at,actor,source_table,source_id FROM dojo.xp_event )
SELECT 'event' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT e.id,e.subject,d.visit_date FROM dojo.xp_event e JOIN dojo.lcs_day d ON e.source_table='lcs_day' AND e.source_id=d.id
), actual AS (SELECT event,subject,day FROM dojo.xp_visit )
SELECT 'visit' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT e.id,e.subject,d.visit_date FROM dojo.xp_event e JOIN dojo.usps_day d ON e.source_table='usps_day' AND e.source_id=d.id
), actual AS (SELECT event,subject,day FROM dojo.xp_postal )
SELECT 'postal' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT e.id,e.subject,d.build_date,d.bags FROM dojo.xp_event e JOIN dojo.bricks_day d ON e.source_table='bricks_day' AND e.source_id=d.id
), actual AS (SELECT event,subject,day,bags FROM dojo.xp_build )
SELECT 'build' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT e.id,e.subject,d.trade_date,d.side FROM dojo.xp_event e JOIN dojo.tcdb_trade_day d ON e.source_table='tcdb_trade_day' AND e.source_id=d.id
), actual AS (SELECT event,subject,day,side FROM dojo.xp_milestone )
SELECT 'milestone' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT 'lcs_header',h.id::bigint,x.id,NULL::text,h.rating,'undated' FROM dojo.lcs_header h
 JOIN dojo.xp_subject x ON x.kind='lcs' AND x.canonical=h.lcs_slug WHERE h.rating IS NOT NULL
UNION ALL
SELECT 'usps_header',h.id::bigint,x.id,NULL::text,h.rating,'undated' FROM dojo.usps_header h
 JOIN dojo.xp_subject x ON x.kind='usps' AND x.canonical=h.city_slug WHERE h.rating IS NOT NULL
UNION ALL
SELECT 'bricks_header',h.id::bigint,x.id,NULL::text,h.review_score,'undated' FROM dojo.bricks_header h
 JOIN dojo.xp_subject x ON x.kind='bricks' AND x.canonical=h.lego_id WHERE h.review_score IS NOT NULL
UNION ALL
SELECT 'set_collector_header',h.id::bigint,x.id,NULL::text,h.rating,'undated' FROM dojo.set_collector_header h
 JOIN dojo.xp_subject x ON x.kind='sets' AND x.canonical=h.set_slug WHERE h.rating IS NOT NULL
UNION ALL
SELECT 'review_reference',r.id,a.subject,r.rating_raw,r.rating_numeric,
 CASE WHEN r.post_slug IN ('draft','usa-usa-usa') THEN 'aggregate' ELSE 'unknown' END
 FROM dojo.review_reference r JOIN dojo.xp_alias a ON a.namespace='review_subject' AND a.token=r.review_subject_id::text
 WHERE r.rating_raw IS NOT NULL OR r.rating_numeric IS NOT NULL
), actual AS (SELECT source_table,source_id,subject,raw_score,score,attribution FROM dojo.xp_historical_score )
SELECT 'historical_score' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT s.id,t.id,'legacy-related' FROM dojo.set_collector_snapshot s JOIN dojo.tcdb_trade t ON t.trade_id=s.tcdb_trade_id
), actual AS (SELECT snapshot,trade,evidence FROM dojo.xp_snapshot_trade )
SELECT 'snapshot_trade' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT DISTINCT r.post_slug,r.post_url,r.post_title,r.post_date,m.file_hash,'published'
 FROM dojo.review_reference r JOIN dojo.xp_import_section m ON m.slug=r.post_slug
), actual AS (SELECT slug,url,title,published_on,source_hash,status FROM dojo.xp_document )
SELECT 'document' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT d.id,m.ordinal,m.section_hash,m.first_byte,m.end_byte
 FROM dojo.xp_document d JOIN dojo.xp_import_section m USING(slug)
), actual AS (SELECT document,ordinal,section_hash,start_offset,end_offset FROM dojo.xp_passage )
SELECT 'passage' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT document,'release-section-'||ordinal,id FROM dojo.xp_passage
), actual AS (SELECT document,anchor,passage FROM dojo.xp_fragment )
SELECT 'fragment' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT p.id,x.id FROM dojo.xp_document d JOIN dojo.xp_import_section m USING(slug)
 JOIN dojo.xp_passage p ON p.document=d.id AND p.ordinal=m.ordinal
 JOIN dojo.xp_subject x ON (x.kind,x.canonical)=(m.kind,m.external_key)
), actual AS (SELECT passage,target FROM dojo.xp_passage_subject )
SELECT 'passage_subject' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(WITH expected AS (
SELECT r.id,a.subject,p.id,r.section_ordinal
 FROM dojo.review_reference r JOIN dojo.xp_alias a ON a.namespace='review_subject' AND a.token=r.review_subject_id::text
 JOIN dojo.xp_document d ON d.slug=r.post_slug JOIN dojo.xp_passage p ON p.document=d.id
 JOIN dojo.xp_passage_subject ps ON ps.passage=p.id AND ps.target=a.subject
 WHERE d.slug<>'skyfall' OR p.ordinal=r.section_ordinal
), actual AS (SELECT reference_id,subject,passage,original_ordinal FROM dojo.xp_citation )
SELECT 'citation' AS relation_name, count(*) AS differences FROM (
 (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected)
) delta)
UNION ALL
(SELECT 'coverage' AS relation_name, count(*) AS differences FROM (
 SELECT id FROM dojo.review_reference EXCEPT SELECT reference_id FROM dojo.xp_citation
) missing)
UNION ALL
(SELECT 'conservation' AS relation_name, count(*) AS differences FROM (VALUES
 ((SELECT count(*) FROM dojo.xp_event),(SELECT count(*) FROM dojo.lcs_day)+(SELECT count(*) FROM dojo.bricks_day)+(SELECT count(*) FROM dojo.usps_day)+(SELECT count(*) FROM dojo.tcdb_trade_day)),
 ((SELECT count(*) FROM dojo.xp_snapshot_trade),(SELECT count(*) FROM dojo.set_collector_snapshot WHERE tcdb_trade_id IS NOT NULL)),
 ((SELECT count(*) FROM dojo.xp_passage_subject),(SELECT count(*) FROM dojo.xp_passage)),
 ((SELECT count(*) FROM dojo.xp_alias WHERE namespace='mdx'),3::bigint),
 ((SELECT count(*) FROM dojo.xp_subject),(SELECT count(*) FROM dojo.review_subject)+(SELECT count(*) FROM dojo.lcs_header)+(SELECT count(*) FROM dojo.usps_header)+(SELECT count(*) FROM dojo.bricks_header)+(SELECT count(*) FROM dojo.tcdb_trade)+(SELECT count(*) FROM dojo.set_collector_header))
) c(actual,expected) WHERE actual<>expected)
)
SELECT profile.*,(NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '146%' AND filename<>'146_experience_public.sql') AND EXISTS(SELECT FROM dojo.schema_migration WHERE filename='146_experience_public.sql'
 AND checksum='769dc53944ed5749527a6f7d4f947933edd14c58adabc313cefb916236001485' AND checksum_algorithm='sha256' AND status='applied'
 AND applied_at IS NOT NULL AND error_message IS NULL)) AS publication_ledger_ok,
 (SELECT count(*)=27 AND bool_and(differences=0) FROM comparisons) AS parity_ok,
 (SELECT count(*)=3 FROM pg_attrdef d JOIN pg_attribute a
 ON a.attrelid=d.adrelid AND a.attnum=d.adnum
 WHERE d.adrelid IN ('dojo.xp_subject'::regclass,'dojo.xp_event'::regclass,'dojo.xp_revision'::regclass)
 AND a.attname='public' AND a.attnotnull AND pg_get_expr(d.adbin,d.adrelid)='true') AS defaults_ok,
 (NOT EXISTS(SELECT FROM pg_trigger WHERE NOT tgisinternal AND tgrelid IN
 ('dojo.xp_subject'::regclass,'dojo.xp_event'::regclass,'dojo.xp_revision'::regclass))
 AND NOT EXISTS(SELECT FROM dojo.xp_subject WHERE public IS DISTINCT FROM true OR retired_at IS NOT NULL)
 AND NOT EXISTS(SELECT FROM dojo.xp_event WHERE public IS DISTINCT FROM true OR withdrawn_at IS NOT NULL
 OR source_id IS NULL OR source_table NOT IN ('bricks_day','lcs_day','usps_day','tcdb_trade_day'))
 AND NOT EXISTS(SELECT FROM dojo.xp_opinion) AND NOT EXISTS(SELECT FROM dojo.xp_revision)
 AND (SELECT count(*)=1 AND bool_and(identity_kind='owner') FROM dojo.xp_reviewer)) AS imported_ok
FROM profile), comparison AS (-- WU-1663. Shadow projection only. Only cited published passages contribute reviews.
WITH active AS (
 SELECT id,kind,canonical,display_name FROM dojo.xp_subject
 WHERE public AND retired_at IS NULL
), events AS (
 SELECT s.*,e.id event,e.occurred_on FROM active s
 JOIN dojo.xp_event e ON e.subject=s.id WHERE e.public AND e.withdrawn_at IS NULL
), candidate AS (
 SELECT s.occurred_on AS activity_date,
    'tcdb_trade'::text AS activity_type,
    day.side AS activity_subtype,
    s.canonical AS source_id,
    partner.tcdb_username AS title,
        CASE
            WHEN day.side = 'sent'::text THEN trade.sent
            ELSE trade.received
        END::bigint AS activity_value,
    '/cardattack/tcdb-trades/'::text || s.canonical AS destination_path,
    jsonb_strip_nulls(jsonb_build_object('tradePartnerId', partner.id, 'tcdbUsername', partner.tcdb_username, 'sent', trade.sent, 'received', trade.received)) AS metadata
   FROM events s
 JOIN dojo.xp_milestone day ON day.event=s.event
 JOIN dojo.xp_trade x ON x.subject=s.id
 JOIN dojo.tcdb_trade trade ON trade.id=x.trade_pk
 JOIN dojo.tcdb_trade_partner partner ON partner.id=trade.trade_partner_id
 WHERE s.kind='trade' AND day.side IN ('sent','received')
UNION ALL
 SELECT s.occurred_on AS activity_date,
    'lcs_visit'::text AS activity_type,
    NULL::text AS activity_subtype,
    s.canonical AS source_id,
    s.display_name AS title,
    NULL::bigint AS activity_value,
    '/cardattack/lcs/'::text || s.canonical AS destination_path,
    jsonb_strip_nulls(jsonb_build_object('city', header.city, 'state', header.state, 'rating', h.score)) AS metadata
   FROM events s
 JOIN dojo.xp_shop header ON header.subject=s.id
 JOIN dojo.xp_visit day ON day.event=s.event
 LEFT JOIN dojo.xp_historical_score h ON h.subject=s.id AND h.source_table='lcs_header'
 AND h.source_id=header.legacy_id AND h.attribution='undated'
 WHERE s.kind='lcs'
UNION ALL
 SELECT s.occurred_on AS activity_date,
    'usps_visit'::text AS activity_type,
    NULL::text AS activity_subtype,
    s.canonical AS source_id,
    s.display_name AS title,
    NULL::bigint AS activity_value,
    '/cardattack/usps/'::text || s.canonical AS destination_path,
    jsonb_build_object('state', header.state, 'rating', h.score) AS metadata
   FROM events s
 JOIN dojo.xp_office header ON header.subject=s.id
 JOIN dojo.xp_postal day ON day.event=s.event
 LEFT JOIN dojo.xp_historical_score h ON h.subject=s.id AND h.source_table='usps_header'
 AND h.source_id=header.legacy_id AND h.attribution='undated'
 WHERE s.kind='usps'
UNION ALL
 SELECT s.occurred_on AS activity_date,
    'bricks_build'::text AS activity_type,
    header.subset AS activity_subtype,
    s.canonical AS source_id,
    s.display_name AS title,
    NULL::numeric AS activity_value,
    '/unclejimmy/bricks/'::text || s.canonical AS destination_path,
    jsonb_strip_nulls(jsonb_build_object('bags', day.bags, 'pieces', header.pieces)) AS metadata
   FROM events s
 JOIN dojo.xp_kit header ON header.subject=s.id
 JOIN dojo.xp_build day ON day.event=s.event
 WHERE s.kind='bricks'
UNION ALL
 SELECT snapshot.snapshot_date AS activity_date,
    'set_collector'::text AS activity_type,
    NULL::text AS activity_subtype,
    s.canonical AS source_id,
    s.display_name AS title,
    snapshot.cards_owned AS activity_value,
    '/cardattack/set-collector/'::text || s.canonical AS destination_path,
    jsonb_strip_nulls(jsonb_build_object('cardsOwned', snapshot.cards_owned, 'totalCards', header.total_cards, 'tradeId', snapshot.tcdb_trade_id)) AS metadata
   FROM active s
 JOIN dojo.xp_card_set x ON x.subject=s.id
 JOIN dojo.set_collector_header header ON header.id=x.header
 JOIN dojo.set_collector_snapshot snapshot ON snapshot.set_collector_header_id=x.header
 WHERE s.kind='sets'
UNION ALL
 SELECT d.published_on, 'review'::text, s.kind, s.canonical, coalesce(s.display_name,d.title),
 h.score,d.url,jsonb_strip_nulls(jsonb_build_object('reviewType',t.label,'rating',h.raw_score,'chronicleTitle',d.title))
 FROM dojo.xp_citation c
 JOIN active s ON s.id=c.subject
 JOIN dojo.review_type t ON t.slug=s.kind
 JOIN dojo.xp_passage p ON p.id=c.passage
 JOIN dojo.xp_document d ON d.id=p.document
 LEFT JOIN dojo.xp_historical_score h ON h.source_table='review_reference'
 AND h.source_id=c.reference_id AND h.subject=s.id
 WHERE p.verified AND d.status='published' AND d.published_on<=(now() AT TIME ZONE 'America/Chicago')::date
), live AS (
 SELECT activity_date,activity_type,activity_subtype,source_id,title,activity_value,destination_path,metadata
 FROM dojo.v_shaolin_site_activity
), missing AS (TABLE live EXCEPT ALL TABLE candidate),
extra AS (TABLE candidate EXCEPT ALL TABLE live)
SELECT current_setting('neon.branch_id') branch,
 (SELECT count(*) FROM live) live_rows,(SELECT count(*) FROM candidate) projected_rows,
 (SELECT count(*) FROM missing) missing_rows,(SELECT count(*) FROM extra) extra_rows)
SELECT b.*,(NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '147%' AND filename<>'147_experience_links.sql') AND EXISTS(SELECT FROM dojo.schema_migration WHERE filename='147_experience_links.sql'
 AND checksum='5a979ab9770773900f84fbe4155107712e0bd23ad16316e7f1f8015d0ce8f6f6' AND checksum_algorithm='sha256' AND status='applied'
 AND applied_at IS NOT NULL AND error_message IS NULL)) AS links_ledger_ok,
 (a.live_rows=a.projected_rows AND a.missing_rows=0 AND a.extra_rows=0) AS activity_ok,
 (NOT EXISTS(SELECT FROM pg_trigger WHERE NOT tgisinternal
 AND tgrelid IN ('dojo.xp_document'::regclass,'dojo.xp_passage'::regclass))
 AND (SELECT count(*)=15 FROM dojo.xp_document)
 AND (SELECT count(*)=15 AND count(DISTINCT passage)=15 FROM dojo.xp_citation)
 AND (SELECT count(*)=16 AND bool_and(p.verified=(true AND EXISTS(
 SELECT FROM dojo.xp_citation c WHERE c.passage=p.id))) FROM dojo.xp_passage p)) AS links_ok
FROM baseline b CROSS JOIN comparison a)
SELECT previous.*,(NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '148%' AND filename<>'148_experience_readers.sql') AND EXISTS(SELECT FROM dojo.schema_migration WHERE filename='148_experience_readers.sql'
 AND checksum='967538dce965b8fb42c3f8572957be46e3de351494f1c3c0fd0c9d4f22c79e54' AND checksum_algorithm='sha256' AND status='applied'
 AND applied_at IS NOT NULL AND error_message IS NULL)) AS readers_ledger_ok,
 (SELECT count(*)=3 AND coalesce(bool_and(
 c.relkind='v' AND c.relowner='tullyelly_admin'::regrole
 AND coalesce(c.reloptions @> ARRAY['security_invoker=true','security_barrier=true'],false)
 AND NOT EXISTS(SELECT FROM aclexplode(c.relacl) a WHERE a.grantee<>c.relowner)
 AND NOT EXISTS(SELECT FROM pg_attribute WHERE attrelid=c.oid AND attacl IS NOT NULL)),true)
 FROM pg_class c WHERE c.relnamespace='dojo'::regnamespace AND c.relname IN ('v_experience_activity','v_experience_visits','v_experience_ratings')) AS views_ok,
 NOT EXISTS(SELECT FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) a
 WHERE defaclrole='tullyelly_admin'::regrole AND defaclobjtype='r'
 AND defaclnamespace IN (0,'dojo'::regnamespace) AND grantee<>defaclrole) AS defaults_acl_ok,
 NOT EXISTS(WITH original AS (SELECT * FROM dojo.v_shaolin_site_activity), shadow AS (SELECT * FROM dojo.v_experience_activity)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS activity_parity_ok,
NOT EXISTS(WITH original AS (SELECT 'lcs'::text kind,h.lcs_slug slug,h.lcs_name title,
 h.city city,h.state,h.url url,h.rating,d.visit_date
 FROM dojo.lcs_header h LEFT JOIN dojo.lcs_day d ON d.lcs_header_id=h.id
UNION ALL
SELECT 'usps'::text kind,h.city_slug slug,h.city_name title,
 NULL::text city,h.state,NULL::text url,h.rating,d.visit_date
 FROM dojo.usps_header h LEFT JOIN dojo.usps_day d ON d.usps_header_id=h.id), shadow AS (SELECT * FROM dojo.v_experience_visits)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS visits_parity_ok,
NOT EXISTS(WITH original AS (-- Only structured ratings. Resolve the latest revision before testing eligibility.
SELECT s.kind, s.canonical, e.occurred_on, e.stop, v.effective_on, v.score, v.verdict
FROM dojo.xp_opinion o
JOIN dojo.xp_subject s ON s.id=o.subject
JOIN dojo.xp_reviewer r ON r.id=o.reviewer
LEFT JOIN dojo.xp_event e ON e.id=o.event AND e.subject=s.id
JOIN LATERAL (
 SELECT effective_on, score, verdict, public, withdrawn
 FROM dojo.xp_revision WHERE opinion=o.id ORDER BY revision DESC LIMIT 1
) v ON true
WHERE s.public AND s.retired_at IS NULL AND v.public AND NOT v.withdrawn
 AND (o.event IS NULL OR (e.public AND e.withdrawn_at IS NULL))
 AND (r.identity_kind='owner' OR (r.identity_kind='guest' AND r.consent))
 AND (v.score IS NOT NULL OR v.verdict IS NOT NULL)), shadow AS (SELECT * FROM dojo.v_experience_ratings)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS ratings_parity_ok
FROM previous)
SELECT previous.*,(NOT EXISTS(SELECT FROM dojo.schema_migration WHERE filename LIKE '149%')) AS trade_ledger_ok,
 (SELECT count(*)=7 AND coalesce(bool_and(
 c.relkind='v' AND c.relowner='tullyelly_admin'::regrole
 AND coalesce(c.reloptions @> ARRAY['security_invoker=true','security_barrier=true'],false)
 AND NOT EXISTS(SELECT FROM aclexplode(c.relacl) a WHERE a.grantee<>c.relowner)
 AND NOT EXISTS(SELECT FROM pg_attribute WHERE attrelid=c.oid AND attacl IS NOT NULL)),true)
 FROM pg_class c WHERE c.relnamespace='dojo'::regnamespace AND c.relname IN ('v_experience_trade','v_experience_trade_day','v_experience_trade_card_traffic_trade','v_experience_trade_card_traffic_day','v_experience_trade_hall_of_fame_induction','v_experience_trade_hall_of_famer','v_experience_trade_partner_summary')) AS trade_views_ok,
 NOT EXISTS(SELECT FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) a
 WHERE defaclrole='tullyelly_admin'::regrole AND defaclobjtype='r'
 AND defaclnamespace IN (0,'dojo'::regnamespace) AND grantee<>defaclrole) AS trade_acl_ok,
 NOT EXISTS(WITH original AS (SELECT id,trade_id,trade_partner_id,sent,received FROM dojo.tcdb_trade), shadow AS (SELECT * FROM dojo.v_experience_trade)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS trade_parity_ok,
NOT EXISTS(WITH original AS (SELECT trade_id,trade_date,side FROM dojo.tcdb_trade_day), shadow AS (SELECT trade_id,trade_date,side FROM dojo.v_experience_trade_day)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS trade_day_parity_ok,
NOT EXISTS(WITH original AS (SELECT * FROM dojo.v_tcdb_trade_card_traffic_trade), shadow AS (SELECT * FROM dojo.v_experience_trade_card_traffic_trade)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS trade_card_traffic_trade_parity_ok,
NOT EXISTS(WITH original AS (SELECT * FROM dojo.v_tcdb_trade_card_traffic_day), shadow AS (SELECT * FROM dojo.v_experience_trade_card_traffic_day)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS trade_card_traffic_day_parity_ok,
NOT EXISTS(WITH original AS (SELECT * FROM dojo.v_tcdb_trade_hall_of_fame_induction), shadow AS (SELECT * FROM dojo.v_experience_trade_hall_of_fame_induction)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS trade_hall_of_fame_induction_parity_ok,
NOT EXISTS(WITH original AS (SELECT * FROM dojo.v_tcdb_trade_hall_of_famer), shadow AS (SELECT * FROM dojo.v_experience_trade_hall_of_famer)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS trade_hall_of_famer_parity_ok,
NOT EXISTS(WITH original AS (SELECT * FROM dojo.v_tcdb_trade_partner_summary), shadow AS (SELECT * FROM dojo.v_experience_trade_partner_summary)
 (TABLE original EXCEPT ALL TABLE shadow) UNION ALL (TABLE shadow EXCEPT ALL TABLE original)) AS trade_partner_summary_parity_ok
FROM previous) snapshot;
 IF EXISTS(SELECT FROM jsonb_each(to_jsonb(result)) WHERE right(key,3)='_ok' AND value IS DISTINCT FROM 'true'::jsonb)
 THEN RAISE EXCEPTION '149 reader mismatch %',row_to_json(result); END IF;
END $trade_readers$;
COMMIT;
