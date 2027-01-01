import Link from "next/link";
import type { Route } from "next";
import FullBleedPage from "@/components/layout/FullBleedPage";
import PageIntro from "@/components/layout/PageIntro";
import { directories, explore, type Filters } from "@/lib/experiences/explore";
import { experienceCatalog } from "@/lib/search/site-search";
import type { PublicDetail } from "@/lib/experiences/reader";

export async function Explorer({
  params,
  details = [],
}: {
  params: Filters;
  details?: PublicDetail[];
}) {
  const { records, links, partial, visible } = await experienceCatalog();
  const filters: Filters = {};
  for (const key of [
    "q",
    "category",
    "from",
    "to",
    "location",
    "reviewer",
    "criterion",
    "rating",
    "verdict",
    "page",
  ] as const) {
    const value = params[key];
    if (typeof value === "string" && value.trim())
      filters[key] = value.trim().slice(0, 120);
  }
  const data = explore(records, links, details, filters);
  const history = details.flatMap((d) => d.history);
  function select(name: keyof Filters, title: string, options: string[]) {
    return (
      <label>
        {title}
        <select name={name} defaultValue={filters[name] ?? ""}>
          <option value="">All</option>
          {[...new Set(options)]
            .sort((a, b) => a.localeCompare(b, "en"))
            .map((v) => (
              <option key={v}>{v}</option>
            ))}
        </select>
      </label>
    );
  }
  const pageHref = (page: number) =>
    ("/search?" +
      new URLSearchParams({
        ...filters,
        view: "experiences",
        page: String(page),
      }) +
      "#matches") as Route;
  return (
    <FullBleedPage width="standard">
      <section className="space-y-5 pb-10 [overflow-wrap:anywhere]">
        <PageIntro
          title="Explore experiences"
          description="Browse collections and follow their stories. Dates include published references and the latest recorded activity. Music appearances show where a recording was featured."
        />
        <nav
          aria-label="Collection directories"
          className="flex flex-wrap gap-3"
        >
          {Object.entries(directories)
            .filter(([, path]) => visible.has(path))
            .map(([name, path]) => (
              <Link
                key={path}
                prefetch={false}
                className="link-blue"
                href={path as Route}
              >
                {name}
              </Link>
            ))}
        </nav>
        <form
          action="/search#matches"
          method="get"
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 [&_input]:w-full [&_select]:w-full [&_input]:min-h-12 [&_select]:min-h-12 [&_input]:rounded-lg [&_select]:rounded-lg [&_input]:border [&_select]:border [&_input]:px-3 [&_select]:px-3"
        >
          <input type="hidden" name="view" value="experiences" />
          <label>
            Subject
            <input name="q" defaultValue={filters.q} />
          </label>
          {select(
            "category",
            "Subject type",
            Object.keys(directories).filter((k) =>
              visible.has(directories[k as keyof typeof directories]),
            ),
          )}
          <label>
            Location
            <input name="location" defaultValue={filters.location} />
          </label>
          <label>
            From
            <input type="date" name="from" defaultValue={filters.from} />
          </label>
          <label>
            Through
            <input type="date" name="to" defaultValue={filters.to} />
          </label>
          {history.length > 0 && (
            <>
              {select(
                "reviewer",
                "Reviewer",
                history.map((h) => h.reviewer),
              )}
              {select(
                "criterion",
                "Criterion",
                history.flatMap((h) => h.answers.map((a) => a.criterion)),
              )}
              {select("verdict", "Verdict", [
                "positive",
                "negative",
                "neutral",
              ])}
              <label>
                Minimum rating out of 10
                <input
                  name="rating"
                  type="number"
                  min="1"
                  max="10"
                  step="any"
                  defaultValue={filters.rating}
                />
              </label>
            </>
          )}
          <div className="flex items-end gap-4">
            <button
              className="min-h-12 rounded-xl bg-[var(--bucks-green)] px-5 font-semibold text-white"
              type="submit"
            >
              Apply filters
            </button>
            <Link className="link-blue py-3" href="/search?view=experiences">
              Clear
            </Link>
          </div>
        </form>
        {partial && (
          <p role="status">
            Some collections could not be loaded. Counts cover available records
            only.
          </p>
        )}
        <h2
          id="matches"
          tabIndex={-1}
          className="scroll-mt-28 text-xl font-semibold"
        >
          {data.total} {data.total === 1 ? "match" : "matches"}
        </h2>
        {!data.total && (
          <p>Try a broader date range or open a collection above.</p>
        )}
        <ul className="space-y-3">
          {data.results.map(
            ({ record, category, stories, history, resultKey }) => (
              <li className="rounded-xl border p-4 space-y-2" key={resultKey}>
                <p className="text-sm">
                  {category}
                  {record.date && " · " + record.date.slice(0, 10)}
                </p>
                <h3>
                  <Link
                    className="link-blue font-semibold"
                    prefetch={false}
                    href={record.href as Route}
                  >
                    {record.title}
                  </Link>
                </h3>
                {record.description && (
                  <p>
                    {["Restaurant", "Game", "Antique shop"].includes(category)
                      ? record.description.replace(/reviews?$/, (m) =>
                          m === "review"
                            ? "published reference"
                            : "published references",
                        )
                      : record.description}
                  </p>
                )}
                {history.length > 0 && (
                  <details>
                    <summary>Matching reviews ({history.length})</summary>
                    {history.map((h) => (
                      <p key={h.id}>
                        {h.reviewer} · {h.guest ? "Guest" : "Personal"} · {h.on}{" "}
                        · {h.score ? h.score + "/10" : "Unrated"} {h.verdict}{" "}
                        {h.answers
                          .map((a) => a.criterion + " (" + a.value + ")")
                          .join(", ")}
                      </p>
                    ))}
                  </details>
                )}
                {stories.length > 0 && (
                  <details>
                    <summary>Story links ({stories.length})</summary>
                    <ul>
                      {stories.map((s) => (
                        <li key={s.href}>
                          <Link
                            className="link-blue"
                            prefetch={false}
                            href={s.href as Route}
                          >
                            {s.title} · {s.date}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            ),
          )}
        </ul>
        <nav aria-label="Experience pages" className="flex flex-wrap gap-4">
          {data.page > 1 && (
            <Link className="link-blue" href={pageHref(data.page - 1)}>
              Previous
            </Link>
          )}
          Page {data.page} of {data.pages}
          {data.page < data.pages && (
            <Link className="link-blue" href={pageHref(data.page + 1)}>
              Next
            </Link>
          )}
        </nav>
        <Link className="link-blue" href="/search">
          Search the dojo
        </Link>
      </section>
    </FullBleedPage>
  );
}
