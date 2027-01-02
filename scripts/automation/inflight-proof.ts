import { setTimeout as pause } from "node:timers/promises";
import { performance } from "node:perf_hooks";
import type { DatabaseSession } from "./engine";
import { groupInspection } from "./group-inspect";
import { pilotSql } from "./writer-groups";

// Transaction-scoped two-integer advisory locks signal that the owner holds
// a specific control row. Only the owner console can attest actual blocking.
const signal = `SELECT pid FROM pg_catalog.pg_locks
 WHERE locktype='advisory' AND granted AND mode='ExclusiveLock'
 AND database=(SELECT oid FROM pg_catalog.pg_database WHERE datname=current_database())
 AND classid=1662 AND objid=$1::oid AND objsubid=2`;

export async function inflightProof(
  db: DatabaseSession,
  announce: () => void,
  now = () => performance.now(),
) {
  await db.query("BEGIN ISOLATION LEVEL READ COMMITTED");
  try {
    await db.query("SET LOCAL search_path=pg_catalog,pg_temp");
    await db.query("SET LOCAL transaction_timeout='160s'");
    await db.query("SET LOCAL lock_timeout='4s'");
    await db.query("SET LOCAL application_name='WU-1662:inflight:138'");
    if ((await db.query(groupInspection)).rows[0]?.trusted !== true)
      throw Error("POLICY");
    const lcs = pilotSql["card.lcs.save.v1"].save;
    const postal = pilotSql["experience.postal.save.v1"].save;
    let owner: number | undefined;
    let phase = 13800;
    announce();
    for (const save of [lcs, postal, lcs, postal]) {
      phase++;
      const deadline = now() + (owner === undefined ? 120000 : 6000);
      for (;;) {
        if (now() >= deadline) throw Error("SIGNAL_TIMEOUT");
        const { rows } = await db.query(signal, [phase]);
        if (rows.length === 0) {
          await pause(200);
          continue;
        }
        const pid = rows[0]?.pid;
        if (
          rows.length !== 1 ||
          typeof pid !== "number" ||
          !Number.isSafeInteger(pid) ||
          pid <= 0 ||
          (owner !== undefined && owner !== pid)
        )
          throw Error("OWNER_CHANGED");
        owner = pid;
        break;
      }
      await db.query("SAVEPOINT inflight");
      try {
        await db.query(save, [
          "00000000-0000-4000-8000-000000000000",
          "{}",
          "0".repeat(64),
        ]);
      } catch (error) {
        if (!(
          error instanceof Error &&
          "code" in error &&
          error.code === "42501" &&
          error.message === "OPERATION_DISABLED"
        ))
          throw Error("UNEXPECTED_DENIAL");
        await db.query("ROLLBACK TO SAVEPOINT inflight");
        await db.query("RELEASE SAVEPOINT inflight");
        if (phase < 13804)
          await db.query(
            `SET LOCAL application_name='WU-1662:inflight:${phase}'`,
          );
        continue;
      }
      throw Error("UNEXPECTED_ACCESS");
    }
  } finally {
    await db.query("ROLLBACK");
  }
}
