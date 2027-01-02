"use client";
import { withoutStoneReport } from "@/lib/stone-privacy";
import { Analytics } from "@vercel/analytics/next";
import { analyticsExcluded } from "@/lib/analytics-preference";
import { withoutSearchURL } from "@/lib/search/metrics";
export default function PrivateAnalytics() {
  return (
    <Analytics
      beforeSend={(event) =>
        analyticsExcluded() || !withoutStoneReport(event)
          ? null
          : withoutSearchURL(event)
      }
    />
  );
}
