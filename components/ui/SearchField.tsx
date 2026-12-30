"use client";
import { Search, X } from "lucide-react";
import { type ReactNode, useState, useRef } from "react";

export function SearchField({
  value,
  onClear,
  children,
}: {
  value: string;
  onClear: () => void;
  children: ReactNode;
}) {
  const field = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={field}
      data-search-field=""
      className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] pl-3 pr-0.5 text-[var(--bucks-green)]"
    >
      <Search aria-hidden className="size-5 shrink-0" />
      {children}
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-[var(--surface-page)] focus-visible:-outline-offset-4"
          onClick={() => {
            onClear();
            field.current?.querySelector("input")?.focus();
          }}
        >
          <X aria-hidden className="size-5" />
        </button>
      )}
    </div>
  );
}

export function SiteSearchInput({ query }: { query: string }) {
  const [value, setValue] = useState(query);
  return (
    <SearchField value={value} onClear={() => setValue("")}>
      <input
        type="search"
        name="q"
        maxLength={120}
        enterKeyHint="search"
        aria-label="Search tullyelly"
        placeholder="Search tullyelly"
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
    </SearchField>
  );
}
