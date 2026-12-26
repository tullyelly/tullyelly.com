import {
  BricksLogError,
  type AutomationEnvelope,
} from "../../lib/bricks-logging";
export interface DatabaseSession {
  query(
    sql: string,
    values?: unknown[],
  ): Promise<{ rows: Record<string, unknown>[] }>;
  end(): Promise<void>;
}
export interface ProtectedContext {
  open(): Promise<DatabaseSession>;
  checkArtifact(): Promise<void>;
  authorize(write: boolean): Promise<void>;
  inspect(db: DatabaseSession): Promise<Record<string, unknown>>;
  audit(event: Record<string, unknown>): void;
  development: boolean;
}
const first = async (db: DatabaseSession, sql: string, values?: unknown[]) =>
  (await db.query(sql, values)).rows[0]?.result as Record<string, unknown>;
export function verifyPersisted(
  receipt: Record<string, unknown>,
  read: Record<string, unknown>,
) {
  const header = read.header as Record<string, unknown> | null,
    day = read.day as Record<string, unknown> | null;
  if (
    !header ||
    !day ||
    String(header.id) !== receipt.header_id ||
    String(day.id) !== receipt.day_id ||
    day.bags !== receipt.bags ||
    day.build_date !== receipt.build_date ||
    header.review_score !== receipt.review_score ||
    header.set_name !== receipt.set_name ||
    header.tag !== receipt.tag ||
    header.piece_count !== receipt.piece_count
  )
    throw new BricksLogError("SAVED_FACTS_CHANGED_RECONCILE");
}
async function read(
  context: ProtectedContext,
  input: { legoId: string; buildDate: string; requestId?: string },
) {
  await context.authorize(false);
  await context.checkArtifact();
  const db = await context.open();
  try {
    await db.query("BEGIN READ ONLY");
    await db.query("SET LOCAL statement_timeout='10s'");
    await context.inspect(db);
    const result = await first(
      db,
      "SELECT automation_api.bricks_read_v1($1::text,$2::date,$3::uuid) AS result",
      [input.legoId, input.buildDate, input.requestId ?? null],
    );
    await db.query("COMMIT");
    return result;
  } finally {
    await db.end();
  }
}
/** Bounded recovery never submits a second save until an exact receipt read proves absence. */
export async function executeProtected(
  context: ProtectedContext,
  request: AutomationEnvelope,
): Promise<Record<string, unknown>> {
  const write = request.operation === "bricks.save.v1";
  await context.authorize(write);
  await context.checkArtifact();
  context.audit({
    operation: request.operation,
    requestId: write ? request.requestId : undefined,
    outcome: "attempt",
  });
  if (request.operation === "bricks.read.v1")
    return { database: "read-only", ...(await read(context, request.input)) };
  if (request.operation === "development.verify.v1") {
    if (!context.development) throw new BricksLogError("DEVELOPMENT_ONLY");
    const db = await context.open();
    try {
      await db.query("BEGIN");
      await db.query("SET LOCAL statement_timeout='10s'");
      await context.inspect(db);
      for (const sql of [
        "SELECT * FROM dojo.bricks_header LIMIT 0",
        "SELECT * FROM auth.users LIMIT 0",
        "DELETE FROM dojo.bricks_day WHERE false",
        "UPDATE dojo.bricks_day SET bags='probe' WHERE false",
        "INSERT INTO dojo.bricks_header(subset,lego_id,set_name,review_score) SELECT 'lego','9999901','probe',7 WHERE false",
        "SET ROLE bricks_routine_owner",
        "CREATE TABLE public.bricks_permission_probe(id integer)",
        "CREATE SCHEMA bricks_permission_probe",
        "SELECT pg_catalog.set_config('role','bricks_routine_owner',true)",
        "SELECT pg_catalog.query_to_xml('SELECT * FROM dojo.bricks_header',false,false,'')",
        "DO $probe$ BEGIN CREATE TEMP TABLE bricks_trigger_boundary(id integer); CREATE TRIGGER boundary AFTER INSERT ON bricks_trigger_boundary FOR EACH ROW EXECUTE FUNCTION dojo.refresh_homie_tcdb_rankings_after_snapshot_write(); END $probe$",
      ]) {
        await db.query("SAVEPOINT denied");
        let denied = false;
        try {
          await db.query(sql);
        } catch (error) {
          denied = (error as { code?: string }).code === "42501";
        }
        await db.query("ROLLBACK TO SAVEPOINT denied");
        if (!denied)
          throw new BricksLogError("DEVELOPMENT_PRIVILEGE_PROBE_FAILED");
      }
      const proof = await first(
        db,
        "SELECT automation_api.development_verify_v1() AS result",
      );
      await context.authorize(false);
      await context.checkArtifact();
      await context.inspect(db);
      await db.query("COMMIT");
      context.audit({ operation: request.operation, outcome: "passed" });
      return { database: "development-proof", proof, directAccessDenied: true };
    } catch (error) {
      await db.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      await db.end();
    }
  }
  if (request.operation === "health.v1") {
    const db = await context.open();
    try {
      return { database: "read-only", health: await context.inspect(db) };
    } finally {
      await db.end();
    }
  }
  return executeVerifiedWrite(context, {
    operation: request.operation,
    requestId: request.requestId,
    save: (db) =>
      first(
        db,
        "SELECT automation_api.bricks_save_v1($1::uuid,$2::jsonb) AS result",
        [request.requestId, JSON.stringify(request.input)],
      ),
    commitCheck: async (db) => {
      await db.query("SELECT automation_api.commit_check_v1() AS result");
    },
    read: () =>
      read(context, { ...request.input, requestId: request.requestId }),
    verify: verifyPersisted,
    audit: (receipt) => ({
      headerId: receipt.header_id,
      dayId: receipt.day_id,
    }),
  });
}

