SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='45s';
DO $target$
BEGIN
  IF current_database() <> 'tullyelly_db' OR current_user <> 'tullyelly_admin'
     OR session_user <> current_user OR coalesce(current_setting('neon.branch_id',true),'')
     NOT IN ('br-crimson-fog-ae22ws22','br-withered-snow-aea0yck6') THEN
    RAISE EXCEPTION 'Wrong target or operator';
  END IF;
END $target$;
SELECT pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
LOCK TABLE dojo.schema_migration, dojo.authz_app, dojo.authz_role, dojo.authz_feature,
  dojo.authz_role_feature, dojo.authz_user_app_role IN SHARE ROW EXCLUSIVE MODE;
DO $scope$
BEGIN
  -- Same intended TCDB admin as 065. Never create a membership or widen access.
  IF (SELECT count(*) FROM dojo.authz_user_app_role m
      JOIN dojo.authz_role r ON r.id=m.role_id
      LEFT JOIN dojo.authz_app a ON a.id=m.app_id
      WHERE r.name='admin' AND (m.app_id IS NULL OR a.slug='tcdb')) <> 1
     OR NOT EXISTS (SELECT FROM dojo.authz_user_app_role m
      JOIN dojo.authz_role r ON r.id=m.role_id
      JOIN dojo.authz_app a ON a.id=m.app_id
      WHERE r.name='admin' AND a.slug='tcdb'
        AND m.user_id='3139edc3-2957-4804-aabc-814070eab5d2') THEN
    RAISE EXCEPTION 'TCDB admin scope changed, review before proceeding';
  END IF;
END $scope$;
DO $effect$
BEGIN
  IF NOT EXISTS (SELECT FROM dojo.authz_feature f
      JOIN dojo.authz_app a ON a.id=f.app_id
      JOIN dojo.authz_role_feature rf ON rf.feature_id=f.id
      JOIN dojo.authz_role r ON r.id=rf.role_id
      WHERE f.key='tcdb.snapshot.create' AND a.slug='tcdb' AND f.enabled
        AND r.name='admin' AND rf.effect='allow')
    OR (SELECT count(*) FROM dojo.authz_role_feature rf
      JOIN dojo.authz_feature f ON f.id=rf.feature_id
      WHERE f.key='tcdb.snapshot.create') <> 1 THEN
    RAISE EXCEPTION 'Unexpected snapshot authorization';
  END IF;
END $effect$;
