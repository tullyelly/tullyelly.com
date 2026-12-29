"use client";

import TagLink from "@/components/tags/TagLink";

import type { Route } from "next";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  clearDirectoryFields,
  useDirectoryField,
  useDirectorySearch,
} from "@/components/directory/useDirectoryField";
import {
  clampDirectoryPage,
  safeDirectoryReturn,
  withDirectoryReturn,
} from "@/lib/directory-state";

import { Badge } from "@/app/ui/Badge";
import { getBadgeClass } from "@/app/ui/badge-maps";

import DataToolbar, { DataResultCount } from "@/components/ui/DataToolbar";
import {
  Table,
  TableCell,
  TableEmptyRow,
  TableHeaderCell,
  TBody,
  THead,
} from "@/components/ui/Table";
import TablePager from "@/components/ui/TablePager";
import TableSearch, { useTableSearch } from "@/components/ui/TableSearch";
import { getReleaseSectionHref } from "@/lib/release-section-anchor";
import type { AlterEgo } from "@/lib/alterEgo";
import { fmtDate } from "@/lib/datetime";
import { getHashtagDisplayName } from "@/lib/tags";

export type ChronicleListRow = {
  slug: string;
  url: string;
  title: string;
  summary: string;
  date: string;
  alterEgo: AlterEgo;
  personas?: AlterEgo[];
  tags: string[];
  searchTerms?: string[];
  infinityStone: boolean;
};

type SortOrder = "newest" | "oldest";

const PAGE_SIZES = [10, 25, 50];
const VISIBLE_TAGS = 3;
const getChronicleSearchValues = (row: ChronicleListRow) => [
  row.title,
  row.summary,
  row.date,
  fmtDate(row.date),
  row.slug,
  row.alterEgo,
  ...row.tags,
  ...(row.searchTerms ?? []),
];

