import { z } from "zod";
import type { PoolClient } from "pg";

export const BRICKS_TARGET = {
  project: "rough-bush-94516855",
  branch: "br-withered-snow-aea0yck6",
  database: "tullyelly_db",
} as const;

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    return (
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  });
const text = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value));

/** No SQL, URL, actor or environment override can be supplied by the caller. */
export const bricksLogSchema = z
  .object({
    legoId: z.string().regex(/^\d{4,7}$/),
    buildDate: date,
    bags: text,
    status: z.enum(["finished", "in-progress"]),
    setName: text.optional(),
    pieceCount: z.number().int().min(0).max(1000000).optional(),
    tag: text.optional(),
    reviewScore: z.number().min(1).max(10).multipleOf(0.01).optional(),
    replace: z.object({ expectedBags: text }).strict().optional(),
  })
  .strict();

export type BricksLogInput = z.infer<typeof bricksLogSchema>;
export type BricksClient = Pick<PoolClient, "query" | "release">;
export type BricksPool = { connect(): Promise<BricksClient> };
type Header = {
  id: string;
  lego_id: string;
  set_name: string;
  tag: string | null;
  piece_count: number | null;
  review_score: string;
};
type Day = { id: string; build_date: string; bags: string };
export type BricksReceipt = Omit<Header, "id"> &
  Omit<Day, "id"> & {
    header_id: string;
    day_id: string;
    status: BricksLogInput["status"];
    outcome: "created" | "reused" | "updated";
    headerCreated: boolean;
    persisted: true;
  };

export class BricksLogError extends Error {
  constructor(
    public readonly code: string,
    public readonly currentBags?: string,
  ) {
    super(code);
  }
}

export async function checkBricksTarget(client: BricksClient) {
  const { rows } = await client.query<{
    database_name: string;
    branch_id: string;
    role_name: string;
  }>(
    "SELECT current_database() AS database_name, current_setting('neon.branch_id', true) AS branch_id, current_user AS role_name",
  );
  const row = rows[0];
  if (
    row?.database_name !== BRICKS_TARGET.database ||
    row?.branch_id !== BRICKS_TARGET.branch ||
    row?.role_name !== "tullyelly_admin"
  )
    throw new BricksLogError("WRONG_PRODUCTION_TARGET");
}

const headerSql =
  "SELECT id::text, lego_id, set_name, tag, piece_count, review_score::text FROM dojo.bricks_header WHERE subset = 'lego' AND lego_id = $1";
const daySql =
  "SELECT id::text, build_date::text, bags FROM dojo.bricks_day WHERE bricks_header_id = $1::int AND build_date = $2::date";

/** Read-only recovery, including before retrying a lost response. */
export async function readBricksLog(
  pool: BricksPool,
  input: Pick<BricksLogInput, "legoId" | "buildDate">,
) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    await checkBricksTarget(client);
    const header =
      (await client.query<Header>(headerSql, [input.legoId])).rows[0] ?? null;
    const day = header
      ? ((await client.query<Day>(daySql, [header.id, input.buildDate]))
          .rows[0] ?? null)
      : null;
    await client.query("COMMIT");
    return { header, day };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/** One connected client; all values are driver parameters. No completion writes. */