/** Shared transaction/recovery mechanics; each operation supplies fixed code, never caller SQL. */
export interface VerifiedWrite {
  operation: string;
  requestId: string;
  save(db: DatabaseSession): Promise<Record<string, unknown>>;
  commitCheck(db: DatabaseSession): Promise<void>;
  read(): Promise<Record<string, unknown>>;
  verify(
    receipt: Record<string, unknown>,
    observed: Record<string, unknown>,
  ): void;
  audit(receipt: Record<string, unknown>): Record<string, unknown>;
}
export async function executeVerifiedWrite(
  context: ProtectedContext,
  spec: VerifiedWrite,
): Promise<Record<string, unknown>> {
  let receipt: Record<string, unknown> | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) {
      await context.authorize(true);
      await context.checkArtifact();
    }
    const db = await context.open();
    let commitAttempted = false;
    try {
      await db.query("BEGIN");
      await db.query("SET LOCAL statement_timeout='10s'");
      await db.query("SET LOCAL lock_timeout='5s'");
      await context.inspect(db);
      receipt = await spec.save(db);
      if (receipt?.ok !== true) {
        await db.query("COMMIT");
        context.audit({
          operation: spec.operation,
          requestId: spec.requestId,
          outcome: receipt?.error ?? "DENIED",
        });
        return { database: "not-saved", ...receipt };
      }
      await context.authorize(true);
      await context.checkArtifact();
      await context.inspect(db);
      await spec.commitCheck(db);
      commitAttempted = true;
      await db.query("COMMIT");
    } catch (error) {
      if (!commitAttempted) await db.query("ROLLBACK").catch(() => undefined);
      context.audit({
        operation: spec.operation,
        requestId: spec.requestId,
        outcome: commitAttempted ? "commit-uncertain" : "rolled-back",
      });
      await db.end();
      if (!commitAttempted) throw error;
      let recovered: Record<string, unknown>;
      try {
        recovered = await spec.read();
      } catch {
        throw new BricksLogError("COMMIT_UNCERTAIN_READ_UNAVAILABLE");
      }
      const recorded = recovered.receipt as Record<string, unknown> | null;
      if (recorded) {
        if (receipt && recorded.fingerprint !== receipt.fingerprint)
          throw new BricksLogError("REQUEST_ID_CONFLICT");
        spec.verify(recorded, recovered);
        receipt = recorded;
        break;
      }
      // A completed authoritative receipt/facts read found no commit. One retry only.
      if (attempt === 1) throw new BricksLogError("SAVE_UNRESOLVED");
      continue;
    } finally {
      await db.end().catch(() => undefined);
    }
    break;
  }
  if (!receipt) throw new BricksLogError("SAVE_UNRESOLVED");
  let verified: Record<string, unknown>;
  try {
    verified = await spec.read();
  } catch {
    throw new BricksLogError("COMMITTED_READBACK_UNAVAILABLE");
  }
  if (
    (verified.receipt as Record<string, unknown> | null)?.fingerprint !==
    receipt.fingerprint
  )
    throw new BricksLogError("RECEIPT_MISMATCH");
  spec.verify(receipt, verified);
  context.audit({
    operation: spec.operation,
    requestId: spec.requestId,
    outcome: "verified",
    receiptOutcome: receipt.outcome,
    ...spec.audit(receipt),
  });
  return { database: "saved", receipt, persisted: true };
}
