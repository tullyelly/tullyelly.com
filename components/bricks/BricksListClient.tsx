"use client";

import type { CSSProperties } from "react";
import {
  clearDirectoryFields,
  useDirectoryField,
} from "@/components/directory/useDirectoryField";
import { useDirectoryPagination } from "@/components/directory/useDirectoryPagination";
import TablePager from "@/components/ui/TablePager";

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
import { formatBricksReviewScore } from "@/lib/bricks-types";

type BricksListRow = {
  publicId: string;
  setName: string;
  tag?: string;
  pieceCount?: number;
  reviewScore: number;
  sessionCount: number;
  latestBuildDate?: string;
};

type BricksListClientProps = {
  rows: BricksListRow[];
  detailBasePath: string;
  emptyMessage: string;
  tableAriaLabel: string;
  themeStyle?: CSSProperties;
  cardTestId?: string;
  tableTestId?: string;
  rowTestId?: string;
};

const scoreBadgeClassName =
  "inline-flex min-h-[2.25rem] items-center rounded-full bg-[color:var(--bricks-accent)] px-3 py-1 text-sm font-semibold text-[color:var(--bricks-pill-fg)] shadow-sm";
const mobileMetaLabelClassName =
  "text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-[color:var(--bricks-ink)]/65";
const getBricksSearchValues = (row: BricksListRow) => [
  row.publicId,
  row.setName,
  row.tag,
  row.pieceCount,
];

function formatBuildDate(value?: string): string {
  return value ? fmtDate(value) : "Not available";
}

