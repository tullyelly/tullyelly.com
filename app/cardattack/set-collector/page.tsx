import type { Metadata } from "next";

import SetCollectorLandingPage from "@/components/set-collector/SetCollectorLandingPage";
import { listSetCollectorSummaryRows } from "@/lib/set-collector-content";
import { canonicalUrl } from "@/lib/share/canonicalUrl";
import { buildMetadata } from "@/lib/seo/builders";
const title = "Set Collector | cardattack vault";
const description =
  "Set completion tracker for the cardattack vault; tracked sets, progress percentages, snapshot history, and trade-linked movement.";

export const metadata: Metadata = buildMetadata({
  title,
  description,
  canonical: canonicalUrl("cardattack/set-collector"),
  preview: "Directory",
});
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CardattackSetCollectorPage() {
  const rows = await listSetCollectorSummaryRows();
  return <SetCollectorLandingPage rows={rows} />;
}
