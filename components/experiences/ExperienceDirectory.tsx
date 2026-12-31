"use client";
import { useEffect, useId, useRef } from "react";
import type { DirectoryItem } from "@/lib/experiences/reader";
import TableSearch, { useTableSearch } from "@/components/ui/TableSearch";
import TablePager from "@/components/ui/TablePager";
import {
  useDirectoryField,
  clearDirectoryFields,
} from "@/components/directory/useDirectoryField";
import { useDirectoryPagination } from "@/components/directory/useDirectoryPagination";
import OverviewProfileLink from "@/components/directory/OverviewProfileLink";
import { fmtDate } from "@/lib/datetime";

export function ExperienceDirectory({
  rows,
  directory,
  label,
  metric,
  metricLabel,
  pending = false,
}: {
  rows: DirectoryItem[];
  directory: string;
  label: string;
  metric: "visit" | "action" | "measure";
  metricLabel: string;
  pending?: boolean;
}) {
  const id = useId();
  const [query, setQuery] = useDirectoryField<string>("q", "");
  const [sort, setSort] = useDirectoryField<string>("sort", "latest", [
    "latest",
    "name",
  ]);
  const [status, setStatus] = useDirectoryField<string>("status", "all", [
    "all",
    "stories",
    "unwritten",
  ]);
  const matches = useTableSearch(rows, query, (row) => [
    row.name,
    row.location,
  ]);
  const filtered = matches
    .filter(
      (r) =>
        status === "all" ||
        (status === "stories" ? r.counts.story > 0 : r.counts.story === 0),
    )
    .sort(
      (a, b) =>
        (sort === "latest"
          ? (b.latest ?? "").localeCompare(a.latest ?? "")
          : 0) ||
        a.name.localeCompare(b.name, "en") ||
        a.id.localeCompare(b.id, "en"),
    );
  const { pageRows, pagination } = useDirectoryPagination(filtered, directory);
  const list = useRef<HTMLUListElement>(null);
  const key = "experience-return:" + directory;
  useEffect(() => {
    if (pending || !list.current) return;
    try {
      const token = sessionStorage.getItem(key);
      if (!token) return;
      const link = Array.from(list.current.querySelectorAll("a")).find(
        (a) => a.getAttribute("href") === token,
      );
      if (link) {
        sessionStorage.removeItem(key);
        link.focus({ preventScroll: true });
        link.scrollIntoView?.({ block: "nearest" });
      }
    } catch {
      /* Browser storage can be disabled. */
    }
  }, [key, pending, pageRows]);
  return (
    <section aria-label={label} aria-busy={pending} className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <TableSearch
          query={query}
          onQueryChange={setQuery}
          label={`Search ${label}`}
          ariaControls={id}
        />
        <label>
          Show{" "}
          <select
            className="form-input"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="all">All</option>
            <option value="stories">With stories</option>
            <option value="unwritten">Without stories</option>
          </select>
        </label>
        <label>
          Sort{" "}
          <select
            className="form-input"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="latest">Latest activity</option>
            <option value="name">Name</option>
          </select>
        </label>
        <button
          type="button"
          className="btn"
          onClick={() =>
            clearDirectoryFields(["q", "sort", "status", "pageSize"])
          }
        >
          Clear filters
        </button>
      </div>
      <p role="status">
        {pending
          ? "Loading activity…"
          : filtered.length
            ? `${filtered.length} results`
            : "No matching activity"}
      </p>
      <ul ref={list} id={id} className="grid gap-3 sm:grid-cols-2">
        {pageRows.map((row) => (
          <li
            key={row.id}
            className="min-w-0 rounded-xl border p-4 break-words"
            onClickCapture={(e) => {
              const href = (e.target as Element)
                .closest("a")
                ?.getAttribute("href");
              if (href)
                try {
                  sessionStorage.setItem(key, href);
                } catch {
                  /* Optional focus memory. */
                }
            }}
          >
            <OverviewProfileLink directory={directory} href={row.href}>
              {row.name}
              {row.location && ` · ${row.location}`}
            </OverviewProfileLink>
            <p>
              {metricLabel} {row.counts[metric]} · Stories {row.counts.story}
            </p>
            {row.latest && (
              <time dateTime={row.latest}>{fmtDate(row.latest)}</time>
            )}
          </li>
        ))}
      </ul>
      <TablePager
        {...pagination}
        isPending={pending}
        ariaLabel={`${label} pages`}
      />
    </section>
  );
}
