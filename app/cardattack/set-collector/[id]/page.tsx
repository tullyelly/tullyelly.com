import type { Metadata } from "next";
import { notFound } from "next/navigation";

import SetCollectorDetailPage from "@/components/set-collector/SetCollectorDetailPage";
import { fmtDate } from "@/lib/datetime";
import { getSetCollectorPageData } from "@/lib/set-collector-content";
import { canonicalUrl } from "@/lib/share/canonicalUrl";
import { buildMetadata, genericPreview } from "@/lib/seo/builders";
import {
  formatSetCollectorPercentComplete,
  normalizeSetCollectorSlug,
} from "@/lib/set-collector-types";

type Params = { id: string };

export const dynamic = "force-dynamic";
export const revalidate = 0;

function getNormalizedSlug(id: string): string | null {
  try {
    return normalizeSetCollectorSlug(id);
  } catch {
    return null;
  }
}

function buildDescription(
  setCollector: NonNullable<
    Awaited<ReturnType<typeof getSetCollectorPageData>>
  >,
): string {
  const setSize = `Set size: ${setCollector.totalCards} cards.`;
  const latestProgress =
    setCollector.cardsOwned !== undefined &&
    setCollector.percentComplete !== undefined
      ? `${setCollector.cardsOwned} of ${setCollector.totalCards} cards; ${formatSetCollectorPercentComplete(setCollector.percentComplete)} complete.`
      : "No snapshots have been recorded yet.";
  const latestSnapshot = setCollector.latestSnapshotDate
    ? ` Latest snapshot: ${fmtDate(setCollector.latestSnapshotDate)}.`
    : "";

  return `${setSize} ${latestProgress}${latestSnapshot}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { id } = await params;
  const normalizedSlug = getNormalizedSlug(id);

  if (!normalizedSlug) return genericPreview();
  const set = await getSetCollectorPageData(normalizedSlug);
  if (!set) return genericPreview();
  return buildMetadata({
    title: set.setName + " | Set Collector",
    description: buildDescription(set),
    canonical: canonicalUrl(
      "cardattack/set-collector/" + encodeURIComponent(normalizedSlug),
    ),
    preview: "Set Collector",
  });
}
export default async function CardattackSetCollectorIdPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { id } = await params;
  const normalizedSlug = getNormalizedSlug(id);

  if (!normalizedSlug) {
    notFound();
  }

  const setCollector = await getSetCollectorPageData(normalizedSlug);

  if (!setCollector) {
    notFound();
  }

  return <SetCollectorDetailPage setCollector={setCollector} />;
}
