import "server-only";
import type { StoneCard } from "@/components/stones/InfinityStone";
import { sql } from "@/lib/db";
import { getOptimusImageMetadata } from "@/lib/images/optimus-image-metadata";
import { productionShareUrl } from "@/lib/share/production";
import {
  resolveStoneDestination,
  type DestinationSources,
  type StoneResult,
} from "@/lib/stone-destination";

type GiftRow = {
  status: string;
  serial: string;
  title: string;
  recipient_label: string | null;
  image_path: string | null;
  image_alt: string | null;
  dedication: string;
  occasion: string;
  date_label: string;
  collection: string;
  finish: string;
  target_kind: string;
  target_ref: Record<string, unknown>;
};
type Reading =
  | { state: "missing" | "retired" | "outage" }
  | { state: "ready"; card: StoneCard; destination: StoneResult };

export function stoneAddress(code: string) {
  return /^[a-f0-9]{32}$/.test(code) ? productionShareUrl("/s/" + code) : null;
}

// A later reviewed integration must supply current public sources after
// database, publication and privacy signoff. There is no environment override.
export async function readStone(
  code: string,
  sources: DestinationSources | null = null,
): Promise<Reading> {
  if (!sources || !stoneAddress(code)) return { state: "missing" };
  try {
    const [row] = await sql<GiftRow>`
 SELECT status, serial, title, recipient_label, image_path, image_alt, dedication,
 occasion, to_char(gift_date,'YYYY-MM-DD') AS date_label, collection, finish, target_kind, target_ref
 FROM dojo.infinity_stone WHERE code=${code} AND issued_at IS NOT NULL
 AND status IN ('public','unlisted','retired') LIMIT 1`;
    if (row?.status === "retired") return { state: "retired" };
    if (!row || !["public", "unlisted"].includes(row.status))
      return { state: "missing" };
    const destination = await resolveStoneDestination(
      { ...row.target_ref, kind: row.target_kind },
      sources,
    );
    const src = row.image_path;
    const size =
      src && !/[?#\\]/.test(src) ? getOptimusImageMetadata(src) : undefined;
    const card: StoneCard = {
      title: row.title,
      recipient: row.recipient_label ?? "",
      certificate: { serial: row.serial },
      collection: row.collection,
      finish: row.finish,
      note: row.dedication,
      year: row.date_label.slice(0, 4),
      dateLabel: row.date_label,
      occasion: row.occasion,
      artwork:
        src && size && row.image_alt
          ? { src, alt: row.image_alt, ...size }
          : undefined,
    };
    return { state: "ready", card, destination };
  } catch {
    // Driver exceptions can contain request parameters.
    return { state: "outage" };
  }
}
