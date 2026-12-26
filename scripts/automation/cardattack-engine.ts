import { BricksLogError } from "../../lib/bricks-logging";
import {
  verifyMemberships,
  type CardattackEnvelope,
} from "../../lib/cardattack-memberships";
import {
  executeVerifiedWrite,
  type DatabaseSession,
  type ProtectedContext,
} from "./engine";

const first = async (db: DatabaseSession, sql: string, values?: unknown[]) =>
  (await db.query(sql, values)).rows[0]?.result as Record<string, unknown>;
async function read(context: ProtectedContext, requestId?: string) {
  await context.authorize(false);
  await context.checkArtifact();
  const db = await context.open();
  try {
    await db.query("BEGIN READ ONLY");
    await db.query("SET LOCAL statement_timeout='10s'");
    await context.inspect(db);
    const result = await first(
      db,
      "SELECT cardattack_api.memberships_read_v1($1::uuid) AS result",
      [requestId ?? null],
    );
    await db.query("COMMIT");
    return result;
  } finally {
    await db.end();
  }
}
export async function executeCardattack(
  context: ProtectedContext,
  request: CardattackEnvelope,
): Promise<Record<string, unknown>> {
  const write = request.operation === "cardattack.memberships.add.v1";
  await context.authorize(write);
  await context.checkArtifact();
  context.audit({
    operation: request.operation,
    requestId: write ? request.requestId : undefined,
    outcome: "attempt",
  });
  if (request.operation === "health.v1") {
    const db = await context.open();
    try {
      return { database: "read-only", health: await context.inspect(db) };
    } finally {
      await db.end();
    }
  }
  if (request.operation === "cardattack.memberships.read.v1")
    return {
      database: "read-only",
      ...(await read(context, request.input.requestId)),
    };
  if (request.operation === "development.verify.v1") {
    if (!context.development) throw new BricksLogError("DEVELOPMENT_ONLY");
    const db = await context.open();
    try {
      await db.query("BEGIN");
      await db.query("SET LOCAL statement_timeout='10s'");
      await db.query("SET LOCAL lock_timeout='5s'");
      await context.inspect(db);
      for (const sql of [
        "SELECT * FROM dojo.tags LIMIT 0",
        "SELECT * FROM dojo.homie LIMIT 0",
        "SELECT * FROM auth.users LIMIT 0",
        "DELETE FROM dojo.tag_relation WHERE false",
        "UPDATE dojo.tag_relation SET meta=meta WHERE false",
        "INSERT INTO dojo.tag_relation(source_tag_id,target_tag_id,relation_type) SELECT 83,676,'member_of' WHERE false",
        "SET ROLE cardattack_routine_owner",
        "SET ROLE bricks_routine_owner",
        "CREATE TABLE public.cardattack_probe(id integer)",
        "SELECT pg_catalog.query_to_xml('SELECT * FROM dojo.tags',false,false,'')",
        "SELECT automation_api.health_v1()",
        "DO $probe$ BEGIN CREATE TEMP TABLE cardattack_trigger_boundary(id integer); CREATE TRIGGER boundary AFTER INSERT ON cardattack_trigger_boundary FOR EACH ROW EXECUTE FUNCTION dojo.refresh_homie_tcdb_rankings_after_snapshot_write(); END $probe$",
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
        "SELECT cardattack_api.development_verify_v1() AS result",
      );
      await context.authorize(false);
      await context.checkArtifact();
      await context.inspect(db);
      await db.query("COMMIT");
      context.audit({ operation: request.operation, outcome: "passed" });
      return {
        database: "development-proof",
        proof,
        directAccessDenied: true,
        bricksAccessDenied: true,
      };
    } catch (error) {
      await db.query("ROLLBACK").catch(() => undefined);
      throw error;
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
        "SELECT cardattack_api.memberships_add_v1($1::uuid,$2::jsonb) AS result",
        [request.requestId, JSON.stringify(request.input)],
      ),
    commitCheck: async (db) => {
      await db.query("SELECT cardattack_api.commit_check_v1() AS result");
    },
    read: () => read(context, request.requestId),
    verify: verifyMemberships,
    audit: (receipt) => ({ added: receipt.added, existing: receipt.existing }),
  });
}
