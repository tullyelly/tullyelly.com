import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import type { PoolClient } from "pg";
import { z } from "zod";

import { getPool } from "@/db/pool";

import { getCurrentUser } from "@/lib/auth/session";
import { must } from "@/lib/authz";
import {
  AuthzForbiddenError,
  AuthzUnauthenticatedError,
} from "@/lib/authz/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const action = "tcdb.snapshot.create";
const snapshotSchema = z
  .object({
    homie_id: z
      .union([z.number(), z.string().regex(/^\d+$/).transform(Number)])
      .pipe(z.int().positive()),
    card_count: z.int32().nonnegative(),
    ranking: z.int32().positive(),
    difference: z.int32(),
    ranking_at: z
      .union([z.iso.date(), z.iso.datetime()])
      .transform((value) => value.slice(0, 10)),
  })
  .refine(
    ({ ranking, difference }) =>
      ranking === 1 ? difference >= 0 : difference < 0,
    {
      path: ["difference"],
      message:
        "Use zero or a positive difference for first place and a negative difference otherwise.",
    },
  );

type InsertRow = { id: string };

export async function POST(req: Request) {
  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const parsed = snapshotSchema.safeParse(payload);
  if (!parsed.success) {
    const { fieldErrors } = parsed.error.flatten();
    return NextResponse.json(
      { error: "INVALID_INPUT", fieldErrors },
      { status: 400 },
    );
  }

  const user = await getCurrentUser();
  if (!user?.id)
    return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  try {
    await must(user, action, { strict: true });
  } catch (error) {
    if (error instanceof AuthzUnauthenticatedError) {
      return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
    }
    if (error instanceof AuthzForbiddenError) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }
    throw error;
  }

  const input = parsed.data;
  let client: PoolClient | undefined;
  let insertedId: string;
  let committing = false;
  let discard = false;
  try {
    const pool = getPool() as unknown as { connect: () => Promise<PoolClient> };
    client = await pool.connect();
    await client.query("BEGIN");
    const insertResult = await client.query<InsertRow>(
      `
      INSERT INTO dojo.homie_tcdb_snapshot (homie_id, card_count, ranking, difference, ranking_at)
      SELECT id, $2::int, $3::int, $4::int, $5::date
      FROM dojo.homie
      WHERE id = $1::bigint AND lower(btrim(name)) <> 'backfill'
      RETURNING id::text AS id
      `,
      [
        input.homie_id,
        input.card_count,
        input.ranking,
        input.difference,
        input.ranking_at,
      ],
    );

    insertedId = insertResult.rows[0]?.id;
    if (!insertedId) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "HOMIE_NOT_FOUND" }, { status: 404 });
    }

    await client.query(
      `INSERT INTO dojo.audit_log (action, actor_user_id, feature_key, effect, meta)
       VALUES ($1, $2::uuid, $1, 'success', $3::jsonb)`,
      [
        action,
        user.id,
        JSON.stringify({
          ...input,
          target_table: "dojo.homie_tcdb_snapshot",
          target_id: insertedId,
        }),
      ],
    );
    committing = true;
    await client.query("COMMIT");
  } catch (error) {
    // A lost COMMIT acknowledgement cannot be resolved by issuing ROLLBACK.
    if (committing) {
      discard = true;
      return NextResponse.json(
        { error: "SNAPSHOT_UNCONFIRMED" },
        { status: 503 },
      );
    }
    if (client)
      await client.query("ROLLBACK").catch(() => {
        discard = true;
      });
    const pg = error as { code?: string; constraint?: string };
    if (
      pg.code === "23505" &&
      pg.constraint === "homie_tcdb_snapshot_unique_ranking_at"
    ) {
      return NextResponse.json(
        { error: "SNAPSHOT_ALREADY_EXISTS" },
        { status: 409 },
      );
    }
    console.error("[tcdb] snapshot transaction failed", error);
    return NextResponse.json(
      { error: "SNAPSHOT_CREATE_FAILED" },
      { status: 500 },
    );
  } finally {
    client?.release(discard);
  }
  let pending = false;
  for (const tag of ["tcdb-ranking-data", "homies"]) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch (error) {
      pending = true;
      console.error("[tcdb] snapshot refresh failed", error);
    }
  }
  return NextResponse.json(
    { id: insertedId, status: "ok", refreshPending: pending || undefined },
    { status: 201 },
  );
}
