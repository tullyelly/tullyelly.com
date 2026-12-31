import { isDeepStrictEqual } from "node:util";
import { groupInspection } from "./group-inspect";
import { pilotSql } from "./writer-groups";
import type { DatabaseSession } from "./engine";

export async function disabledProof(db: DatabaseSession) {
  await db.query("BEGIN READ ONLY");
  await db.query("SET LOCAL search_path=pg_catalog,pg_temp");
  if ((await db.query(groupInspection)).rows[0]?.trusted !== true)
    throw Error("POLICY");
  for (const { ready } of Object.values(pilotSql)) {
    await db.query("SAVEPOINT probe");
    try {
      await db.query(ready);
    } catch (error) {
      if (!(
        error instanceof Error &&
        "code" in error &&
        error.code === "42501" &&
        error.message === "OPERATION_DISABLED"
      ))
        throw error;
      await db.query("ROLLBACK TO SAVEPOINT probe");
      await db.query("RELEASE SAVEPOINT probe");
      continue;
    }
    throw Error("UNEXPECTED_ACCESS");
  }
  await db.query("ROLLBACK");
}

// James only. The writing guard takes FOR SHARE locks before rejecting a
// disabled call. READ ONLY would fail on the lock, proving nothing about ACLs.
export function directDenialProof(db: DatabaseSession) {
  return prove(db, false);
}
export function siblingProof(db: DatabaseSession) {
  return prove(db, true);
}
async function prove(db: DatabaseSession, sibling: boolean) {
  await db.query("BEGIN ISOLATION LEVEL READ COMMITTED");
  try {
    await db.query("SET LOCAL search_path=pg_catalog,pg_temp");
    await db.query("SET LOCAL lock_timeout='2s'");
    if ((await db.query(groupInspection)).rows[0]?.trusted !== true)
      throw Error("POLICY");
    const lcs = pilotSql["card.lcs.save.v1"];
    for (const save of sibling
      ? [lcs.ready, lcs.save]
      : Object.values(pilotSql).map((s) => s.save)) {
      await db.query("SAVEPOINT denial");
      try {
        // Empty payload is invalid even if authorization unexpectedly succeeds.
        await db.query(
          save,
          save === lcs.ready
            ? []
            : ["00000000-0000-4000-8000-000000000000", "{}", "0".repeat(64)],
        );
      } catch (error) {
        if (!(
          error instanceof Error &&
          "code" in error &&
          error.code === "42501" &&
          error.message === "OPERATION_DISABLED"
        ))
          throw error;
        await db.query("ROLLBACK TO SAVEPOINT denial");
        await db.query("RELEASE SAVEPOINT denial");
        continue;
      }
      throw Error("UNEXPECTED_ACCESS");
    }
    if (sibling) await postalReplay(db);
  } finally {
    await db.query("ROLLBACK");
  }
}

async function postalReplay(db: DatabaseSession) {
  const postal = pilotSql["experience.postal.save.v1"];
  const id = "29a6ca96-901a-4af5-abf1-e333d580fc00";
  const payload = JSON.stringify({
    on: "2026-12-31",
    subject: "cb22b18d-fe1f-48ca-b8db-d684dec8ab87",
    stop: 1,
    citySlug: "menasha",
    state: "WI",
    trades: [],
  });
  const fingerprint =
    "071275ad6b584ef6f0e2a19f3dded56522f91e5197b2fdb4393909432b333ec3";
  if (
    (await db.query(postal.ready)).rows[0]?.approval !==
    "35b801ee-58a9-4ff0-9097-2660dd25d342"
  )
    throw Error("APPROVAL");
  async function read() {
    const { rows } = await db.query(postal.read, [id, payload]);
    const receipt = rows[0]?.receipt as Record<string, unknown> | undefined;
    if (
      rows.length !== 1 ||
      rows[0]?.verified !== true ||
      receipt?.fingerprint !== fingerprint ||
      !receipt.id
    )
      throw Error("RECEIPT");
    return receipt;
  }
  const before = await read();
  const { rows } = await db.query(postal.save, [id, payload, fingerprint]);
  if (
    rows.length !== 1 ||
    !isDeepStrictEqual(before, rows[0].result) ||
    !isDeepStrictEqual(before, await read())
  )
    throw Error("REPLAY");
}
