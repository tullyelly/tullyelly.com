import { chronicleRow } from "@/lib/chronicle-row";
import type { Metadata, Route } from "next";
import Link from "next/link";
import DataPageShell from "@/components/layout/DataPageShell";
import DirectoryComparison from "@/components/layout/DirectoryComparison";
import ApplyDirectoryFilter from "@/components/directory/ApplyDirectoryFilter";
import SectionHeader from "@/components/layout/SectionHeader";

import { ALTER_EGO_OPTIONS, type AlterEgo } from "@/lib/alterEgo";
import { getPublishedPosts } from "@/lib/blog";
import { fmtDate } from "@/lib/datetime";
import { buildMetadata } from "@/lib/seo/builders";
import { canonicalFor } from "@/lib/seo/url";
import { getTagAliasSnapshot } from "@/lib/tag-aliases-server";
import ChronicleListClient from "./_components/ChronicleListClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  return buildMetadata({
    preview: "Directory",
    title: "Shaolin Chronicles | tullyelly",
    description:
      "Search and explore the Shaolin Chronicles archive by alter ego and tag.",
    canonical: canonicalFor("/shaolin"),
    type: "website",
    twitterCard: "summary_large_image",
  });
}

function isAlterEgo(value: string | undefined): value is AlterEgo {
  return ALTER_EGO_OPTIONS.some((alterEgo) => alterEgo === value);
}

export default async function Page({
  searchParams,
}: {
  searchParams?: Promise<{ alterEgo?: string }>;
}) {
  const params = searchParams ? await searchParams : undefined;
  const requestedAlterEgo = params?.alterEgo?.trim().toLowerCase();
  const initialAlterEgo = isAlterEgo(requestedAlterEgo)
    ? requestedAlterEgo
    : "";
  const posts = getPublishedPosts();
  const aliases = await getTagAliasSnapshot();
  const rows = posts.map((post) => chronicleRow(post, aliases));
  const tags = Array.from(new Set(rows.flatMap((row) => row.tags))).sort(
    (a, b) => a.localeCompare(b),
  );
  const infinityStoneCount = rows.filter((row) => row.infinityStone).length;
  const latestChronicle = rows[0];

  return (
    <DataPageShell>
      <DirectoryComparison
        title="Shaolin Chronicles"
        description="The running record of what I’m building, collecting, watching and getting myself into."
        actions={
          <a href="/shaolin/feed.xml" className="link-blue">
            Subscribe via RSS
          </a>
        }
        statsLabel="Chronicle metrics"
        stats={[
          {
            label: "Latest",
            value: latestChronicle && (
              <Link href={latestChronicle.url as Route} className="link-blue">
                <time dateTime={latestChronicle.date}>
                  {fmtDate(latestChronicle.date)}
                </time>
              </Link>
            ),
          },
          { label: "Chronicles", value: rows.length },
          {
            label: "Tags",
            value: (
              <>
                {tags.length}{" "}
                <Link href="/shaolin/tags" className="link-blue text-sm">
                  (view all)
                </Link>
              </>
            ),
          },
          { label: "Infinity Stones", value: infinityStoneCount },
        ]}
        visitKey="archive-personas"
        comparison="Chronicles by alter ego"
        scope="Each Chronicle counts once for each represented alter ego. Totals overlap."
        unit="Chronicles"
        choices={ALTER_EGO_OPTIONS.map((name) => {
          const matches = rows.filter(
            (row) => row.alterEgo === name || row.personas?.includes(name),
          );
          return {
            id: name,
            name,
            value: matches.length,
            details: (
              <>
                <p>
                  {name} · {matches.length} Chronicles · Latest{" "}
                  {matches[0]?.title}
                </p>
                <ApplyDirectoryFilter
                  field="alterEgo"
                  value={name}
                  label={"Show " + name + " with current search and sort"}
                />
              </>
            ),
          };
        })}
      />
      <section className="space-y-4" aria-labelledby="chronicles-heading">
        <SectionHeader id="chronicles-heading" title="Chronicles" />

        <ChronicleListClient
          rows={rows}
          alterEgos={ALTER_EGO_OPTIONS}
          initialAlterEgo={initialAlterEgo}
        />
      </section>
    </DataPageShell>
  );
}
