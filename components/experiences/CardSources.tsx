import Link from "next/link";
import { fmtDate } from "@/lib/datetime";
import { z } from "zod";

const paths = {
  homie: "homies",
  clan: "clans",
  category: "categories",
  set: "set-collector",
  lcs: "lcs",
  trade: "tcdb-trades",
} as const;
const key = z.string().regex(/^[a-z0-9_-]+$/i);
const node = z.object({
  id: key,
  slug: key,
  name: z.string().min(1),
  on: z.iso.date(),
  public: z.boolean(),
});
const measurement = node.extend({
  kind: z.enum(["homie", "clan", "category", "set"]),
  balance: z.int().nonnegative(),
});
const edge = z.object({
  batch: z.uuid(),
  quantity: z.int().positive().nullable(),
  confirmed: z.boolean(),
  measurement,
  source: node.extend({ kind: z.enum(["lcs", "trade"]) }),
});
type Target = { kind: keyof typeof paths; slug: string };
type Measurement = z.infer<typeof measurement>;
type Source = z.infer<typeof edge>["source"];
type Row = {
  measurement: Measurement;
  sources: Map<string, { source: Source; quantity: number | null }>;
};

// Project the authorized batch before rendering. Never add balances across acquisitions.
export function cardHistory(input: unknown, target: Target) {
  const rows = new Map<string, Row>();
  for (const { batch, quantity, confirmed, measurement: m, source: s } of z
    .array(edge)
    .parse(input)) {
    if (!confirmed || !m.public || !s.public || s.on > m.on) continue;
    if (![m, s].some((n) => target.kind === n.kind && target.slug === n.slug))
      continue;
    const id = m.kind + ":" + m.id;
    const row = rows.get(id) ?? {
      measurement: m,
      sources: new Map<string, { source: Source; quantity: number | null }>(),
    };
    const prior = row.sources.get(batch);
    if (
      JSON.stringify(row.measurement) !== JSON.stringify(m) ||
      (prior &&
        JSON.stringify(prior) !== JSON.stringify({ source: s, quantity }))
    )
      throw Error("Inconsistent source history");
    row.sources.set(batch, { source: s, quantity });
    rows.set(id, row);
  }
  return [...rows.values()].sort((a, b) =>
    b.measurement.on.localeCompare(a.measurement.on),
  );
}
function RecordLink({ record }: { record: Measurement | Source }) {
  return (
    <Link
      className="link-blue"
      href={`/cardattack/${paths[record.kind]}/${record.slug}`}
    >
      {record.name} · {fmtDate(record.on)}
    </Link>
  );
}
export function CardSources({ rows }: { rows: Row[] }) {
  if (!rows.length) return null;
  return (
    <section aria-label="Collection progress">
      <ul>
        {rows.map(({ measurement: m, sources }) => (
          <li key={m.kind + ":" + m.id}>
            <RecordLink record={m} /> · {m.balance} owned
            <ul>
              {[...sources].map(([batch, { source, quantity }]) => (
                <li key={batch}>
                  <RecordLink record={source} />
                  {quantity === null ? "" : " · " + quantity + " added"}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