export async function saveBricksLog(
  pool: BricksPool,
  value: unknown,
  authorize: () => Promise<string>,
  audit: (event: Record<string, unknown>) => void,
): Promise<BricksReceipt> {
  const parsed = bricksLogSchema.safeParse(value);
  if (!parsed.success) throw new BricksLogError("INVALID_INPUT");
  const input = parsed.data;
  const actor = await authorize();
  const client = await pool.connect();
  let commitAttempted = false;
  let committed = false;
  let receipt: BricksReceipt;
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL statement_timeout = '10s'");
    await client.query("SET LOCAL lock_timeout = '5s'");
    await checkBricksTarget(client);
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`bricks:lego:${input.legoId}`],
    );
    let header = (
      await client.query<Header>(`${headerSql} FOR UPDATE`, [input.legoId])
    ).rows[0];
    let headerCreated = false;
    if (!header) {
      if (!input.setName || input.reviewScore === undefined)
        throw new BricksLogError("NEW_SET_REQUIRES_NAME_AND_SCORE");
      const result = await client.query<Header>(
        "INSERT INTO dojo.bricks_header (subset, lego_id, set_name, tag, piece_count, review_score) VALUES ('lego', $1, $2, $3, $4, $5) ON CONFLICT (subset, lego_id) DO NOTHING RETURNING id::text, lego_id, set_name, tag, piece_count, review_score::text",
        [
          input.legoId,
          input.setName,
          input.tag ?? null,
          input.pieceCount ?? null,
          input.reviewScore,
        ],
      );
      headerCreated = result.rows.length === 1;
      header =
        result.rows[0] ??
        (await client.query<Header>(`${headerSql} FOR UPDATE`, [input.legoId]))
          .rows[0];
      if (
        !headerCreated &&
        header &&
        Number(header.review_score) !== input.reviewScore
      )
        throw new BricksLogError("CONCURRENT_HEADER_CONFLICT");
    }
    if (!header) throw new BricksLogError("HEADER_NOT_FOUND");
    // An external insert race must never silently accept different identity facts.
    if (
      (input.setName !== undefined && input.setName !== header.set_name) ||
      (input.tag !== undefined && input.tag !== header.tag) ||
      (input.pieceCount !== undefined &&
        input.pieceCount !== header.piece_count)
    )
      throw new BricksLogError("CURATED_METADATA_CONFLICT");
    let day = (
      await client.query<Day>(`${daySql} FOR UPDATE`, [
        header.id,
        input.buildDate,
      ])
    ).rows[0];
    let outcome: BricksReceipt["outcome"] = "reused";
    if (!day) {
      const inserted = await client.query<Day>(
        "INSERT INTO dojo.bricks_day (bricks_header_id, build_date, bags) VALUES ($1::int, $2::date, $3) ON CONFLICT (bricks_header_id, build_date) DO NOTHING RETURNING id::text, build_date::text, bags",
        [header.id, input.buildDate, input.bags],
      );
      day =
        inserted.rows[0] ??
        (
          await client.query<Day>(`${daySql} FOR UPDATE`, [
            header.id,
            input.buildDate,
          ])
        ).rows[0];
      if (inserted.rows.length) outcome = "created";
    }
    if (!day) throw new BricksLogError("DAY_NOT_FOUND");
    if (day.bags !== input.bags) {
      if (input.replace?.expectedBags !== day.bags)
        throw new BricksLogError("CONFIRM_DAILY_TOTAL", day.bags);
      const updated = await client.query<Day>(
        "UPDATE dojo.bricks_day SET bags = $3 WHERE id = $1::int AND bags = $2 RETURNING id::text, build_date::text, bags",
        [day.id, input.replace.expectedBags, input.bags],
      );
      if (!updated.rows[0]) throw new BricksLogError("DAILY_VALUE_CHANGED");
      day = updated.rows[0];
      outcome = "updated";
    }
    const checkedHeader = (
      await client.query<Header>(headerSql, [input.legoId])
    ).rows[0];
    const checkedDay = (
      await client.query<Day>(daySql, [header.id, input.buildDate])
    ).rows[0];
    if (
      JSON.stringify(checkedHeader) !== JSON.stringify(header) ||
      JSON.stringify(checkedDay) !== JSON.stringify(day) ||
      day.bags !== input.bags
    )
      throw new BricksLogError("READBACK_MISMATCH");
    // Recheck owner enablement immediately before committing persistent changes.
    if ((await authorize()) !== actor)
      throw new BricksLogError("OWNER_CHANGED");
    receipt = {
      lego_id: header.lego_id,
      set_name: header.set_name,
      tag: header.tag,
      piece_count: header.piece_count,
      review_score: header.review_score,
      build_date: day.build_date,
      bags: day.bags,
      header_id: header.id,
      day_id: day.id,
      status: input.status,
      outcome,
      headerCreated,
      persisted: true,
    };
    commitAttempted = true;
    await client.query("COMMIT");
    committed = true;
  } catch (error) {
    if (!commitAttempted) await client.query("ROLLBACK").catch(() => undefined);
    audit({
      action: "bricks.log",
      actor,
      legoId: input.legoId,
      buildDate: input.buildDate,
      outcome: commitAttempted ? "commit-uncertain" : "rolled-back",
    });
    if (commitAttempted)
      throw new BricksLogError("COMMIT_UNCERTAIN_READ_BEFORE_RETRY");
    throw error;
  } finally {
    client.release(!committed);
  }
  let persisted: Awaited<ReturnType<typeof readBricksLog>>;
  try {
    persisted = await readBricksLog(pool, input);
  } catch {
    throw new BricksLogError("COMMITTED_READBACK_UNAVAILABLE");
  }
  if (
    persisted.header?.id !== receipt.header_id ||
    persisted.day?.id !== receipt.day_id ||
    persisted.day?.bags !== receipt.bags ||
    persisted.day?.build_date !== receipt.build_date ||
    persisted.header?.review_score !== receipt.review_score ||
    persisted.header?.set_name !== receipt.set_name ||
    persisted.header?.piece_count !== receipt.piece_count ||
    persisted.header?.tag !== receipt.tag ||
    persisted.header?.lego_id !== receipt.lego_id
  )
    throw new BricksLogError("COMMITTED_FACTS_CHANGED_READ_BEFORE_RETRY");
  audit({
    action: "bricks.log",
    actor,
    legoId: input.legoId,
    buildDate: input.buildDate,
    headerId: receipt.header_id,
    dayId: receipt.day_id,
    outcome: receipt.outcome,
  });
  return receipt;
}
