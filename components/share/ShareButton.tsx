"use client";

import { useEffect, useRef, useState } from "react";
import { getReleaseSectionHref } from "@/lib/release-section-anchor";
import { Check, Link2, Share2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { productionShareUrl } from "@/lib/share/production";
import { analytics } from "@/lib/analytics";
import {
  publicDirectoryUrl,
  type PublicDirectory,
} from "@/lib/public-directory";
import { cn } from "@/lib/utils";

type ShareButtonProps = {
  title: string;
  path?: string;
  sectionOrdinal?: number;
  canonical?: string | null;
  view?: PublicDirectory;
  description?: string;
  className?: string;
};

function isShareCancellation(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export default function ShareButton({
  title,
  path,
  sectionOrdinal,
  canonical,
  description,
  className,
  view,
}: ShareButtonProps) {
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { toast } = useToast();

  useEffect(
    () => () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    },
    [],
  );

  const section = sectionOrdinal !== undefined;
  const pageUrl = path
    ? productionShareUrl(path, section ? undefined : canonical)
    : null;
  if (
    section &&
    (view ||
      !path ||
      !/^\/shaolin\/[^/]+$/.test(path) ||
      !Number.isSafeInteger(sectionOrdinal) ||
      sectionOrdinal < 1)
  )
    return null;
  if (!view && !pageUrl) return null;

  function showCopied() {
    setCopied(true);
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setCopied(false), 1600);
    toast({ title: "Link copied", duration: 1600 });
  }

  async function copyUrl(url: string) {
    if (!navigator.clipboard?.writeText) {
      throw new Error("Clipboard API unavailable");
    }

    await navigator.clipboard.writeText(url);
    analytics.track("share.copy_link");
    showCopied();
  }

  async function handleShare() {
    const url =
      section && pageUrl
        ? getReleaseSectionHref(pageUrl, sectionOrdinal)
        : view
          ? publicDirectoryUrl(view, window.location)
          : pageUrl;
    if (!url) {
      toast({ title: "This view cannot be shared", variant: "destructive" });
      return;
    }
    setCopied(false);

    if (!section && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title,
          url,
          ...(description ? { text: description } : {}),
        });
        analytics.track("share.native");
        return;
      } catch (error) {
        if (isShareCancellation(error)) return;
      }
    }

    try {
      await copyUrl(url);
    } catch {
      toast({
        title: section
          ? "Could not copy section link"
          : "Could not share this page",
        description: (
          <input
            readOnly
            aria-label="Production link"
            value={url}
            className="w-full min-w-0 select-all"
            onFocus={(event) => event.currentTarget.select()}
          />
        ),
        variant: "destructive",
      });
    }
  }

  if (section)
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="ml-1 min-h-10 min-w-10 align-middle focus-visible:ring-2"
        aria-label={copied ? "Link copied" : "Copy section link"}
        title="Copy section link"
        onClick={handleShare}
      >
        {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
      </Button>
    );

  return (
    <Button
      type="button"
      variant="default"
      size="sm"
      className={cn(
        "min-w-24 bg-[var(--blue)] text-white hover:bg-[var(--blue-contrast)]",
        className,
      )}
      onClick={handleShare}
      aria-label={
        copied ? "Link copied" : view ? "Share this view" : "Share this page"
      }
    >
      {copied ? <Check aria-hidden="true" /> : <Share2 aria-hidden="true" />}
      {copied ? "Copied" : view ? "Share this view" : "Share"}
    </Button>
  );
}
