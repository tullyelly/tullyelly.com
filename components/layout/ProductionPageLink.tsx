"use client";

import { ExternalLink } from "lucide-react";
import { useSyncExternalStore } from "react";

import { cn } from "@/lib/utils";

const PRODUCTION_ORIGIN = "https://tullyelly.com";
const PRODUCTION_HOSTNAME = new URL(PRODUCTION_ORIGIN).hostname;

function subscribe() {
  return () => undefined;
}

export function getProductionHref(current: URL) {
  if (current.hostname === PRODUCTION_HOSTNAME) return null;
  return `${PRODUCTION_ORIGIN}${current.pathname}${current.search}${current.hash}`;
}

export default function ProductionPageLink({
  className,
  iconOnly,
}: {
  className?: string;
  iconOnly?: boolean;
} = {}) {
  const href = useSyncExternalStore(
    subscribe,
    () => getProductionHref(new URL(window.location.href)),
    () => null,
  );

  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-current/25 px-3 py-1.5 text-xs font-semibold text-ink/70 no-underline transition hover:bg-ink/5 hover:text-ink",
        iconOnly && "size-11 justify-center p-0",
        className,
      )}
      title={iconOnly ? "View this page in production" : undefined}
      aria-label="View this page in production"
    >
      {!iconOnly && "View production"}
      <ExternalLink aria-hidden="true" className="size-3.5" />
    </a>
  );
}
