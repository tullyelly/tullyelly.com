import { ChroniclePreview } from "@/app/shaolin/_components/ChronicleListClient";
import FullBleedPage from "@/components/layout/FullBleedPage";
import PageIntro from "@/components/layout/PageIntro";
import Link from "next/link";
import type { Route } from "next";
import { cn } from "@/lib/utils";
import { makeListGenerateMetadata } from "@/lib/seo/factories";
import DataToolbar from "@/components/ui/DataToolbar";
import { Badge } from "@/app/ui/Badge";
import { searchResults } from "@/lib/search/site-search";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{ q?: string } | undefined>;
};

export const generateMetadata = makeListGenerateMetadata({
  path: "/search",
  getTitle: (q) => {
    const base = "Search | tullyelly";
    return q ? `${base}; q: "${q}"` : base;
  },
  getDescription: (q) => {
    return q
      ? `Results for "${q}" across tullyelly pages and Chronicles.`
      : "Search across tullyelly pages and Chronicles.";
  },
});

export default async function SearchPage({ searchParams }: PageProps) {
  const params = (await searchParams) ?? {};
  const rawQuery = params?.q ?? "";
  const query = rawQuery.trim();
  const { results, identities } = await searchResults(query);

  return (
    <FullBleedPage width="standard">
      <section className="space-y-6 [overflow-wrap:anywhere]">
        <PageIntro
          title="Search"
          description={
            query ? (
              <>
                Showing{" "}
                {identities.length ? (
                  <>
                    {identities.length}{" "}
                    {identities.length === 1 ? "identity" : "identities"}{" "}
                    and{" "}
                  </>
                ) : null}
                {results.length}{" "}
                {results.length === 1
                  ? "page or Chronicle"
                  : "pages or Chronicles"}{" "}
                for <strong>{query}</strong>
              </>
            ) : (
              "Search people, groups, pages and Chronicles."
            )
          }
        />
        <DataToolbar
          ariaLabel="Site search controls"
          search={
            <form
              action="/search"
              method="get"
              role="search"
              className="flex w-full items-center gap-2"
            >
              <input
                type="search"
                name="q"
                aria-label="Search tullyelly"
                placeholder="Search tullyelly"
                key={query}
                defaultValue={query}
                className="form-input min-w-0 flex-1 sm:max-w-72"
              />
              <button type="submit" className="btn shrink-0">
                Search
              </button>
            </form>
          }
          actions={
            query ? (
              <Link
                href="/search"
                className="btn whitespace-nowrap !text-white !no-underline"
              >
                Clear search
              </Link>
            ) : null
          }
        />
        {identities.length ? (
          <section aria-labelledby="subjects" className="space-y-2">
            <h2 id="subjects" className="text-lg font-semibold">
              People and groups
            </h2>
            <ul className="divide-y rounded-2xl border bg-white px-4">
              {identities.map(
                ({ slug, name, context, profile, archive, count }) => {
                  const label = name + " (" + context + ", #" + slug + ")";
                  const action =
                    "inline-flex min-h-11 items-center rounded-md font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2";
                  return (
                    <li
                      key={slug}
                      className="flex flex-wrap items-center justify-between gap-x-4 py-2"
                    >
                      <div className="min-w-0">
                        <strong>{name}</strong>
                        <div className="text-sm text-muted-foreground">
                          {context} · #{slug}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-5">
                        {profile ? (
                          <Link
                            prefetch={false}
                            href={profile as Route}
                            className={action}
                          >
                            Profile<span className="sr-only"> for {label}</span>
                          </Link>
                        ) : null}
                        {archive && count ? (
                          <Link
                            prefetch={false}
                            href={archive as Route}
                            className={action}
                          >
                            {count} tagged{" "}
                            {count === 1 ? "Chronicle" : "Chronicles"}
                            <span className="sr-only"> for {label}</span>
                          </Link>
                        ) : count === 0 ? (
                          <span className="text-sm text-muted-foreground">
                            No tagged Chronicles
                          </span>
                        ) : null}
                      </div>
                    </li>
                  );
                },
              )}
            </ul>
          </section>
        ) : null}
        {identities.length && results.length ? (
          <h2 className="text-lg font-semibold">Pages and Chronicles</h2>
        ) : null}
        {query ? (
          results.length ? (
            <ol className="space-y-3">
              {results.map((result) => {
                if (result.type === "chronicle") {
                  const matched = result.keywords.filter((t) =>
                    t.toLowerCase().includes(query.toLowerCase()),
                  );
                  return (
                    <li
                      key={result.href}
                      className="rounded-2xl border bg-white p-4"
                    >
                      <ChroniclePreview
                        row={{
                          url: result.href,
                          title: result.title,
                          summary: result.description,
                          date: result.date,
                          alterEgo:
                            result.persona as import("@/lib/alterEgo").AlterEgo,
                          infinityStone: result.infinityStone,
                        }}
                      >
                        <Badge>Chronicle</Badge>
                        {matched.length > 0 && (
                          <span className="ml-2 text-sm">
                            {matched.map((t) => "#" + t).join(" · ")}
                          </span>
                        )}
                      </ChroniclePreview>
                    </li>
                  );
                }
                const linkContent = (
                  <>
                    <span className="flex items-center gap-2">
                      <span className="text-base font-medium text-[color:var(--text-strong,#0e2240)]">
                        {result.title}
                      </span>
                      <Badge className="bg-[color:var(--surface-subtle,#f8fafc)] text-[color:var(--text-muted,#58708c)] ring-[color:var(--border-subtle,#d1d5db)]">
                        Page
                      </Badge>
                    </span>
                    <span className="mt-1 text-xs text-[color:var(--text-muted,#58708c)]">
                      {result.persona ? `${result.persona} | ` : ""}
                      {result.href}
                    </span>
                    {result.description ? (
                      <span className="mt-1 text-sm text-[color:var(--text-muted,#58708c)]">
                        {result.description}
                      </span>
                    ) : null}
                  </>
                );

                return (
                  <li key={`${result.type}:${result.href}`}>
                    {result.external ? (
                      <a
                        href={result.href}
                        className={cn(
                          "flex flex-col rounded-2xl border border-[color:var(--border-subtle,#d1d5db)] bg-white px-4 py-3 transition hover:border-[color:var(--brand-blue,#0077c0)] hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-blue,#0077c0)] focus-visible:ring-offset-2",
                        )}
                        rel="noreferrer noopener"
                        target={result.target ?? "_blank"}
                      >
                        {linkContent}
                      </a>
                    ) : (
                      <Link
                        href={result.href as Route}
                        className={cn(
                          "flex flex-col rounded-2xl border border-[color:var(--border-subtle,#d1d5db)] bg-white px-4 py-3 transition hover:border-[color:var(--brand-blue,#0077c0)] hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-blue,#0077c0)] focus-visible:ring-offset-2",
                        )}
                      >
                        {linkContent}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ol>
          ) : identities.length ? null : (
            <p className="text-sm text-[color:var(--text-muted,#58708c)]">
              No matches found for {query}. Try a shorter name, nickname or tag.
            </p>
          )
        ) : (
          <p className="text-sm text-[color:var(--text-muted,#58708c)]">
            No search query yet.
          </p>
        )}
      </section>
    </FullBleedPage>
  );
}
