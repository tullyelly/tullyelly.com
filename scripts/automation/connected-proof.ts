import type { DatabaseSession } from "./engine";
import { groupInspection } from "./group-inspect";
import { createInterface } from "node:readline/promises";

async function ownerWindow() {
  if (!process.stdin.isTTY) throw Error("TTY_REQUIRED");
  const input = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    const reply = await input.question(
      "Connected. Run connected-denial.sql in development within two minutes. After ROLLBACK press Enter. On failure press Ctrl+C.\n",
      { signal: AbortSignal.timeout(120000) },
    );
    if (reply !== "") throw Error("UNEXPECTED_INPUT");
  } finally {
    input.close();
  }
}

export async function connectedProof(db: DatabaseSession, wait = ownerWindow) {
  await db.query("BEGIN ISOLATION LEVEL READ COMMITTED READ ONLY");
  try {
    await db.query("SET LOCAL search_path=pg_catalog,pg_temp");
    await db.query("SET LOCAL idle_in_transaction_session_timeout='150s'");
    await db.query("SET LOCAL application_name='WU-1662:connected:138'");
    if ((await db.query(groupInspection)).rows[0]?.trusted !== true)
      throw Error("POLICY");
    const identity = "SELECT pg_backend_pid() AS pid";
    const pid = (await db.query(identity)).rows[0]?.pid;
    if (typeof pid !== "number" || !Number.isSafeInteger(pid) || pid <= 0)
      throw Error("IDENTITY");
    await wait();
    if ((await db.query(identity)).rows[0]?.pid !== pid)
      throw Error("SESSION_CHANGED");
  } finally {
    await db.query("ROLLBACK");
  }
}
