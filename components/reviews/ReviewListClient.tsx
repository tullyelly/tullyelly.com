"use client";

import type { CSSProperties } from "react";
import { useMemo } from "react";
import {
  clearDirectoryFields,
  useDirectoryField,
} from "@/components/directory/useDirectoryField";
import { useDirectoryPagination } from "@/components/directory/useDirectoryPagination";
import TablePager from "@/components/ui/TablePager";

import type { Route } from "next";
import Link from "next/link";
import { Card } from "@ui";

import DataToolbar, { DataResultCount } from "@/components/ui/DataToolbar";
import {
  Table,
  TableCell,
  TableEmptyRow,
  TableHeaderCell,
  TBody,
  THead,
} from "@/components/ui/Table";
import TableSearch, { useTableSearch } from "@/components/ui/TableSearch";
import { fmtDate } from "@/lib/datetime";

type ReviewListRow = {
  id: string;
  name: string;
  url?: string;
  averageRating: number;
  visitCount: number;
  latestPostDate: string;
};

type ReviewListClientProps = {
  rows: ReviewListRow[];
  detailBasePath: string;
  subjectLabel: string;
  subjectIdLabel: string;
  countLabel: string;
  lastCountLabel: string;
  externalLinkLabel: string;
  emptyMessage: string;
  tableAriaLabel: string;
  tableFirstColumnLabel: string;
  tableExternalLinkLabel?: string;
  themeStyle?: CSSProperties;
  cardTestId?: string;
  tableTestId?: string;
  rowTestId?: string;
};

type ReviewSort = "latest" | "highest-rated" | "most-visited" | "a-z";

const ratingBadgeClassName =
  "inline-flex min-h-[2.25rem] items-center rounded-full bg-[color:var(--review-accent)] px-3 py-1 text-sm font-semibold text-[color:var(--review-pill-fg)] shadow-sm";
const mobileMetaLabelClassName =
  "text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-[color:var(--review-ink)]/65";
const getReviewSearchValues = (row: ReviewListRow) => [
  row.id,
  row.name,
  row.url,
];

