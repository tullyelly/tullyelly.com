"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

export function CopyButton({
  value,
  label = "Copy",
}: {
  value: string;
  label?: string;
}) {
  const [copyError, setCopyError] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(value);
      setCopyError(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      setCopied(false);
      setCopyError(true);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleCopy}
        className={cn(
          "inline-flex items-center gap-2 rounded-md border px-2 py-1 text-xs font-medium transition",
          copied
            ? "border-emerald-500/50 bg-emerald-50 text-emerald-700"
            : "border-muted bg-background hover:bg-muted/80",
        )}
        aria-label={label}
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5" />
            Copied
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" />
            {label}
          </>
        )}
      </button>
      {copyError ? (
        <span role="status" className="text-sm">
          Select and copy the displayed ID manually.
        </span>
      ) : null}
    </>
  );
}
