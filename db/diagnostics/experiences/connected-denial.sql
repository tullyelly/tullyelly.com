-- WU-1662. James only, development, while --connected waits. Run the entire file.
-- Expected trigger exceptions unwind each probe. No successful UPDATE is accepted.
BEGIN;
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='10s';
SET LOCAL transaction_timeout='30s';
DO $probe$
DECLARE
  expected constant text := 'Stop, drain and obtain a new approval before enabling';
  client integer;
  item text;
  denials integer := 0;
BEGIN
  IF current_database()<>'tullyelly_db' OR current_user<>'tullyelly_admin' OR session_user<>current_user
    OR current_setting('neon.branch_id',true) IS DISTINCT FROM 'br-crimson-fog-ae22ws22'
  THEN RAISE EXCEPTION 'Development owner only'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('cipher:schema-migrations',0));
  LOCK TABLE experiences_private.enrollment, experiences_private.operation IN SHARE ROW EXCLUSIVE MODE;
  IF NOT EXISTS (SELECT FROM dojo.schema_migration WHERE filename='138_clear_stop_approval.sql'
    AND checksum='6d512b4296bf96e2863f049c0c8057f829064b1b3f3c00afa02889401feadebb'
    AND checksum_algorithm='sha256' AND status='applied' AND applied_at IS NOT NULL AND error_message IS NULL)
    OR EXISTS (SELECT FROM dojo.schema_migration WHERE substring(filename from '^[0-9]+')::numeric>=138
      AND filename<>'138_clear_stop_approval.sql')
    OR NOT EXISTS (SELECT FROM experiences_private.enrollment e JOIN pg_roles r ON r.rolname=e.login
      WHERE e.singleton AND NOT e.enabled AND e.branch_id=current_setting('neon.branch_id')
      AND e.login='experiences_runtime_dev' AND r.rolcanlogin AND e.issued_at<=clock_timestamp()
      AND e.expires_at=r.rolvaliduntil AND e.expires_at>clock_timestamp())
    OR (SELECT array_agg(operation ORDER BY operation COLLATE "C") FROM experiences_private.operation)
      IS DISTINCT FROM ARRAY['card.lcs.save.v1','experience.postal.save.v1']
    OR EXISTS (SELECT FROM experiences_private.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL)
  THEN RAISE EXCEPTION 'Expected disabled 138 baseline'; END IF;
  IF (SELECT count(*) FROM pg_trigger t JOIN pg_proc p ON p.oid=t.tgfoid
      WHERE (t.tgrelid,t.tgname) IN (('experiences_private.enrollment'::regclass,'drain_group'),
        ('experiences_private.operation'::regclass,'drain_operation'))
      AND t.tgtype=19 AND t.tgenabled='O' AND NOT t.tgisinternal AND t.tgqual IS NULL
      AND p.oid='experiences_private.drain_v1()'::regprocedure AND NOT p.prosecdef
      AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='c58b5250f0923fbf32a4458e65dc3b09ae1ebef4022c236ed483c9f640d271c5')<>2
  THEN RAISE EXCEPTION 'Drain guard drift'; END IF;
  PERFORM pg_stat_clear_snapshot();
  SELECT pid INTO STRICT client FROM pg_stat_activity WHERE usesysid='experiences_runtime_dev'::regrole
    AND datname=current_database() AND application_name='WU-1662:connected:138';
  FOREACH item IN ARRAY ARRAY['group','card.lcs.save.v1','experience.postal.save.v1'] LOOP
    BEGIN
      IF item='group' THEN
        UPDATE experiences_private.enrollment SET enabled=true WHERE singleton AND NOT enabled;
      ELSE
        UPDATE experiences_private.operation SET enabled=true,approval=gen_random_uuid(),approved_at=clock_timestamp()
          WHERE operation=item AND NOT enabled;
      END IF;
      RAISE EXCEPTION 'Missing denial for %',item USING ERRCODE='P0004';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
      IF SQLERRM IS DISTINCT FROM expected THEN RAISE; END IF;
      denials := denials+1;
    END;
  END LOOP;
  PERFORM pg_stat_clear_snapshot();
  IF denials<>3 OR (SELECT count(*) FROM pg_stat_activity WHERE usesysid='experiences_runtime_dev'::regrole)<>1
    OR NOT EXISTS (SELECT FROM pg_stat_activity WHERE pid=client AND usesysid='experiences_runtime_dev'::regrole
      AND application_name='WU-1662:connected:138' AND datname=current_database())
    OR EXISTS (SELECT FROM experiences_private.enrollment WHERE enabled)
    OR EXISTS (SELECT FROM experiences_private.operation WHERE enabled OR approval IS NOT NULL OR approved_at IS NOT NULL)
  THEN RAISE EXCEPTION 'Session changed or controls drifted'; END IF;
END $probe$;
SELECT 'Group, LCS and USPS activation denied' AS result;
ROLLBACK;
