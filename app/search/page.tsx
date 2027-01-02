import { Explorer } from "@/components/experiences/Explorer";
import { SiteSearchInput } from "@/components/ui/SearchField";
import SearchMeasurement from "@/components/navigation/SearchMeasurement";
import { refineSearch, dateBasis } from "@/lib/search/refine";
import { ChroniclePreview } from "@/app/shaolin/_components/ChronicleListClient";
import FullBleedPage from "@/components/layout/FullBleedPage";
import PageIntro from "@/components/layout/PageIntro";
import Link from "next/link";
import type { Route } from "next";
import { fmtDate } from "@/lib/datetime";
import { clampDirectoryPage } from "@/lib/directory-state";
import { normalize } from "@/lib/search/matching";
import { makeListGenerateMetadata } from "@/lib/seo/factories";
import DataToolbar from "@/components/ui/DataToolbar";
import { Badge } from "@/app/ui/Badge";
import { searchResults } from "@/lib/search/site-search";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<
    | {
        q?: string | string[];
        view?: string;
        related?: string;
        from?: string;
        to?: string;
        ego?: string;
        type?: string;
        order?: string;
        page?: string;
      }
    | undefined
  >;
};

const listMetadata = makeListGenerateMetadata({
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

function cleanQuery(q: unknown) {
  return typeof q === "string"
    ? q
        .trim()
        .slice(0, 120)
        .replace(/[\uD800-\uDBFF]$/, "")
    : "";
}

export async function generateMetadata({ searchParams }: PageProps) {
  const params = await searchParams;
  const metadata = await listMetadata({
    searchParams: Promise.resolve({ q: cleanQuery(params?.q) }),
  });
  return { ...metadata, robots: { index: false, follow: true } };
}

function highlight(value: string, query: string) {
  const words = new Set(normalize(query).split(" "));
  return Array.from(
    value.matchAll(/[\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+/gu),
    ({ 0: part, index }) =>
      normalize(part) && words.has(normalize(part)) ? (
        <mark
          className="rounded bg-[var(--cream)] font-semibold text-ink"
          key={index}
        >
          {part}
        </mark>
      ) : (
        part
      ),
  );
}

export default async function SearchPage({ searchParams }: PageProps) {
  const params = (await searchParams) ?? {};
  if (params.view === "experiences")
    return <Explorer params={{ ...params, q: cleanQuery(params.q) }} />;
  const query = cleanQuery(params.q);
  const started = performance.now();
  const {
    identities: allPeople,
    results: allHits,
    correction,
    partial,
    explore,
    relatedCount,
    remove,
    alternatives,
    sharedCount,
  } = params.related === "1" || params.related === "only"
    ? await searchResults(query, Infinity, true)
    : await searchResults(query);
  const elapsed = performance.now() - started;
  const { hits, fields, invalid, personas, dated } = refineSearch(allHits, {
    ...params,
    related: explore ? params.related : undefined,
  });
  const active = Object.keys(fields).length > 0;
  const people =
    active || invalid || (params.related === "only" && !!explore)
      ? []
      : allPeople;
  const type =
    params.type === "people" ||
    params.type === "record" ||
    params.type === "page" ||
    params.type === "chronicle"
      ? params.type
      : "all";
  const order =
    params.order === "newest" || params.order === "oldest"
      ? params.order
      : "best";
  const counts = {
    all: people.length + hits.length,
    people: people.length,
    record: hits.filter((h) => h.type === "record").length,
    page: hits.filter((h) => h.type === "page").length,
    chronicle: hits.filter((h) => h.type === "chronicle").length,
  };
  const total = counts[type];
  const size = 15;
  const page = clampDirectoryPage(
    typeof params.page === "string" && /^[1-9]\d{0,6}$/.test(params.page)
      ? Number(params.page)
      : 1,
    total,
    size,
  );
  const offset = (page - 1) * size;
  const direct = type === "all" || type === "people" ? people : [];
  const identities = direct.slice(offset, offset + size);
  const filtered = hits.filter((hit) => type === "all" || type === hit.type);
  if (order !== "best")
    filtered.sort(
      (a, b) =>
        Number(!!a.related) - Number(!!b.related) ||
        (a.date && b.date
          ? (order === "newest" ? -1 : 1) * a.date.localeCompare(b.date)
          : Number(Boolean(b.date)) - Number(Boolean(a.date))),
    );
  const start = Math.max(0, offset - direct.length);
  const results = filtered.slice(start, start + size - identities.length);
  function address(
    nextType: string,
    nextOrder: string,
    nextPage = 1,
    omit = "",
    connection = params.related,
  ) {
    const state = new URLSearchParams({ q: query });
    if (explore && (connection === "1" || connection === "only"))
      state.set("related", connection);
    for (const [key, value] of Object.entries(fields))
      if (key !== omit) state.set(key, value);
    if (nextType !== "all") state.set("type", nextType);
    if (nextOrder !== "best") state.set("order", nextOrder);
    if (nextPage > 1) state.set("page", String(nextPage));
    return ("/search?" + state) as Route;
  }
  const term = correction ?? query;
  return (
    <FullBleedPage width="standard">
      <section className="space-y-4 pb-10 [overflow-wrap:anywhere]">
        {normalize(query) && (
          <SearchMeasurement
            key={query}
            total={allPeople.length + allHits.length}
            partial={!!partial}
            elapsed={elapsed}
            offset={offset}
            completion={Object.keys(params).every((key) => key === "q")}
          />
        )}
        <PageIntro
          title="Search the dojo"
          compactProductionLink
          description={
            query ? (
              <span role="status">
                {total} {total === 1 ? "match" : "matches"} for{" "}
                <strong>{query}</strong>
                {correction ? (
                  <>
                    {" "}
                    · Showing matches for <strong>{correction}</strong>
                  </>
                ) : null}
              </span>
            ) : (
              "Find a person, a page or a few words you remember from a Chronicle."
            )
          }
        />
        <Link
          className="link-blue"
          prefetch={false}
          href={
            ("/search?" +
              new URLSearchParams({ view: "experiences", q: query })) as Route
          }
        >
          Explore experiences
        </Link>
        <DataToolbar
          ariaLabel="Site search controls"
          search={
            <form
              action="/search"
              method="get"
              role="search"
              className="flex w-full items-center gap-2"
            >
              <SiteSearchInput key={query} query={query} />
              <button
                type="submit"
                className="min-h-12 shrink-0 rounded-xl bg-[var(--bucks-green)] px-3 text-sm font-semibold text-white sm:px-5"
              >
                Search
              </button>
            </form>
          }
        />
        {remove?.length ? (
          <div className="flex flex-wrap items-center gap-3">
            <span>
              {sharedCount} shared Chronicles{active ? " before filters" : ""}
            </span>
            {remove.map((item) => (
              <Link
                prefetch={false}
                className="link-blue py-2"
                key={item.query}
                href={{ pathname: "/search", query: { q: item.query } }}
              >
                Remove {item.name}
              </Link>
            ))}
          </div>
        ) : null}
        {alternatives?.length ? (
          <nav aria-label="Choose a subject" className="flex flex-wrap gap-3">
            Choose a subject{" "}
            {alternatives.map((item) => (
              <Link
                key={item.query}
                href={{ pathname: "/search", query: { q: item.query } }}
                className="link-blue"
              >
                {item.name} ({item.query})
              </Link>
            ))}
          </nav>
        ) : null}
        {(explore || dated || personas.length > 1 || active || invalid) && (
          <div className="space-y-2">
            <details
              key={address(type, order) + String(invalid)}
              open={invalid || undefined}
              className="rounded-xl border border-[var(--border-subtle)] bg-white/60 px-3 text-sm"
            >
              <summary className="cursor-pointer py-3 font-semibold text-[var(--bucks-green)]">
                Advanced filters
              </summary>
              <div className="space-y-3 pb-3">
                {explore && (
                  <nav
                    aria-label="Search connections"
                    className="flex flex-wrap gap-3"
                  >
                    {params.related === "1" || params.related === "only" ? (
                      <>
                        <Link
                          className="link-blue py-2"
                          prefetch={false}
                          href={address("all", order, 1, "", "")}
                        >
                          Direct results only
                        </Link>
                        <Link
                          className="link-blue py-2"
                          prefetch={false}
                          href={address(
                            "all",
                            order,
                            1,
                            "",
                            params.related === "only" ? "1" : "only",
                          )}
                        >
                          {params.related === "only"
                            ? "Include direct results"
                            : "Related stories only"}{" "}
                          ({relatedCount})
                        </Link>
                      </>
                    ) : (
                      <Link
                        className="link-blue py-2"
                        prefetch={false}
                        href={address(type, order, 1, "", "1")}
                      >
                        Explore stories connected to {explore}
                      </Link>
                    )}
                  </nav>
                )}
                {(dated || personas.length > 1 || active || invalid) && (
                  <>
                    <form
                      aria-label="Refine results"
                      action="/search"
                      method="get"
                      className="flex flex-wrap items-end gap-3"
                      key={address(type, order)}
                    >
                      <input type="hidden" name="q" value={query} />
                      {type !== "all" && (
                        <input type="hidden" name="type" value={type} />
                      )}
                      {order !== "best" && (
                        <input type="hidden" name="order" value={order} />
                      )}
                      {explore &&
                        (params.related === "1" ||
                          params.related === "only") && (
                          <input
                            type="hidden"
                            name="related"
                            value={params.related}
                          />
                        )}
                      {personas.length > 1 && (
                        <label className="min-w-0">
                          Chronicle alter ego
                          <select
                            name="ego"
                            className="form-input block max-w-full"
                            defaultValue={fields.ego ?? ""}
                          >
                            <option value="">All alter egos</option>
                            {personas.map((ego) => (
                              <option key={ego}>{ego}</option>
                            ))}
                          </select>
                        </label>
                      )}
                      {dated && (
                        <>
                          <label>
                            From
                            <input
                              className="form-input block max-w-full"
                              aria-invalid={invalid || undefined}
                              name="from"
                              type="date"
                              defaultValue={fields.from}
                            />
                          </label>
                          <label>
                            Through
                            <input
                              className="form-input block max-w-full"
                              aria-invalid={invalid || undefined}
                              name="to"
                              type="date"
                              defaultValue={fields.to}
                            />
                          </label>
                        </>
                      )}
                      <button className="btn" type="submit">
                        Apply filters
                      </button>
                    </form>
                    {dated && (
                      <p className="text-sm">
                        Chronicles use publication dates. Record dates are
                        labeled below. Date filters exclude undated results.
                      </p>
                    )}
                    {invalid && (
                      <p role="alert">
                        Choose valid dates with the start on or before the end.
                      </p>
                    )}
                  </>
                )}
              </div>
            </details>
            {explore &&
              (params.related === "1" || params.related === "only") && (
                <Link
                  className="inline-flex min-h-11 items-center rounded-full bg-white/80 px-3 text-sm font-medium underline"
                  href={address(type, order, 1, "", "")}
                >
                  Remove{" "}
                  {params.related === "only"
                    ? "related stories only"
                    : "related stories"}
                </Link>
              )}
            <div className="flex flex-wrap gap-3">
              {Object.entries(fields).map(([key, value]) => (
                <Link
                  className="inline-flex min-h-11 items-center rounded-full bg-white/80 px-3 text-sm font-medium underline"
                  key={key}
                  href={address(type, order, 1, key)}
                >
                  Remove{" "}
                  {key === "ego"
                    ? "alter ego"
                    : key === "from"
                      ? "start date"
                      : "end date"}{" "}
                  {value}
                </Link>
              ))}
              {(active ||
                invalid ||
                params.related === "only" ||
                params.related === "1") && (
                <Link
                  className="inline-flex min-h-11 items-center rounded-full bg-white/80 px-3 text-sm font-medium underline"
                  href={{ pathname: "/search", query: { q: query } }}
                >
                  Reset filters
                </Link>
              )}
            </div>
          </div>
        )}
        {partial ? (
          <p role="status">
            Some sources are incomplete. Counts include available matches only.
          </p>
        ) : null}
        {query ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <nav
              aria-label="Result type"
              className="grid w-full grid-cols-2 gap-1 sm:flex sm:w-auto sm:flex-wrap"
            >
              {(["all", "people", "page", "chronicle", "record"] as const).map(
                (key, i) => (
                  <Link
                    key={key}
                    prefetch={false}
                    href={address(key, order)}
                    aria-current={type === key ? "page" : undefined}
                    className={
                      "inline-flex min-h-11 items-center justify-between gap-2 rounded-full px-3 text-sm font-medium !no-underline " +
                      (type === key
                        ? "bg-[var(--green)] !text-white"
                        : "bg-white/70 !text-ink")
                    }
                  >
                    {
                      [
                        "All",
                        "People & groups",
                        "Pages",
                        "Chronicles",
                        "Records",
                      ][i]
                    }{" "}
                    <span className="tabular-nums">{counts[key]}</span>
                  </Link>
                ),
              )}
            </nav>
            {filtered.filter((h) => h.date).length > 1 ? (
              <nav
                aria-label="Sort results"
                className="flex flex-wrap gap-3 text-sm"
              >
                {["best", "newest", "oldest"].map((key, i) => (
                  <Link
                    prefetch={false}
                    href={address(type, key)}
                    key={key}
                    className={
                      "inline-flex min-h-11 items-center " +
                      (order === key
                        ? "font-bold !text-ink !no-underline"
                        : "underline")
                    }
                    aria-current={order === key ? "page" : undefined}
                  >
                    {["Best match", "Newest", "Oldest"][i]}
                  </Link>
                ))}
              </nav>
            ) : null}
          </div>
        ) : null}
        {identities.length ? (
          <section aria-labelledby="subjects" className="space-y-0">
            <h2
              id="subjects"
              className="rounded-t-xl bg-[var(--green)] px-4 py-2 text-base font-semibold !text-white"
            >
              People and groups
            </h2>
            <ul className="divide-y rounded-b-xl border bg-white/70 px-4">
              {identities.map(
                ({ slug, name, context, profile, archive, count }) => {
                  const label = name + " (" + context + ", #" + slug + ")";
                  const action =
                    "inline-flex min-h-11 items-center rounded-md font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2";
                  return (
                    <li
                      key={slug}
                      data-result-type="people"
                      data-result-key={"identity-" + slug}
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

        {results.length ? (
          <section aria-labelledby="matches">
            <h2
              id="matches"
              className="rounded-t-xl bg-[var(--green)] px-4 py-2 text-base font-semibold !text-white"
            >
              {results.every((r) => r.type === "page")
                ? "Pages"
                : results.every((r) => r.type === "chronicle")
                  ? "Chronicles"
                  : results.every((r) => r.type === "record")
                    ? "Records"
                    : "Search results"}
            </h2>
            <ol
              className="!my-0 list-none space-y-2 !pl-0 sm:space-y-0"
              start={offset + identities.length + 1}
            >
              {results.map((result) => {
                const title = highlight(result.title, term);
                const tag = result.tags?.find((t) =>
                  normalize(t).includes(normalize(term)),
                );
                const evidence = (
                  <>
                    <span className="text-xs text-ink/70">
                      {result.reason}
                      {tag ? " · #" + tag : ""}
                    </span>
                    <p className="!my-1 text-sm leading-relaxed text-ink/85">
                      {highlight(result.description, term)}
                    </p>
                    {result.passages?.length ? (
                      <div className="flex flex-wrap gap-x-4">
                        {result.passages.map((href) => (
                          <Link
                            key={href}
                            href={href as Route}
                            prefetch={false}
                            className="inline-flex min-h-11 items-center text-sm font-medium"
                          >
                            Jump to section {href.split("-").at(-1)}
                            <span className="sr-only"> of {result.title}</span>
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </>
                );
                return (
                  <li
                    key={result.id}
                    data-result-type={result.type}
                    data-result-key={result.id}
                    className="grid gap-2 rounded-xl border-b border-black/10 px-4 py-3 odd:bg-white/80 even:bg-[var(--surface-card)] sm:grid-cols-[8rem_1fr] sm:rounded-none"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink/75 sm:flex-col sm:items-start">
                      <Badge>
                        {result.type === "record"
                          ? result.category
                          : result.type === "page"
                            ? "Page"
                            : "Chronicle"}
                      </Badge>
                      {result.type !== "chronicle" && result.date ? (
                        <time dateTime={result.date}>
                          {dateBasis(result.category)} {fmtDate(result.date)}
                        </time>
                      ) : null}
                      {result.type === "page" && result.persona ? (
                        <span>{result.persona}</span>
                      ) : null}
                    </div>
                    {result.type === "chronicle" ? (
                      <ChroniclePreview
                        titleContent={title}
                        row={{
                          url: result.href,
                          title: result.title,
                          date: result.date,
                          infinityStone: result.infinityStone,
                          alterEgo:
                            result.persona as import("@/lib/alterEgo").AlterEgo,
                        }}
                      >
                        {evidence}
                      </ChroniclePreview>
                    ) : (
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-x-3">
                          {result.external ? (
                            <a
                              href={result.href}
                              target={result.target ?? "_blank"}
                              rel="noreferrer noopener"
                              className="font-semibold"
                            >
                              {title}
                            </a>
                          ) : (
                            <Link
                              href={result.href as Route}
                              prefetch={false}
                              className="font-semibold"
                            >
                              {title}
                            </Link>
                          )}
                        </div>
                        {evidence}
                      </div>
                    )}{" "}
                  </li>
                );
              })}
            </ol>
          </section>
        ) : null}
        {total > size ? (
          <nav
            aria-label="Search pages"
            className="flex items-center justify-center gap-5"
          >
            {page > 1 ? (
              <Link prefetch={false} href={address(type, order, page - 1)}>
                Previous
              </Link>
            ) : null}
            Page {page} of {Math.ceil(total / size)}
            {page * size < total ? (
              <Link prefetch={false} href={address(type, order, page + 1)}>
                Next
              </Link>
            ) : null}
          </nav>
        ) : null}
        {!total && query ? (
          <p>
            No matches found.{" "}
            {counts.all ? (
              <Link href={address("all", "best")}>Show all types</Link>
            ) : (
              "Try a shorter name, a nickname or a trade number."
            )}
          </p>
        ) : null}
      </section>
    </FullBleedPage>
  );
}
