"use client";
import { Analytics } from "@vercel/analytics/next";
import { withoutSearchURL } from "@/lib/search/metrics";
export default function PrivateAnalytics() {
  return <Analytics beforeSend={withoutSearchURL} />;
}
