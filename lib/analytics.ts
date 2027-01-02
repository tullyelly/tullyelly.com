import { withoutStoneReport, viewingStone } from "./stone-privacy";
import { analyticsExcluded } from "./analytics-preference";

export type EventName =
  | "search.completed"
  | "search.selected"
  | "menu.desktop.open"
  | "menu.desktop.click"
  | "menu.mobile.open"
  | "menu.mobile.click"
  | "menu.cmdk.open"
  | "menu.cmdk.search"
  | "menu.cmdk.select"
  | "nav.search.submit"
  | "share.native"
  | "share.copy_link"
  | "menu_expand";

export interface Analytics {
  track: (name: EventName, props?: Record<string, unknown>) => void;
}

type Recorder = (event: {
  name: EventName;
  props: Record<string, unknown>;
}) => void;

let recorder: Recorder | null = null;

export function setAnalyticsRecorder(next: Recorder | null): void {
  recorder = next;
}

export const analytics: Analytics = {
  track(name, props = {}) {
    if (analyticsExcluded() || !withoutStoneReport(props)) return;
    const globalScope = globalThis as any;

    // A general SDK may attach the full current URL or a user identifier.
    // Search quality events require an explicitly enabled, injected recorder.
    if (
      name.startsWith("search.") &&
      (!recorder || process.env.NEXT_PUBLIC_ANALYTICS_ENABLED !== "1")
    )
      return;
    if (recorder) {
      try {
        recorder({ name, props });
      } catch {
        // ignore errors from injected recorders
      }
      return;
    }

    const analyticsStub = globalScope.__analytics;
    if (analyticsStub && typeof analyticsStub.record === "function") {
      try {
        analyticsStub.record({ name, props });
      } catch {
        // ignore stub errors
      }
      return;
    }

    const enabled =
      (process.env.NEXT_PUBLIC_ANALYTICS_ENABLED ?? "").trim() === "1";

    if (enabled) {
      const posthog = globalScope.posthog ?? globalScope.POSTHOG;
      if (posthog?.capture) {
        try {
          posthog.capture(name, props);
          return;
        } catch {
          // ignore
        }
      }

      const plausible = globalScope.plausible;
      if (typeof plausible === "function") {
        try {
          plausible(name, { props });
          return;
        } catch {
          // ignore
        }
      }
    }
    // no-op fallback
  },
};

// Local evaluation only. Never fall through to a global stub or live provider.
export function recordExplore(
  surface: "desktop" | "mobile",
  action: "open" | "dismiss" | "search" | "select",
  choice?: "directory" | "release" | "suggestion" | "favorite" | "recent",
) {
  if (analyticsExcluded() || viewingStone()) return;
  if (!recorder || process.env.NEXT_PUBLIC_ANALYTICS_ENABLED !== "1") return;
  const name =
    surface === "desktop"
      ? action === "select"
        ? "menu.desktop.click"
        : "menu.desktop.open"
      : action === "select"
        ? "menu.mobile.click"
        : "menu.mobile.open";
  try {
    recorder({
      name,
      props: choice ? { state: action, choice } : { state: action },
    });
  } catch {
    /* Measurement cannot interrupt navigation. */
  }
}
