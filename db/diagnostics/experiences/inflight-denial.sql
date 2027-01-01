-- WU-1662. James only. Development while --inflight waits. Run the entire file.
BEGIN;
SET LOCAL search_path=pg_catalog,pg_temp;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='22s';
SET LOCAL transaction_timeout='30s';
DO $probe$
DECLARE
  deadline timestamptz;
  client integer;
  item text;
  observed integer := 0;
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
  PERFORM pg_stat_clear_snapshot();
  SELECT pid INTO STRICT client FROM pg_stat_activity WHERE usesysid='experiences_runtime_dev'::regrole
    AND datname=current_database() AND application_name='WU-1662:inflight:138';
  IF (SELECT count(*) FROM pg_stat_activity WHERE usesysid='experiences_runtime_dev'::regrole)<>1
  THEN RAISE EXCEPTION 'Unexpected additional group session'; END IF;
  FOR phase IN 1..4 LOOP
    BEGIN
      -- The subtransaction releases its row and signal locks together.
      IF phase<=2 THEN
        PERFORM 1 FROM experiences_private.enrollment WHERE singleton AND NOT enabled FOR NO KEY UPDATE;
      ELSE
        item := CASE WHEN phase=3 THEN 'card.lcs.save.v1' ELSE 'experience.postal.save.v1' END;
        PERFORM 1 FROM experiences_private.operation WHERE operation=item AND NOT enabled FOR NO KEY UPDATE;
      END IF;
      IF NOT FOUND THEN RAISE EXCEPTION 'Missing disabled control'; END IF;
      IF NOT pg_try_advisory_xact_lock(1662,13800+phase) THEN RAISE EXCEPTION 'Busy signal'; END IF;
      deadline := clock_timestamp()+interval '5 seconds';
      LOOP
        EXIT WHEN pg_blocking_pids(client)=ARRAY[pg_backend_pid()];
        IF clock_timestamp()>=deadline THEN RAISE EXCEPTION 'No blocked client in phase %',phase; END IF;
        PERFORM pg_sleep(0.025);
      END LOOP;
      RAISE EXCEPTION 'Release observed lock' USING ERRCODE='Z1662';
    EXCEPTION WHEN SQLSTATE 'Z1662' THEN
      observed := observed+1;
    END;
    IF phase<4 THEN
      LOOP
        PERFORM pg_stat_clear_snapshot();
        EXIT WHEN EXISTS (SELECT FROM pg_stat_activity WHERE pid=client
          AND usesysid='experiences_runtime_dev'::regrole AND datname=current_database()
          AND application_name='WU-1662:inflight:'||(13800+phase)::text);
        IF clock_timestamp()>=deadline THEN RAISE EXCEPTION 'Missing denial acknowledgement'; END IF;
        PERFORM pg_sleep(0.05);
      END LOOP;
    END IF;
  END LOOP;
  IF observed<>4 THEN RAISE EXCEPTION 'Incomplete lock proof'; END IF;
END $probe$;
SELECT 'Four blocked saves observed' AS result;
ROLLBACK;
