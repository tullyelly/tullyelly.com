"use client";

import { useSyncExternalStore } from "react";

// Next preserves custom history fields on traversal. Never copy them into a
// push or use the URL as an identity. WebKit can reuse Navigation API keys.
export function readVisit(key: string): string | undefined {
  try {
    const value = history.state?.tullyellyVisit?.[key];
    return typeof value === "string" ? value : undefined;
  } catch {
    return undefined;
  }
}
export function saveVisit(key: string, value: string) {
  if (readVisit(key) === value) return;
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
  window.dispatchEvent(new Event("visit-change"));
}
function subscribe(listener: () => void) {
  window.addEventListener("popstate", listener);
  window.addEventListener("visit-change", listener);
  return () => {
    window.removeEventListener("popstate", listener);
    window.removeEventListener("visit-change", listener);
  };
}
const inactive = () => () => {};
export function useVisit(key?: string) {
  return useSyncExternalStore(
    key ? subscribe : inactive,
    () => (key ? readVisit(key) : undefined),
    () => undefined,
  );
}
