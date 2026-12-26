"use client";

import { useSyncExternalStore } from "react";

// Navigation API state belongs to the browser entry, independently of Next's
// history.state. Older engines can merge the same small namespace in place.
type EntryNavigation = EventTarget & {
  currentEntry: { getState(): unknown } | null;
  updateCurrentEntry(options: { state: unknown }): void;
};
function navigation() {
  return (window as Window & { navigation?: EntryNavigation }).navigation;
}
function state(): Record<string, unknown> {
  const nav = navigation();
  const value = nav?.currentEntry ? nav.currentEntry.getState() : history.state;
  return value && typeof value === "object" ? value : {};
}
function fields(value: Record<string, unknown>): Record<string, unknown> {
  const saved = value.tullyellyVisit;
  return saved && typeof saved === "object"
    ? (saved as Record<string, unknown>)
    : {};
}
export function readVisit(key: string) {
  try {
    const value = fields(state())[key];
    return typeof value === "string" ? value : undefined;
  } catch {
    return undefined;
  }
}
export function saveVisit(key: string, value: string) {
  try {
    const current = state();
    const saved = fields(current);
    if (saved[key] === value) return;
    const next = { ...current, tullyellyVisit: { ...saved, [key]: value } };
    const nav = navigation();
    if (nav?.currentEntry) nav.updateCurrentEntry({ state: next });
    else {
      history.replaceState(next, "");
      window.dispatchEvent(new Event("visit-change"));
    }
  } catch {
    /* A restricted history must never block a link or control. */
  }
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
