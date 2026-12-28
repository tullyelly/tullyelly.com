"use client";

import { useSyncExternalStore } from "react";
import {
  readDirectoryValue,
  updateDirectoryQuery,
} from "@/lib/directory-state";

const changeEvent = "directory-query-change";
function subscribe(listener: () => void) {
  window.addEventListener("popstate", listener);
  window.addEventListener(changeEvent, listener);
  return () => {
    window.removeEventListener("popstate", listener);
    window.removeEventListener(changeEvent, listener);
  };
}
const snapshot = () => window.location.search;
const serverSnapshot = () => "";

export function useDirectorySearch() {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

/** Native history integrates with Next navigation without refetching client data. */
export function useDirectoryField<T extends string | number>(
  key: string,
  fallback: T,
  allowed?: readonly T[],
  initial?: T,
): [T, (value: T) => void] {
  const search = useSyncExternalStore(subscribe, snapshot, () =>
    initial === undefined
      ? ""
      : new URLSearchParams({ [key]: String(initial) }).toString(),
  );
  const value = readDirectoryValue(
    new URLSearchParams(search),
    key,
    fallback,
    allowed,
  );
  function update(next: T) {
    const query = updateDirectoryQuery(
      window.location.search,
      key,
      next,
      fallback,
    );
    navigateDirectory(query, key === "q");
  }
  return [value, update];
}

export function navigateDirectory(query: string, replace: boolean) {
  const url = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
  if (
    url ===
    `${window.location.pathname}${window.location.search}${window.location.hash}`
  )
    return;
  if (replace) window.history.replaceState(null, "", url);
  else window.history.pushState(null, "", url);
  window.dispatchEvent(new Event(changeEvent));
}

export function clearDirectoryFields(keys: readonly string[]) {
  const params = new URLSearchParams(window.location.search);
  if (!params.has("page") && !keys.some((key) => params.has(key))) return;
  for (const key of keys) params.delete(key);
  params.delete("page");
  navigateDirectory(params.toString(), false);
}