export default function ReviewListClient({
  rows,
  detailBasePath,
  subjectLabel,
  subjectIdLabel,
  countLabel,
  lastCountLabel,
  externalLinkLabel,
  emptyMessage,
  tableAriaLabel,
  tableFirstColumnLabel,
  tableExternalLinkLabel = externalLinkLabel.toLowerCase(),
  themeStyle,
  cardTestId = "review-card",
  tableTestId = "review-table",
  rowTestId = "review-row",
}: ReviewListClientProps) {
  const [query, setQuery] = useDirectoryField<string>("q", "");
  const [sort, setSort] = useDirectoryField<ReviewSort>("sort", "latest", [
    "latest",
    "highest-rated",
    "most-visited",
    "a-z",
  ]);
  const searchedRows = useTableSearch(rows, query, getReviewSearchValues);
  const visibleRows = useMemo(
    () =>
      [...searchedRows].sort((a, b) => {
        switch (sort) {
          case "highest-rated":
            return b.averageRating - a.averageRating;
          case "most-visited":
            return b.visitCount - a.visitCount;
          case "a-z":
            return a.name.localeCompare(b.name, undefined, {
              sensitivity: "base",
            });
          case "latest":
            return Date.parse(b.latestPostDate) - Date.parse(a.latestPostDate);
        }
      }),
    [searchedRows, sort],
  );
  const { pageRows, detailHref, pagination } = useDirectoryPagination(
    visibleRows,
    detailBasePath,
  );
  const emptyState =
    rows.length === 0 ? emptyMessage : "No review subjects match this search.";

  return (
    <div id="review-data-view" className="space-y-4" style={themeStyle}>
      <DataToolbar
        view={{ path: detailBasePath, total: pagination.total }}
        ariaLabel="Review directory controls"
        search={
          <TableSearch
            query={query}
            onQueryChange={setQuery}
            label="Search reviews"
            ariaControls="review-data-view"
          />
        }
        filters={
          <select
            className="form-input h-10 w-full sm:w-auto"
            aria-label="Sort reviews"
            value={sort}
            onChange={(event) => setSort(event.target.value as ReviewSort)}
          >
            <option value="latest">Latest</option>
            <option value="highest-rated">Highest rated</option>
            <option value="most-visited">Most visited</option>
            <option value="a-z">A-Z</option>
          </select>
        }
        actions={
          query || sort !== "latest" ? (
            <button
              className="btn"
              onClick={() => {
                clearDirectoryFields(["q", "sort"]);
              }}
            >
              Clear filters
            </button>
          ) : null
        }
        result={
          <DataResultCount>
            {visibleRows.length} review subject
            {visibleRows.length === 1 ? "" : "s"}
          </DataResultCount>
        }
      />
      <ul className="space-y-4 md:hidden">
        {visibleRows.length > 0 ? (
          pageRows.map((row) => (
            <Card
              as="li"
              key={`mobile-${row.id}`}
              className="overflow-hidden rounded-[24px] border-2 border-[color:var(--review-border)] bg-[color:var(--review-surface)] p-0 shadow-sm"
              data-testid={cardTestId}
            >
              <div className="space-y-4 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className={mobileMetaLabelClassName}>{subjectLabel}</p>
                    <Link
                      href={detailHref(`${detailBasePath}/${row.id}`) as Route}
                      className="block break-words text-lg font-semibold leading-tight text-[color:var(--review-link)] transition hover:text-[color:var(--review-link-hover)]"
                    >
                      {row.name}
                    </Link>
                  </div>
                  <span className={ratingBadgeClassName}>
                    {`${row.averageRating.toFixed(1)}/10`}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div className="space-y-1">
                    <dt className={mobileMetaLabelClassName}>{countLabel}</dt>
                    <dd className="font-semibold tabular-nums text-[color:var(--review-ink)]">
                      {row.visitCount}
                    </dd>
                  </div>
                  <div className="space-y-1">
                    <dt className={mobileMetaLabelClassName}>
                      {lastCountLabel}
                    </dt>
                    <dd className="font-semibold text-[color:var(--review-ink)]">
                      <time dateTime={row.latestPostDate}>
                        {fmtDate(row.latestPostDate)}
                      </time>
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <span className="rounded-full bg-[color:var(--review-accent-soft)] px-3 py-1 font-medium text-[color:var(--review-ink)]">
                    {`${subjectIdLabel} ${row.id}`}
                  </span>
                  {row.url ? (
                    <a
                      href={row.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-[color:var(--review-link)] transition hover:text-[color:var(--review-link-hover)]"
                    >
                      {externalLinkLabel}
                    </a>
                  ) : null}
                </div>
              </div>
            </Card>
          ))
        ) : (
          <Card
            as="li"
            className="rounded-[24px] border-2 border-[color:var(--review-border)] bg-[color:var(--review-surface)] p-4 text-sm text-[color:var(--review-ink)]/80 shadow-sm"
          >
            {emptyState}
          </Card>
        )}
      </ul>

      <Table
        variant="bucks"
        aria-label={tableAriaLabel}
        data-testid={tableTestId}
        themeStyle={themeStyle}
      >
        <THead variant="bucks">
          <TableHeaderCell intent="grow">
            {tableFirstColumnLabel}
          </TableHeaderCell>
          <TableHeaderCell intent="status">Avg Rating</TableHeaderCell>
          <TableHeaderCell intent="numeric">{countLabel}</TableHeaderCell>
          <TableHeaderCell intent="date">{lastCountLabel}</TableHeaderCell>
        </THead>
        <TBody>
          {visibleRows.length > 0 ? (
            pageRows.map((row) => (
              <tr key={row.id} data-testid={rowTestId}>
                <TableCell intent="grow">
                  <Link
                    href={detailHref(`${detailBasePath}/${row.id}`) as Route}
                    className="text-base font-semibold text-[color:var(--review-link)] transition hover:text-[color:var(--review-link-hover)]"
                  >
                    {row.name}
                  </Link>
                  <p className="mt-1 text-xs uppercase tracking-[0.18em] text-[color:var(--review-ink)]/60">
                    {`${subjectIdLabel} ${row.id}`}
                  </p>
                  {row.url ? (
                    <p className="mt-2 text-xs font-medium text-[color:var(--review-link)]">
                      <a
                        href={row.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="transition hover:text-[color:var(--review-link-hover)]"
                      >
                        {tableExternalLinkLabel}
                      </a>
                    </p>
                  ) : null}
                </TableCell>
                <TableCell intent="status">
                  <span className={ratingBadgeClassName}>
                    {`${row.averageRating.toFixed(1)}/10`}
                  </span>
                </TableCell>
                <TableCell
                  intent="numeric"
                  className="font-semibold text-[color:var(--review-ink)]"
                >
                  {row.visitCount}
                </TableCell>
                <TableCell
                  intent="date"
                  className="font-semibold text-[color:var(--review-ink)]"
                >
                  <time dateTime={row.latestPostDate}>
                    {fmtDate(row.latestPostDate)}
                  </time>
                </TableCell>
              </tr>
            ))
          ) : (
            <TableEmptyRow
              colSpan={4}
              className="text-[color:var(--review-ink)]/80"
            >
              {emptyState}
            </TableEmptyRow>
          )}
        </TBody>
      </Table>
      <TablePager {...pagination} />
    </div>
  );
}