function TagLinks({
  tags,
  tagDisplayNames,
  directoryReturn,
}: {
  tags: string[];
  tagDisplayNames: Record<string, string>;
  directoryReturn?: string;
}) {
  const [open, setOpen] = useState(false);
  const visibleTags = tags.slice(0, VISIBLE_TAGS);
  const hiddenTagCount = tags.length - visibleTags.length;

  const badge = (tag: string) => (
    <TagLink
      key={tag}
      tag={tag}
      directoryReturn={directoryReturn}
      className="inline-flex max-w-full whitespace-normal [overflow-wrap:anywhere]"
      prefetch={false}
    >
      <Badge className={getBadgeClass("planned")}>
        #{tagDisplayNames[tag] ?? getHashtagDisplayName(tag).slice(1)}
      </Badge>
    </TagLink>
  );
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {visibleTags.map(badge)}
      {hiddenTagCount > 0 && (
        <button
          type="button"
          className="btn min-h-8 text-xs"
          aria-expanded={open}
          aria-label={
            open ? "Show fewer tags" : "Show " + hiddenTagCount + " more tags"
          }
          onClick={() => setOpen(!open)}
        >
          {open ? "Show fewer" : "+" + hiddenTagCount}
        </button>
      )}
      {open && tags.slice(VISIBLE_TAGS).map(badge)}
    </div>
  );
}
export function ChroniclePreview({
  row,
  href = row.url,
  children,
}: {
  row: Pick<ChronicleListRow, "title" | "url"> & Partial<ChronicleListRow>;
  href?: string;
  children?: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
      <Link href={href as Route} className="link-blue font-semibold">
        {row.title}
      </Link>
      {row.infinityStone && (
        <span aria-label="Infinity Stone" title="Infinity Stone">
          {" "}
          💎
        </span>
      )}
      {row.date && (
        <div className="text-sm">
          <time dateTime={row.date}>{fmtDate(row.date)}</time>
          {row.alterEgo && <> · {row.alterEgo}</>}
        </div>
      )}
      {row.summary && (
        <p className="text-sm leading-snug text-muted-foreground">
          {row.summary}
        </p>
      )}
      {children}
    </div>
  );
}
export function ChronicleRows({
  rows,
  id,
  empty,
  tagDisplayNames = {},
  directoryReturn,
  titleReturn,
  connection,
}: {
  rows: ChronicleListRow[];
  id: string;
  empty: string;
  tagDisplayNames?: Record<string, string>;
  directoryReturn?: string;
  titleReturn?: string;
  connection?: (row: ChronicleListRow) => ReactNode;
}) {
  return (
    <Table
      showOnMobile
      id={id}
      variant="bucks"
      aria-label="Chronicles table"
      className="max-md:block max-md:w-full"
    >
      <THead variant="bucks" className="max-md:sr-only">
        <TableHeaderCell intent="date">Date</TableHeaderCell>
        <TableHeaderCell intent="grow">Chronicle</TableHeaderCell>
        <TableHeaderCell intent="status">Alter Ego</TableHeaderCell>
        <TableHeaderCell intent="descriptive">Tags</TableHeaderCell>
      </THead>
      <TBody className="max-md:block">
        {rows.length ? (
          rows.map((row) => (
            <tr
              key={row.slug}
              id={id + "-" + row.slug}
              className="max-md:grid max-md:grid-cols-2 max-md:border-b max-md:p-2"
            >
              <TableCell className="align-top md:w-px md:whitespace-nowrap">
                <time dateTime={row.date}>{fmtDate(row.date)}</time>
              </TableCell>
              <TableCell className="align-top max-md:col-span-2 max-md:row-start-1 md:w-full">
                <ChroniclePreview
                  row={{ ...row, date: undefined }}
                  href={
                    titleReturn
                      ? withDirectoryReturn(row.url, titleReturn)
                      : row.url
                  }
                >
                  {connection?.(row)}
                </ChroniclePreview>
              </TableCell>
              <TableCell className="align-top md:w-px">
                {row.alterEgo}
              </TableCell>
              <TableCell className="align-top max-md:col-span-2 md:min-w-64">
                {row.tags.length ? (
                  <TagLinks
                    tags={row.tags}
                    tagDisplayNames={tagDisplayNames}
                    directoryReturn={directoryReturn}
                  />
                ) : (
                  "No tags"
                )}
              </TableCell>
            </tr>
          ))
        ) : (
          <TableEmptyRow colSpan={4}>{empty}</TableEmptyRow>
        )}
      </TBody>
    </Table>
  );
}
export default function ChronicleListClient({
  rows,
  alterEgos,
  initialAlterEgo = "",
  tagDisplayNames = {},
  archiveLabel = "Chronicles archive",
  controlsLabel = "Chronicle controls",
  directoryHref = "/shaolin",
}: {
  rows: ChronicleListRow[];
  alterEgos: readonly AlterEgo[];
  initialAlterEgo?: AlterEgo | "";
  tagDisplayNames?: Record<string, string>;
  archiveLabel?: string;
  controlsLabel?: string;
  directoryHref?: string;
}) {
  const [query, setQuery] = useDirectoryField<string>("q", "");
  const [alterEgo, setAlterEgo] = useDirectoryField<AlterEgo | "">(
    "alterEgo",
    "",
    ["", ...alterEgos],
    initialAlterEgo,
  );
  const [sort, setSort] = useDirectoryField<SortOrder>("sort", "newest", [
    "newest",
    "oldest",
  ]);
  const [page, setPage] = useDirectoryField<number>("page", 1);
  const [pageSize, setPageSize] = useDirectoryField<number>(
    "pageSize",
    PAGE_SIZES[0],
    PAGE_SIZES,
  );
  const search = useDirectorySearch();
  const returnTo = safeDirectoryReturn(
    `${directoryHref}${search}`,
    directoryHref,
  );
  function jump(row: ChronicleListRow) {
    if (!alterEgo) return null;
    const index = row.personas?.indexOf(alterEgo) ?? -1;
    if (index < 0) return null;
    const href = getReleaseSectionHref(row.url, index + 1);
    return (
      <Link
        prefetch={false}
        className="link-blue block py-1 text-sm"
        href={withDirectoryReturn(href, returnTo) as Route}
      >
        Jump to {alterEgo} · section {index + 1}
      </Link>
    );
  }
  const searchedRows = useTableSearch(rows, query, getChronicleSearchValues);
  const filteredRows = useMemo(
    () =>
      searchedRows.filter(
        (row) =>
          !alterEgo ||
          row.alterEgo === alterEgo ||
          row.personas?.includes(alterEgo),
      ),
    [alterEgo, searchedRows],
  );
  const sortedRows = useMemo(
    () =>
      [...filteredRows].sort((a, b) => {
        const difference = b.date.localeCompare(a.date);
        return sort === "newest" ? difference : -difference;
      }),
    [filteredRows, sort],
  );
  const current = clampDirectoryPage(page, sortedRows.length, pageSize);
  const visibleRows = sortedRows.slice(
    (current - 1) * pageSize,
    current * pageSize,
  );
  const hasActiveFilters =
    query.length > 0 || alterEgo !== "" || sort !== "newest";

  function resetFilters() {
    clearDirectoryFields(["q", "alterEgo", "sort"]);
  }

  return (
    <div className="space-y-4" aria-label={archiveLabel}>
      <DataToolbar
        view={{
          path: directoryHref,
          total: sortedRows.length,
          options: alterEgos,
        }}
        ariaLabel={controlsLabel}
        search={
          <TableSearch
            query={query}
            onQueryChange={(nextQuery) => {
              setQuery(nextQuery);
            }}
            label="Search chronicles"
            placeholder="Search chronicles"
            ariaControls="chronicles-table"
          />
        }
        filters={
          <>
            <select
              className="form-input h-10 w-full sm:w-auto"
              aria-label="Filter chronicles by alter ego"
              value={alterEgo}
              onChange={(event) => {
                setAlterEgo(event.target.value as AlterEgo | "");
              }}
            >
              <option value="">All alter egos</option>
              {alterEgos.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <select
              className="form-input h-10 w-full sm:w-auto"
              aria-label="Sort chronicles"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as SortOrder);
              }}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </>
        }
        actions={
          hasActiveFilters ? (
            <button
              type="button"
              className="btn h-10 whitespace-nowrap text-sm"
              onClick={resetFilters}
            >
              Clear filters
            </button>
          ) : null
        }
        result={
          <DataResultCount>
            {sortedRows.length} matching chronicle
            {sortedRows.length === 1 ? "" : "s"}
          </DataResultCount>
        }
      />

      <ChronicleRows
        id="chronicles-table"
        rows={visibleRows}
        tagDisplayNames={tagDisplayNames}
        directoryReturn={returnTo}
        titleReturn={
          search || directoryHref !== "/shaolin" ? returnTo : undefined
        }
        connection={jump}
        empty={
          rows.length
            ? "No chronicles match these filters."
            : "No chronicles have been published yet."
        }
      />
      <TablePager
        page={current}
        pageSize={pageSize}
        total={sortedRows.length}
        onPageChange={setPage}
        onPageSizeChange={(nextPageSize) => {
          setPageSize(nextPageSize);
        }}
        pageSizeOptions={PAGE_SIZES}
      />
    </div>
  );
}
