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
import type { LcsSummary } from "@/lib/lcs-types";
import TableSearch, { useTableSearch } from "@/components/ui/TableSearch";
import {
  filterAndSortVisitDirectoryRows,
  getVisitDirectoryStates,
  type VisitDirectorySort,
} from "@/components/cardattack/visitDirectoryRows";

type LcsListClientProps = {
  rows: LcsSummary[];
  detailBasePath: string;
  shopLabel: string;
  locationLabel: string;
  siteLabel: string;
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

const getLcsSearchValues = (row: LcsSummary) => [
  row.slug,
  row.name,
  row.city,
  row.state,
];

const ratingBadgeClassName =
  "inline-flex min-h-[2.25rem] items-center rounded-full bg-[color:var(--lcs-accent)] px-3 py-1 text-sm font-semibold text-[color:var(--lcs-pill-fg)] shadow-sm";
const mobileMetaLabelClassName =
  "text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-[color:var(--lcs-ink)]/65";

function formatVisitDate(value?: string): string {
  return value ? fmtDate(value) : "Not available";
}

function formatRating(value: number): string {
  return `${value.toFixed(1)}/10`;
}

function getLocationLabel(
  row: Pick<LcsSummary, "city" | "state">,
): string | null {
  const parts = [row.city, row.state].filter((value): value is string =>
    Boolean(value),
  );

  return parts.length > 0 ? parts.join(", ") : null;
}

export default function LcsListClient({
  rows,
  detailBasePath,
  shopLabel,
  locationLabel,
  siteLabel,
  ratingLabel,
  countLabel,
  firstCountLabel,
  latestCountLabel,
  emptyMessage,
  tableAriaLabel,
  themeStyle,
  cardTestId = "lcs-card",
  tableTestId = "lcs-table",
  rowTestId = "lcs-row",
}: LcsListClientProps) {
  const [query, setQuery] = useDirectoryField<string>("q", "");
  const [state, setState] = useDirectoryField<string>("state", "");
  const [sort, setSort] = useDirectoryField<VisitDirectorySort>(
    "sort",
    "latest",
    ["latest", "rating", "visits", "name"],
  );
  const searchedRows = useTableSearch(rows, query, getLcsSearchValues);
  const stateOptions = useMemo(() => getVisitDirectoryStates(rows), [rows]);
  const visibleRows = useMemo(
    () =>
      filterAndSortVisitDirectoryRows(
        searchedRows,
        state,
        sort,
        (row) => row.name,
      ),
    [searchedRows, sort, state],
  );
  const { pageRows, detailHref, pagination } = useDirectoryPagination(
    visibleRows,
    detailBasePath,
  );
  const emptyState =
    rows.length === 0 ? emptyMessage : "No card shops match these controls.";

  return (
    <div id="lcs-data-view" className="space-y-4" style={themeStyle}>
      <DataToolbar
        view={{
          path: detailBasePath,
          total: pagination.total,
          options: stateOptions,
        }}
        ariaLabel="Card shop controls"
        search={
          <TableSearch
            query={query}
            onQueryChange={setQuery}
            label="Search card shops"
            ariaControls="lcs-data-view"
          />
        }
        filters={
          <>
            <select
              value={state}
              onChange={(event) => setState(event.target.value)}
              className="form-input w-full sm:w-auto"
              aria-label="Filter card shops by state"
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
              aria-label="Sort card shops"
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
            {visibleRows.length} card shop{visibleRows.length === 1 ? "" : "s"}
          </DataResultCount>
        }
      />
      <ul className="space-y-4 md:hidden">
        {visibleRows.length > 0 ? (
          pageRows.map((row) => {
            const location = getLocationLabel(row);

            return (
              <Card
                as="li"
                key={`mobile-${row.slug}`}
                className="overflow-hidden rounded-[24px] border-2 border-[color:var(--lcs-border)] bg-[color:var(--lcs-surface)] p-0 shadow-sm"
                data-testid={cardTestId}
              >
                <div className="space-y-4 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className={mobileMetaLabelClassName}>{shopLabel}</p>
                      <Link
                        href={detailHref(`${detailBasePath}/${row.slug}`)}
                        className="block break-words text-lg font-semibold leading-tight text-[color:var(--lcs-link)] transition hover:text-[color:var(--lcs-link-hover)]"
                      >
                        {row.name}
                      </Link>
                      {location ? (
                        <p className="text-sm text-[color:var(--lcs-ink)]/70">
                          {location}
                        </p>
                      ) : null}
                    </div>
                    <span className={ratingBadgeClassName}>
                      {formatRating(row.rating)}
                    </span>
                  </div>

                  <dl className="grid grid-cols-2 gap-4 text-sm">
                    <div className="space-y-1">
                      <dt className={mobileMetaLabelClassName}>{countLabel}</dt>
                      <dd className="font-semibold tabular-nums text-[color:var(--lcs-ink)]">
                        {row.visitCount}
                      </dd>
                    </div>
                    <div className="space-y-1">
                      <dt className={mobileMetaLabelClassName}>
                        {latestCountLabel}
                      </dt>
                      <dd className="font-semibold text-[color:var(--lcs-ink)]">
                        {formatVisitDate(row.latestVisitDate)}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    {location ? (
                      <span className="rounded-full bg-[color:var(--lcs-accent-soft)] px-3 py-1 font-medium text-[color:var(--lcs-ink)]">
                        {`${locationLabel} ${location}`}
                      </span>
                    ) : null}
                    <span className="rounded-full bg-[color:var(--lcs-accent-wash)] px-3 py-1 font-medium text-[color:var(--lcs-ink)]">
                      {`${firstCountLabel} ${formatVisitDate(row.firstVisitDate)}`}
                    </span>
                    {row.url ? (
                      <a
                        href={row.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-[color:var(--lcs-link)] transition hover:text-[color:var(--lcs-link-hover)]"
                      >
                        {siteLabel}
                      </a>
                    ) : null}
                  </div>
                </div>
              </Card>
            );
          })
        ) : (
          <Card
            as="li"
            className="rounded-[24px] border-2 border-[color:var(--lcs-border)] bg-[color:var(--lcs-surface)] p-4 text-sm text-[color:var(--lcs-ink)]/80 shadow-sm"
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
          <TableHeaderCell intent="grow">{shopLabel}</TableHeaderCell>
          <TableHeaderCell intent="status">{ratingLabel}</TableHeaderCell>
          <TableHeaderCell intent="numeric">{countLabel}</TableHeaderCell>
          <TableHeaderCell intent="date">{firstCountLabel}</TableHeaderCell>
          <TableHeaderCell intent="date">{latestCountLabel}</TableHeaderCell>
        </THead>
        <TBody>
          {visibleRows.length > 0 ? (
            pageRows.map((row) => {
              const location = getLocationLabel(row);

              return (
                <tr key={row.slug} data-testid={rowTestId}>
                  <TableCell intent="grow">
                    <Link
                      href={detailHref(`${detailBasePath}/${row.slug}`)}
                      className="text-base font-semibold text-[color:var(--lcs-link)] transition hover:text-[color:var(--lcs-link-hover)]"
                    >
                      {row.name}
                    </Link>
                    {location ? (
                      <p className="mt-1 text-xs uppercase tracking-[0.18em] text-[color:var(--lcs-ink)]/60">
                        {location}
                      </p>
                    ) : null}
                    {row.url ? (
                      <p className="mt-2 text-xs font-medium text-[color:var(--lcs-link)]">
                        <a
                          href={row.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="transition hover:text-[color:var(--lcs-link-hover)]"
                        >
                          {siteLabel.toLowerCase()}
                        </a>
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell intent="status">
                    <span className={ratingBadgeClassName}>
                      {formatRating(row.rating)}
                    </span>
                  </TableCell>
                  <TableCell
                    intent="numeric"
                    className="font-semibold text-[color:var(--lcs-ink)]"
                  >
                    {row.visitCount}
                  </TableCell>
                  <TableCell
                    intent="date"
                    className="font-semibold text-[color:var(--lcs-ink)]"
                  >
                    {formatVisitDate(row.firstVisitDate)}
                  </TableCell>
                  <TableCell
                    intent="date"
                    className="font-semibold text-[color:var(--lcs-ink)]"
                  >
                    {formatVisitDate(row.latestVisitDate)}
                  </TableCell>
                </tr>
              );
            })
          ) : (
            <TableEmptyRow
              colSpan={5}
              className="text-[color:var(--lcs-ink)]/80"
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
