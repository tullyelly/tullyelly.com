"use client";

import type { TagLinkMetadata } from "@/lib/tags";
import TagLink from "@/components/tags/TagLink";

import Link from "next/link";
import { useMemo } from "react";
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

import DataToolbar, { DataResultCount } from "@/components/ui/DataToolbar";
import {
  MobileDataCard,
  MobileDataEmptyState,
  MobileDataField,
  MobileDataGrid,
} from "@/components/ui/MobileDataCard";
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

export type TagDirectoryRow = {
  slug: string;
  searchTerms?: string[];
  metadata?: TagLinkMetadata;
  canonicalDisplayName: string;
  chronicleCount: number;
  alias: {
    href: string;
    label: string;
    external: boolean;
  } | null;
  personTagNames: Array<{ displayName: string; count: number }>;
  remainingPersonTagNameCount: number;
};

type SortOrder = "usage" | "alphabetical";
const PAGE_SIZES = [25, 50, 100];

export default function TagDirectoryClient({
  rows,
}: {
  rows: TagDirectoryRow[];
}) {
  const [query, setQuery] = useDirectoryField<string>("q", "");
  const [sort, setSort] = useDirectoryField<SortOrder>("sort", "usage", [
    "usage",
    "alphabetical",
  ]);
  const [page, setPage] = useDirectoryField<number>("page", 1);
  const [pageSize, setPageSize] = useDirectoryField<number>(
    "pageSize",
    PAGE_SIZES[0],
    PAGE_SIZES,
  );
  const search = useDirectorySearch();
  const returnTo = safeDirectoryReturn(
    `/shaolin/tags${search}`,
    "/shaolin/tags",
  );
  const searchedRows = useTableSearch(rows, query, (row) => [
    row.slug,
    ...(row.searchTerms ?? []),
    row.canonicalDisplayName,
    row.alias?.label ?? "",
    row.alias?.href ?? "",
    ...row.personTagNames.map((name) => name.displayName),
  ]);
  const sortedRows = useMemo(
    () =>
      [...searchedRows].sort((a, b) =>
        sort === "usage"
          ? b.chronicleCount - a.chronicleCount || a.slug.localeCompare(b.slug)
          : a.slug.localeCompare(b.slug),
      ),
    [searchedRows, sort],
  );
  const current = clampDirectoryPage(page, sortedRows.length, pageSize);
  const visibleRows = sortedRows.slice(
    (current - 1) * pageSize,
    current * pageSize,
  );
  const emptyMessage =
    rows.length === 0
      ? "No Chronicle tags are available yet."
      : "No Chronicle tags match this search.";

  function AliasLink({ row }: { row: TagDirectoryRow }) {
    if (!row.alias) return <span className="text-muted-foreground">None</span>;

    return (
      <a
        href={
          row.alias.external
            ? row.alias.href
            : withDirectoryReturn(row.alias.href, returnTo)
        }
        className="link-blue"
        {...(row.alias.external
          ? { target: "_blank", rel: "noopener noreferrer" }
          : {})}
      >
        {row.alias.label}
        {row.alias.external ? " (opens in a new tab)" : ""}
      </a>
    );
  }

  function PersonTagNames({ row }: { row: TagDirectoryRow }) {
    if (row.personTagNames.length === 0) {
      return <span className="text-muted-foreground">None</span>;
    }

    return (
      <div className="flex flex-wrap gap-1.5">
        {row.personTagNames.map((name) => (
          <span
            key={name.displayName}
            className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/80"
          >
            {name.displayName} ({name.count})
          </span>
        ))}
        {row.remainingPersonTagNameCount > 0 ? (
          <span className="self-center text-xs text-muted-foreground">
            +{row.remainingPersonTagNameCount} more
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4" aria-label="Chronicle tag directory">
      <DataToolbar
        view={{ path: "/shaolin/tags", total: sortedRows.length }}
        ariaLabel="Tag directory controls"
        search={
          <TableSearch
            query={query}
            onQueryChange={(nextQuery) => {
              setQuery(nextQuery);
            }}
            label="Search Chronicle tags"
            placeholder="Search tags"
            ariaControls="chronicle-tags-table"
          />
        }
        filters={
          <select
            className="form-input h-10 w-full sm:w-auto"
            aria-label="Sort Chronicle tags"
            value={sort}
            onChange={(event) => {
              setSort(event.target.value as SortOrder);
            }}
          >
            <option value="usage">Most used</option>
            <option value="alphabetical">Alphabetical A-Z</option>
          </select>
        }
        actions={
          query || sort !== "usage" ? (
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
            {sortedRows.length} matching tag{sortedRows.length === 1 ? "" : "s"}
          </DataResultCount>
        }
      />

      <ul className="space-y-3 md:hidden">
        {visibleRows.length > 0 ? (
          visibleRows.map((row) => (
            <MobileDataCard key={row.slug}>
              <TagLink
                tag={row.slug}
                metadata={row.metadata}
                directoryReturn={returnTo}
                className="link-blue font-semibold"
                prefetch={false}
              >
                #{row.slug}
              </TagLink>
              <MobileDataGrid className="grid-cols-1">
                <MobileDataField label="Chronicles">
                  <Link
                    href={
                      search
                        ? withDirectoryReturn(
                            `/shaolin/tags/${encodeURIComponent(row.slug)}`,
                            returnTo,
                          )
                        : `/shaolin/tags/${encodeURIComponent(row.slug)}`
                    }
                  >
                    Chronicle archive ({row.chronicleCount})
                  </Link>
                </MobileDataField>
                <MobileDataField label="Also found at">
                  <AliasLink row={row} />
                </MobileDataField>
                <MobileDataField label="Names used">
                  <PersonTagNames row={row} />
                </MobileDataField>
              </MobileDataGrid>
            </MobileDataCard>
          ))
        ) : (
          <MobileDataEmptyState>{emptyMessage}</MobileDataEmptyState>
        )}
      </ul>

      <Table
        id="chronicle-tags-table"
        variant="bucks"
        layout="fixed"
        aria-label="Chronicle tags table"
      >
        <THead variant="bucks">
          <TableHeaderCell className="w-1/5">Tag</TableHeaderCell>
          <TableHeaderCell intent="numeric">Chronicles</TableHeaderCell>
          <TableHeaderCell className="w-44">Also found at</TableHeaderCell>
          <TableHeaderCell>Names used</TableHeaderCell>
        </THead>
        <TBody>
          {visibleRows.length > 0 ? (
            visibleRows.map((row) => (
              <tr key={row.slug}>
                <TableCell>
                  <TagLink
                    tag={row.slug}
                    metadata={row.metadata}
                    directoryReturn={returnTo}
                    className="link-blue font-semibold"
                    prefetch={false}
                  >
                    #{row.slug}
                  </TagLink>
                </TableCell>
                <TableCell intent="numeric">
                  <Link
                    href={
                      search
                        ? withDirectoryReturn(
                            `/shaolin/tags/${encodeURIComponent(row.slug)}`,
                            returnTo,
                          )
                        : `/shaolin/tags/${encodeURIComponent(row.slug)}`
                    }
                  >
                    Chronicle archive ({row.chronicleCount})
                  </Link>
                </TableCell>
                <TableCell>
                  <AliasLink row={row} />
                </TableCell>
                <TableCell>
                  <PersonTagNames row={row} />
                </TableCell>
              </tr>
            ))
          ) : (
            <TableEmptyRow colSpan={4}>{emptyMessage}</TableEmptyRow>
          )}
        </TBody>
      </Table>

      <TablePager
        page={current}
        pageSize={pageSize}
        total={sortedRows.length}
        onPageChange={setPage}
        onPageSizeChange={(nextPageSize) => {
          setPageSize(nextPageSize);
        }}
        pageSizeOptions={PAGE_SIZES}
        ariaLabel="Chronicle tag pagination"
      />
    </div>
  );
}
