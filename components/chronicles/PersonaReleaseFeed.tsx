import Link from "next/link";

import { ChroniclePreview } from "@/app/shaolin/_components/ChronicleListClient";

import {
  getLandingReleaseEntries,
  releaseSectionPreview,
} from "@/lib/alter-ego-release-content";
import {
  getPersonaReleaseLogHref,
  PERSONA_RELEASE_FEEDS,
  type PersonaReleaseFeed as Persona,
} from "@/lib/persona-release-feeds";
import { getReleaseSectionHref } from "@/lib/release-section-anchor";

export default function PersonaReleaseFeed({ persona }: { persona: Persona }) {
  const entries = getLandingReleaseEntries(persona);
  const config = PERSONA_RELEASE_FEEDS[persona];

  return (
    <section
      className="space-y-4"
      aria-labelledby={`${persona}-latest-releases`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1
          id={`${persona}-latest-releases`}
          className="text-xl font-semibold leading-snug md:text-2xl"
        >
          latest releases
        </h1>
        <Link
          href={getPersonaReleaseLogHref(persona)}
          className="link-blue text-sm md:text-base"
        >
          all {config.label} →
        </Link>
      </div>
      {entries.length === 0 ? (
        <p className="text-[16px] text-muted-foreground">
          No releases have landed here yet.
        </p>
      ) : (
        <ol className="grid gap-3">
          {entries.map((entry) => (
            <li
              key={`${entry.postSlug}-${entry.sectionOrdinal}`}
              className="rounded-xl border border-border/70 p-4"
            >
              <ChroniclePreview
                row={{
                  title: entry.postTitle,
                  url: entry.postUrl,
                  date: entry.postDate,
                  infinityStone: entry.infinityStone,
                  alterEgo: persona,
                  summary:
                    releaseSectionPreview(entry.bodyMdx) ||
                    "Open the chronicle to view this release.",
                }}
              />{" "}
              <Link
                href={getReleaseSectionHref(
                  entry.postUrl,
                  entry.sectionOrdinal,
                )}
                className="mt-2 inline-block text-sm link-blue"
                aria-label={`Open section ${entry.sectionOrdinal} of ${entry.postTitle}`}
              >
                Open section {entry.sectionOrdinal} →
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
