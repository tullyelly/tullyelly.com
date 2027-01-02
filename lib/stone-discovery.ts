import "server-only";
import { stoneAddress } from "@/lib/stone-reader";

// Call on current server rows before ranking, grouping, filtering or counting.
// No registry inventory is connected until publication is approved.
export function discoverStone(
  row: { code: string; title: string; status: string; issued_at: Date | null },
  approved: boolean,
) {
  if (!approved || row.status !== "public" || !row.issued_at) return null;
  const href = stoneAddress(row.code);
  return href ? { href, title: row.title } : null;
}
