import { buildMetadata } from "@/lib/seo/builders";
import { canonicalUrl } from "@/lib/share/canonicalUrl";
import TagLink from "@/components/tags/TagLink";
import CratesDirectory from "@/components/theabbott/CratesDirectory";
import Link from "next/link";
import { allPosts } from "contentlayer/generated";

import DataPageShell from "@/components/layout/DataPageShell";
import DirectoryComparison from "@/components/layout/DirectoryComparison";
import OverviewProfileLink from "@/components/directory/OverviewProfileLink";
import { getTagAliasSnapshot } from "@/lib/tag-aliases-server";
import { Card } from "@ui";
import { listIdentities } from "@/lib/identity-server";
import {
  collectCrateAppearances,
  creditedAppearances,
} from "@/lib/music/crates";
import { getTagMetadataBatch } from "@/lib/tags-server";

export default async function Page() {
  const appearances = collectCrateAppearances(allPosts);
  const credits = creditedAppearances(appearances, await getTagAliasSnapshot());
  const artistSlugs = Array.from(
    new Set(
      appearances.flatMap((appearance) =>
        appearance.artistTag ? [appearance.artistTag] : [],
      ),
    ),
  );
  const [homies, clans, artistMetadata] = await Promise.all([
    listIdentities({ context: "theabbott", kind: "person" }),
    listIdentities({ context: "theabbott", kind: "group" }),
    getTagMetadataBatch([
      ...new Set([...artistSlugs, ...credits.map((c) => c.slug)]),
    ]),
  ]);
  const artistTags = artistSlugs.map(
    (slug) => [slug, artistMetadata.get(slug)?.displayName ?? slug] as const,
  );

  return (
    <DataPageShell width="wide">
      <DirectoryComparison
        title="The Crates"
        description="Explore music and revisit the Chronicles where it appeared."
        statsLabel="Published music"
        stats={[
          { label: "Appearances", value: appearances.length },
          { label: "Credited artists and groups", value: credits.length },
          {
            label: "Homies",
            value: (
              <Link className="link-blue" href="/theabbott/homies">
                Browse Homies ({homies.length})
              </Link>
            ),
          },
          {
            label: "Clans",
            value: (
              <Link className="link-blue" href="/theabbott/clans">
                Browse Clans ({clans.length})
              </Link>
            ),
          },
        ]}
        comparison="Credited appearances"
        scope="Each credited video or playlist counts, including repeats in one Chronicle."
        unit="appearances"
        visitKey="crate-credits"
        choices={credits.map((c) => ({
          id: c.slug,
          name: artistMetadata.get(c.slug)?.displayName ?? c.slug,
          value: c.count,
          details: (
            <>
              <p>
                {artistMetadata.get(c.slug)?.displayName ?? c.slug} · {c.count}{" "}
                appearances in {c.stories}{" "}
                {c.stories === 1 ? "Chronicle" : "Chronicles"}
              </p>
              Latest{" "}
              <OverviewProfileLink
                directory="/theabbott/crates"
                href={c.latest.chronicleUrl}
              >
                {c.latest.chronicleTitle}
              </OverviewProfileLink>
            </>
          ),
        }))}
      />
      <CratesDirectory
        appearances={appearances}
        artistNames={Object.fromEntries(artistTags)}
      />
      <Card as="section">
        <h2 className="font-semibold">Dedicated collections</h2>
        <div className="flex flex-wrap gap-4">
          <Link href="/theabbott/heels-have-eyes" className="link-blue">
            Heels Have Eyes
          </Link>
          <Link href="/theabbott/roadwork-rappin" className="link-blue">
            Roadwork Rappin
          </Link>
        </div>
      </Card>
      {artistTags.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-2xl font-semibold">Artists and tags</h2>
          <ul className="flex flex-wrap gap-2">
            {artistTags.map(([slug, label]) => (
              <li key={slug}>
                <TagLink
                  tag={slug}
                  className="inline-flex rounded-full border border-border bg-white px-3 py-1.5 text-sm link-blue"
                >
                  {label}
                </TagLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </DataPageShell>
  );
}

export const metadata = buildMetadata({
  title: "The Crates | tullyelly",
  description: "Discover albums, songs, artists and their source Chronicles.",
  canonical: canonicalUrl("theabbott/crates"),
});
