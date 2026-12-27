"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Share2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { analytics } from "@/lib/analytics";
import {
  publicDirectoryUrl,
  type PublicDirectory,
} from "@/lib/public-directory";
import { cn } from "@/lib/utils";

type ShareButtonProps = {
  title: string;
  view?: PublicDirectory;
  description?: string;
  className?: string;
};

function currentShareUrl(): string {
  const canonical = document.querySelector<HTMLLinkElement>(
    'link[rel="canonical"]',
  )?.href;

  return canonical || window.location.href;
}

function isShareCancellation(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export default function ShareButton({
  title,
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
    const url = view
      ? publicDirectoryUrl(view, window.location)
      : currentShareUrl();
    if (!url) {
      toast({ title: "This view cannot be shared", variant: "destructive" });
      return;
    }
    setCopied(false);

    if (typeof navigator.share === "function") {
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
        title: "Could not share this page",
        description: view
          ? "Please try again."
          : "Copy the address from your browser and try again.",
        variant: "destructive",
      });
    }
  }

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
