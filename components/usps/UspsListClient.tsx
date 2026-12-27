"use client";

import type { CSSProperties } from "react";
import { useMemo } from "react";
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
import { fmtDate } from "@/lib/datetime";
import TableSearch, { useTableSearch } from "@/components/ui/TableSearch";
import {
  filterAndSortVisitDirectoryRows,
  getVisitDirectoryStates,
  type VisitDirectorySort,
} from "@/components/cardattack/visitDirectoryRows";

type UspsListRow = {
  citySlug: string;
  cityName: string;
  state: string;
  rating: number;
  visitCount: number;
  firstVisitDate?: string;
  latestVisitDate?: string;
};

type UspsListClientProps = {
  rows: UspsListRow[];
  detailBasePath: string;
  locationLabel: string;
  stateLabel: string;
  ratingLabel: string;
  countLabel: string;
  firstCountLabel: string;
  latestCountLabel: string;
  emptyMessage: string;
  tableAriaLabel: string;
  themeStyle?: CSSProperties;
  cardTestId?: string;
  tableTestId?: string;
  rowTestId?: string;
};

const getUspsSearchValues = (row: UspsListRow) => [
  row.citySlug,
  row.cityName,
  row.state,
];

const ratingBadgeClassName =
  "inline-flex min-h-[2.25rem] items-center rounded-full bg-[color:var(--usps-accent)] px-3 py-1 text-sm font-semibold text-[color:var(--usps-pill-fg)] shadow-sm";
const mobileMetaLabelClassName =
  "text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-[color:var(--usps-ink)]/65";

function formatVisitDate(value?: string): string {
  return value ? fmtDate(value) : "Not available";
}

function formatRating(value: number): string {
  return `${value.toFixed(1)}/10`;
}

