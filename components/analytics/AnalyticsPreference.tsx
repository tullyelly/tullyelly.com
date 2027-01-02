"use client";

import { useState, useSyncExternalStore } from "react";
import { Card } from "@/components/ui/Card";
import {
  analyticsExcluded,
  saveAnalyticsExclusion,
} from "@/lib/analytics-preference";

function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener("pageshow", refresh);
  window.addEventListener("analytics-preference", refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener("pageshow", refresh);
    window.removeEventListener("analytics-preference", refresh);
  };
}

export function AnalyticsPreference() {
  const excluded = useSyncExternalStore(
    subscribe,
    analyticsExcluded,
    () => undefined,
  );
  const [failed, setFailed] = useState(false);

  return (
    <Card>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
        <input
          type="checkbox"
          role="switch"
          className="size-5 shrink-0 accent-brand-bucksGreen"
          aria-describedby="analytics-scope"
          checked={excluded ?? false}
          disabled={excluded === undefined}
          onChange={(event) => {
            setFailed(!saveAnalyticsExclusion(event.currentTarget.checked));
            window.dispatchEvent(new Event("analytics-preference"));
          }}
        />
        Exclude this browser from analytics
      </label>
      <p id="analytics-scope" className="text-sm">
        Applies immediately to future visits and events for everyone using this
        browser profile on this site, signed in or out. Set it separately on
        each device. Turn it off or clear site data to count visits again.
      </p>
      {failed && (
        <p role="alert">
          This browser could not save your choice. Check your site storage
          settings.
        </p>
      )}
    </Card>
  );
}
