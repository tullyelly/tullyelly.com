import { getBaseUrl } from "@/app/lib/getBaseUrl";

const SNAPSHOT_ENDPOINT = "/api/tcdb/snapshot" as const;

export type CreateTcdbSnapshotInput = {
  homie_id: string | number;
  card_count: number;
  ranking: number;
  difference: number;
  ranking_at: string;
};

export type CreateTcdbSnapshotSuccess = {
  id: string;
  status: "ok";
  refreshPending?: boolean;
};

export type CreateTcdbSnapshotError =
  | { error: "INVALID_JSON" }
  | { error: "INVALID_INPUT"; fieldErrors: Record<string, string[]> }
  | { error: "UNAUTHENTICATED" }
  | { error: "FORBIDDEN" }
  | { error: "SNAPSHOT_ALREADY_EXISTS" }
  | { error: "SNAPSHOT_CREATE_FAILED" }
  | { error: string; [key: string]: unknown };

export async function createTcdbSnapshot(
  input: CreateTcdbSnapshotInput,
): Promise<CreateTcdbSnapshotSuccess> {
  const baseUrl = typeof window === "undefined" ? getBaseUrl() : "";
  const response = await fetch(`${baseUrl}${SNAPSHOT_ENDPOINT}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  const data: unknown = await response.json().catch(() => null);
  if (!data || typeof data !== "object")
    throw { error: "SNAPSHOT_UNCONFIRMED" };
  if (
    !response.ok &&
    "error" in data &&
    (response.status < 500 || data.error === "SNAPSHOT_CREATE_FAILED")
  )
    throw data;
  if (
    response.status !== 201 ||
    !("status" in data) ||
    data.status !== "ok" ||
    !("id" in data) ||
    typeof data.id !== "string" ||
    !data.id
  )
    throw { error: "SNAPSHOT_UNCONFIRMED" };
  return data as CreateTcdbSnapshotSuccess;
}