export default function UspsListClient({
  rows,
  detailBasePath,
  locationLabel,
  stateLabel,
  ratingLabel,
  countLabel,
  firstCountLabel,
  latestCountLabel,
  emptyMessage,
  tableAriaLabel,
  themeStyle,
  cardTestId = "usps-card",
  tableTestId = "usps-table",
  rowTestId = "usps-row",
}: UspsListClientProps) {
  const [query, setQuery] = useDirectoryField<string>("q", "");
  const [state, setState] = useDirectoryField<string>("state", "");
  const [sort, setSort] = useDirectoryField<VisitDirectorySort>(
    "sort",
    "latest",
    ["latest", "rating", "visits", "name"],
  );
  const searchedRows = useTableSearch(rows, query, getUspsSearchValues);
  const stateOptions = useMemo(() => getVisitDirectoryStates(rows), [rows]);
  const visibleRows = useMemo(
    () =>
      filterAndSortVisitDirectoryRows(
        searchedRows,
        state,
        sort,
        (row) => row.cityName,
      ),
    [searchedRows, sort, state],
  );
  const { pageRows, detailHref, pagination } = useDirectoryPagination(
    visibleRows,
    detailBasePath,
  );
  const emptyState =
    rows.length === 0
      ? emptyMessage
      : "No USPS locations match these controls.";

  return (
    <div id="usps-data-view" className="space-y-4" style={themeStyle}>
      <DataToolbar
        view={{
          path: detailBasePath,
          total: pagination.total,
          options: stateOptions,
        }}
        ariaLabel="USPS location controls"
        search={
          <TableSearch
            query={query}
            onQueryChange={setQuery}
            label="Search USPS locations"
            ariaControls="usps-data-view"
          />
        }
        filters={
          <>
            <select
              value={state}
              onChange={(event) => setState(event.target.value)}
              className="form-input w-full sm:w-auto"
              aria-label="Filter USPS locations by state"
            >
              <option value="">All states</option>
              {stateOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(event) =>
                setSort(event.target.value as VisitDirectorySort)
              }
              className="form-input w-full sm:w-auto"
              aria-label="Sort USPS locations"
            >
              <option value="latest">Latest visit</option>
              <option value="rating">Highest rated</option>
              <option value="visits">Most visited</option>
              <option value="name">A-Z</option>
            </select>
          </>
        }
        actions={
          query || sort !== "latest" || state ? (
            <button
              className="btn"
              onClick={() => {
                clearDirectoryFields(["q", "sort", "state"]);
              }}
            >
              Clear filters
            </button>
          ) : null
        }
        result={
          <DataResultCount>
            {visibleRows.length} USPS location
            {visibleRows.length === 1 ? "" : "s"}
          </DataResultCount>
        }
      />
      <ul className="space-y-4 md:hidden">
        {visibleRows.length > 0 ? (
          pageRows.map((row) => (
            <Card
              as="li"
              key={`mobile-${row.citySlug}`}
              className="overflow-hidden rounded-[24px] border-2 border-[color:var(--usps-border)] bg-[color:var(--usps-surface)] p-0 shadow-sm"
              data-testid={cardTestId}
            >
              <div className="space-y-4 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className={mobileMetaLabelClassName}>{locationLabel}</p>
                    <Link
                      href={detailHref(`${detailBasePath}/${row.citySlug}`)}
                      className="block break-words text-lg font-semibold leading-tight text-[color:var(--usps-link)] transition hover:text-[color:var(--usps-link-hover)]"
                    >
                      {row.cityName}
                    </Link>
                    <p className="text-sm text-[color:var(--usps-ink)]/70">
                      {row.state}
                    </p>
                  </div>
                  <span className={ratingBadgeClassName}>
                    {formatRating(row.rating)}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div className="space-y-1">
                    <dt className={mobileMetaLabelClassName}>{countLabel}</dt>
                    <dd className="font-semibold tabular-nums text-[color:var(--usps-ink)]">
                      {row.visitCount}
                    </dd>
                  </div>
                  <div className="space-y-1">
                    <dt className={mobileMetaLabelClassName}>
                      {latestCountLabel}
                    </dt>
                    <dd className="font-semibold text-[color:var(--usps-ink)]">
                      {formatVisitDate(row.latestVisitDate)}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <span className="rounded-full bg-[color:var(--usps-accent-soft)] px-3 py-1 font-medium text-[color:var(--usps-ink)]">
                    {`${stateLabel} ${row.state}`}
                  </span>
                  <span className="rounded-full bg-[color:var(--usps-accent-wash)] px-3 py-1 font-medium text-[color:var(--usps-ink)]">
                    {`${firstCountLabel} ${formatVisitDate(row.firstVisitDate)}`}
                  </span>
                </div>
              </div>
            </Card>
          ))
        ) : (
          <Card
            as="li"
            className="rounded-[24px] border-2 border-[color:var(--usps-border)] bg-[color:var(--usps-surface)] p-4 text-sm text-[color:var(--usps-ink)]/80 shadow-sm"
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
          <TableHeaderCell intent="grow">{locationLabel}</TableHeaderCell>
          <TableHeaderCell intent="status">{ratingLabel}</TableHeaderCell>
          <TableHeaderCell intent="numeric">{countLabel}</TableHeaderCell>
          <TableHeaderCell intent="date">{firstCountLabel}</TableHeaderCell>
          <TableHeaderCell intent="date">{latestCountLabel}</TableHeaderCell>
        </THead>
        <TBody>
          {visibleRows.length > 0 ? (
            pageRows.map((row) => (
              <tr key={row.citySlug} data-testid={rowTestId}>
                <TableCell intent="grow">
                  <Link
                    href={detailHref(`${detailBasePath}/${row.citySlug}`)}
                    className="text-base font-semibold text-[color:var(--usps-link)] transition hover:text-[color:var(--usps-link-hover)]"
                  >
                    {row.cityName}
                  </Link>
                  <p className="mt-1 text-xs uppercase tracking-[0.18em] text-[color:var(--usps-ink)]/60">
                    {row.state}
                  </p>
                </TableCell>
                <TableCell intent="status">
                  <span className={ratingBadgeClassName}>
                    {formatRating(row.rating)}
                  </span>
                </TableCell>
                <TableCell
                  intent="numeric"
                  className="font-semibold text-[color:var(--usps-ink)]"
                >
                  {row.visitCount}
                </TableCell>
                <TableCell
                  intent="date"
                  className="font-semibold text-[color:var(--usps-ink)]"
                >
                  {formatVisitDate(row.firstVisitDate)}
                </TableCell>
                <TableCell
                  intent="date"
                  className="font-semibold text-[color:var(--usps-ink)]"
                >
                  {formatVisitDate(row.latestVisitDate)}
                </TableCell>
              </tr>
            ))
          ) : (
            <TableEmptyRow
              colSpan={5}
              className="text-[color:var(--usps-ink)]/80"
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
