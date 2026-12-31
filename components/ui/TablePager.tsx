"use client";

import { useId, useMemo } from "react";
import { cn } from "@/lib/utils";
import { PAGE_SIZE_OPTIONS } from "@/lib/pagination";

type TablePagerProps = {
  page: number;
  pageSize: number;
  total: number;
  isPending?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  pageSizeOptions?: number[];
  ariaLabel?: string;
  className?: string;
};

export default function TablePager({
  page,
  pageSize,
  total,
  isPending = false,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions,
  ariaLabel = "Table pagination",
  className,
}: TablePagerProps) {
  const selectId = useId();

  const { currentPage, totalPages } = useMemo(() => {
    if (total <= 0 || pageSize <= 0) {
      return { currentPage: 0, totalPages: 0 };
    }
    const calculatedTotalPages = Math.ceil(total / pageSize);
    const safePage = Math.min(Math.max(page, 1), calculatedTotalPages);
    return { currentPage: safePage, totalPages: calculatedTotalPages };
  }, [page, pageSize, total]);

  const sizes = useMemo(() => {
    const opts =
      pageSizeOptions && pageSizeOptions.length > 0
        ? pageSizeOptions
        : PAGE_SIZE_OPTIONS;
    return Array.from(new Set([...opts, pageSize])).sort((a, b) => a - b);
  }, [pageSizeOptions, pageSize]);

  const canGoPrev = currentPage > 1;
  const canGoNext = totalPages > 0 && currentPage < totalPages;

  return (
    <nav
      aria-label={ariaLabel}
      aria-busy={isPending ? "true" : undefined}
      className={cn(
        "mt-4 flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-3",
        className,
      )}
    >
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
        <div className="text-sm text-ink/70" aria-live="polite">
          {totalPages === 0
            ? "No results"
            : `Page ${currentPage} of ${totalPages} • ${total} total`}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={selectId} className="text-sm text-ink/70">
            Rows per page
          </label>
          <select
            id={selectId}
            className="form-input"
            value={String(pageSize)}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            disabled={isPending}
          >
            {sizes.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
        {totalPages >= 3 && (
          <form
            key={`${currentPage}-${pageSize}-${total}-${isPending}`}
            className="flex flex-wrap items-center gap-2 text-sm"
            onSubmit={(event) => {
              event.preventDefault();
              const input = event.currentTarget.elements.namedItem("jump");
              if (isPending || !(input instanceof HTMLInputElement)) return;
              const next = Number(input.value);
              if (
                !Number.isSafeInteger(next) ||
                next < 1 ||
                next > totalPages ||
                next === currentPage
              )
                return;
              const controls = event.currentTarget
                .closest("nav")
                ?.parentElement?.querySelector<HTMLElement>(
                  "[data-directory-controls]",
                );
              onPageChange(next);
              if (controls && controls.getBoundingClientRect().top < 0)
                controls.focus();
            }}
          >
            <label className="flex items-center gap-2">
              Go to page
              <input
                name="jump"
                className="form-input w-20"
                type="text"
                inputMode="numeric"
                required
                pattern="[1-9][0-9]*"
                placeholder={String(currentPage)}
                disabled={isPending}
                onInput={(event) => {
                  const input = event.currentTarget;
                  input.setCustomValidity(
                    Number(input.value) > totalPages
                      ? `Enter a page from 1 to ${totalPages}.`
                      : "",
                  );
                }}
              />
            </label>
            <button className="btn text-sm" disabled={isPending} type="submit">
              Go
            </button>
          </form>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn text-sm"
            aria-label="Previous page"
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            disabled={isPending || !canGoPrev}
          >
            Prev
          </button>
          <button
            type="button"
            className="btn text-sm"
            aria-label="Next page"
            onClick={() =>
              onPageChange(Math.min(totalPages || 1, currentPage + 1))
            }
            disabled={isPending || !canGoNext}
          >
            Next
          </button>
        </div>
      </div>
    </nav>
  );
}