export default function BricksListClient({
  rows,
  detailBasePath,
  emptyMessage,
  tableAriaLabel,
  themeStyle,
  cardTestId = "bricks-card",
  tableTestId = "bricks-table",
  rowTestId = "bricks-row",
}: BricksListClientProps) {
  const [query, setQuery] = useDirectoryField<string>("q", "");
  const [sort, setSort] = useDirectoryField<string>("sort", "default", [
    "default",
    "name",
    "rating",
    "sessions",
  ]);
  const searched = useTableSearch(rows, query, getBricksSearchValues);
  const visibleRows =
    sort === "default"
      ? searched
      : [...searched].sort(
          (a, b) =>
            (sort === "name"
              ? a.setName.localeCompare(b.setName)
              : sort === "rating"
                ? b.reviewScore - a.reviewScore
                : b.sessionCount - a.sessionCount) ||
            a.publicId.localeCompare(b.publicId),
        );
  const { pageRows, detailHref, pagination } = useDirectoryPagination(
    visibleRows,
    detailBasePath,
  );
  const emptyState =
    rows.length === 0 ? emptyMessage : "No brick sets match this search.";

  return (
    <div id="bricks-data-view" className="space-y-4" style={themeStyle}>
      <DataToolbar
        view={{ path: detailBasePath, total: pagination.total }}
        ariaLabel="Brick collection controls"
        search={
          <TableSearch
            query={query}
            onQueryChange={setQuery}
            label="Search brick sets"
            ariaControls="bricks-data-view"
          />
        }
        filters={
          <select
            aria-label="Sort brick sets"
            className="form-input"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="default">Default order</option>
            <option value="name">Name A to Z</option>
            <option value="rating">Highest rated</option>
            <option value="sessions">Most sessions</option>
          </select>
        }
        actions={
          query || sort !== "default" ? (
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
            {visibleRows.length} brick set{visibleRows.length === 1 ? "" : "s"}
          </DataResultCount>
        }
      />
      <ul className="space-y-4 md:hidden">
        {visibleRows.length > 0 ? (
          pageRows.map((row) => (
            <Card
              as="li"
              key={`mobile-${row.publicId}`}
              className="overflow-hidden rounded-[24px] border-2 border-[color:var(--bricks-border)] bg-[color:var(--bricks-surface)] p-0 shadow-sm"
              data-testid={cardTestId}
            >
              <div className="space-y-4 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className={mobileMetaLabelClassName}>Set</p>
                    <Link
                      href={detailHref(`${detailBasePath}/${row.publicId}`)}
                      className="block break-words text-lg font-semibold leading-tight text-[color:var(--bricks-link)] transition hover:text-[color:var(--bricks-link-hover)]"
                    >
                      {row.setName}
                    </Link>
                  </div>
                  <span className={scoreBadgeClassName}>
                    {formatBricksReviewScore(row.reviewScore)}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div className="space-y-1">
                    <dt className={mobileMetaLabelClassName}>Sessions</dt>
                    <dd className="font-semibold tabular-nums text-[color:var(--bricks-ink)]">
                      {row.sessionCount}
                    </dd>
                  </div>
                  <div className="space-y-1">
                    <dt className={mobileMetaLabelClassName}>Last Session</dt>
                    <dd className="font-semibold text-[color:var(--bricks-ink)]">
                      {formatBuildDate(row.latestBuildDate)}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <span className="rounded-full bg-[color:var(--bricks-accent-soft)] px-3 py-1 font-medium text-[color:var(--bricks-ink)]">
                    {`LEGO ID ${row.publicId}`}
                  </span>
                  {row.tag ? (
                    <span className="rounded-full bg-[color:var(--bricks-accent-wash)] px-3 py-1 font-medium text-[color:var(--bricks-ink)]">
                      {`Tag ${row.tag}`}
                    </span>
                  ) : null}
                  {row.pieceCount !== undefined ? (
                    <span className="rounded-full bg-[color:var(--bricks-accent-wash)] px-3 py-1 font-medium text-[color:var(--bricks-ink)]">
                      {`${row.pieceCount} pieces`}
                    </span>
                  ) : null}
                </div>
              </div>
            </Card>
          ))
        ) : (
          <Card
            as="li"
            className="rounded-[24px] border-2 border-[color:var(--bricks-border)] bg-[color:var(--bricks-surface)] p-4 text-sm text-[color:var(--bricks-ink)]/80 shadow-sm"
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
          <TableHeaderCell intent="grow">Set</TableHeaderCell>
          <TableHeaderCell intent="status">Overall Score</TableHeaderCell>
          <TableHeaderCell intent="numeric">Sessions</TableHeaderCell>
          <TableHeaderCell intent="date">Last Session</TableHeaderCell>
        </THead>
        <TBody>
          {visibleRows.length > 0 ? (
            pageRows.map((row) => (
              <tr key={row.publicId} data-testid={rowTestId}>
                <TableCell intent="grow">
                  <Link
                    href={detailHref(`${detailBasePath}/${row.publicId}`)}
                    className="text-base font-semibold text-[color:var(--bricks-link)] transition hover:text-[color:var(--bricks-link-hover)]"
                  >
                    {row.setName}
                  </Link>
                  <p className="mt-1 text-xs uppercase tracking-[0.18em] text-[color:var(--bricks-ink)]/60">
                    {`LEGO ID ${row.publicId}`}
                  </p>
                  {(row.tag || row.pieceCount !== undefined) && (
                    <p className="mt-2 text-xs font-medium text-[color:var(--bricks-ink)]/70">
                      {[
                        row.tag ? `Tag ${row.tag}` : null,
                        row.pieceCount !== undefined
                          ? `${row.pieceCount} pieces`
                          : null,
                      ]
                        .filter((part): part is string => Boolean(part))
                        .join("; ")}
                    </p>
                  )}
                </TableCell>
                <TableCell intent="status">
                  <span className={scoreBadgeClassName}>
                    {formatBricksReviewScore(row.reviewScore)}
                  </span>
                </TableCell>
                <TableCell
                  intent="numeric"
                  className="font-semibold text-[color:var(--bricks-ink)]"
                >
                  {row.sessionCount}
                </TableCell>
                <TableCell
                  intent="date"
                  className="font-semibold text-[color:var(--bricks-ink)]"
                >
                  {formatBuildDate(row.latestBuildDate)}
                </TableCell>
              </tr>
            ))
          ) : (
            <TableEmptyRow
              colSpan={4}
              className="text-[color:var(--bricks-ink)]/80"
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
