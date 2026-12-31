// Only reviewed public shop/trade events can produce links in a Chronicle.
export const sourceSQL = `
SELECT x.family,x.slug,s.kind,s.canonical AS key,e.id AS event,b.assigned AS quantity
FROM (
 SELECT 'homie' AS family,h.tag_slug AS slug,a.batch FROM dojo.xp_homie_allocation a JOIN dojo.homie_tcdb_snapshot m ON m.id=a.snapshot JOIN dojo.homie h ON h.id=m.homie_id WHERE m.ranking_at=$1::date
 UNION ALL SELECT 'clan',m.clan_slug,a.batch FROM dojo.xp_clan_allocation a JOIN dojo.v_clan_tcdb_snapshot m ON m.snapshot_id=a.snapshot WHERE m.ranking_at=$1::date
 UNION ALL SELECT 'category',m.slug,a.batch FROM dojo.xp_category_allocation a JOIN dojo.v_card_category_snapshot m ON m.snapshot_id=a.snapshot WHERE m.measured_on=$1::date
 UNION ALL SELECT 'set',m.set_slug,a.batch FROM dojo.xp_set_allocation a JOIN dojo.v_set_collector_header_snapshot m ON m.set_collector_snapshot_id=a.snapshot WHERE m.snapshot_date=$1::date
) x JOIN dojo.xp_batch b ON b.id=x.batch JOIN dojo.xp_lot l ON l.id=b.lot
JOIN dojo.xp_event e ON e.id=coalesce(l.visit,l.receipt)
JOIN dojo.xp_subject s ON s.id=e.subject
WHERE e.public AND s.public AND s.retired_at IS NULL AND e.withdrawn_at IS NULL`;

export function sourceLine(row) {
  if (!row.sources?.length) return "";
  const links = new Set();
  for (const s of row.sources) {
    if (
      !["lcs", "trade"].includes(s.kind) ||
      typeof s.key !== "string" ||
      !/^[a-zA-Z0-9_-]+$/.test(s.key) ||
      s.family !== row.family ||
      s.slug !== row.slug ||
      !/^[-a-z0-9]+$/.test(row.slug) ||
      (s.quantity != null &&
        (!Number.isSafeInteger(s.quantity) || s.quantity <= 0))
    )
      throw Error("Invalid public acquisition reference");
    const shop = s.kind === "lcs";
    links.add(
      `[${shop ? "Shop" : "Trade"} ${s.key}](/cardattack/${shop ? "lcs" : "tcdb-trades"}/${s.key})${s.quantity == null ? "" : " (" + s.quantity + ")"}`,
    );
  }
  return `Sources for ${row.family} ${row.slug} include ${[...links].sort().join(", ")}.`;
}
