-- WU-1693. Apply only after the atomic Homies save is installed on this target.
BEGIN;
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
DO $grant$
DECLARE
  actor CONSTANT uuid := '3139edc3-2957-4804-aabc-814070eab5d2';
  prior_revision bigint;
BEGIN
  IF EXISTS (SELECT FROM dojo.schema_migration WHERE filename LIKE '151%')
     OR EXISTS (SELECT FROM dojo.authz_feature WHERE key='tcdb.snapshot.create') THEN
    RAISE EXCEPTION 'Existing history or feature. Stop and reconcile, never replace policy';
  END IF;
  prior_revision := dojo.authz_get_revision(actor);
  INSERT INTO dojo.authz_feature (app_id,key,description,enabled)
    SELECT id,'tcdb.snapshot.create','Create a daily Homies snapshot',true
    FROM dojo.authz_app WHERE slug='tcdb';
  INSERT INTO dojo.authz_role_feature (role_id,feature_id,effect)
    SELECT r.id,f.id,'allow' FROM dojo.authz_role r CROSS JOIN dojo.authz_feature f
    WHERE r.name='admin' AND f.key='tcdb.snapshot.create';
  PERFORM dojo.authz_bump_revision(actor);
  IF (dojo.authz_get_revision(actor) > prior_revision) IS NOT TRUE THEN
    RAISE EXCEPTION 'Missing policy revision change';
  END IF;
  PERFORM pg_notify('authz_changed',actor::text);
END $grant$;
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
COMMIT;
