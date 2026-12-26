"use client";

import { useSyncExternalStore } from "react";

// Next replaces state during traversal. The browser's entry key survives
// that replacement and distinguishes two visits to the same URL.
type EntryNavigation = EventTarget & { currentEntry?: { key: string } | null };
function navigation() {
  return (window as Window & { navigation?: EntryNavigation }).navigation;
}
const prefix = "tullyelly:visit:";
const cache = new Map<string, Record<string, string>>();
function entry(id: string): Record<string, string> {
  const cached = cache.get(id);
  if (cached) return cached;
  let values: Record<string, string> = {};
  try {
    const parsed = JSON.parse(sessionStorage.getItem(prefix + id) ?? "{}");
    if (parsed && typeof parsed === "object") values = parsed;
  } catch {
    /* Storage can be unavailable. */
  }
  cache.set(id, values);
  if (cache.size > 64) cache.delete(cache.keys().next().value!);
  return values;
}
export function readVisit(key: string): string | undefined {
  try {
    const id = navigation()?.currentEntry?.key;
    const value = id ? entry(id)[key] : history.state?.tullyellyVisit?.[key];
    return typeof value === "string" ? value : undefined;
  } catch {
    return undefined;
  }
}
export function saveVisit(key: string, value: string) {
  if (readVisit(key) === value) return;
  const id = navigation()?.currentEntry?.key;
  if (id) {
    const values = entry(id);
    values[key] = value;
    try {
      sessionStorage.setItem(prefix + id, JSON.stringify(values));
    } catch {
      /* Keep the in-memory selection when storage is disabled. */
    }
  } else {
    try {
      const previous = history.state;
      history.replaceState(
        {
          ...previous,
          tullyellyVisit: { ...previous?.tullyellyVisit, [key]: value },
        },
        "",
      );
    } catch {
      return;
    }
  }
  window.dispatchEvent(new Event("visit-change"));
}
function subscribe(listener: () => void) {
  const nav = navigation();
  nav?.addEventListener("currententrychange", listener);
  window.addEventListener("popstate", listener);
  window.addEventListener("visit-change", listener);
  return () => {
    nav?.removeEventListener("currententrychange", listener);
    window.removeEventListener("popstate", listener);
    window.removeEventListener("visit-change", listener);
  };
}
export function useVisit(key: string) {
  return useSyncExternalStore(
    subscribe,
    () => readVisit(key),
    () => undefined,
  );
}
