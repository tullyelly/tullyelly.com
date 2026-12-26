"use client";

import Link from "next/link";
import type { ComponentPropsWithoutRef } from "react";

export function resolveSmartLink(raw: string) {
  const href = raw.trim();
  if (
    !href ||
    href.includes("\\") ||
    Array.from(href).some((c) => c.charCodeAt(0) < 32) ||
    /^\/\/\//.test(href)
  )
    return null;
  try {
    const url = new URL(href, "https://relative.invalid");
    if (["mailto:", "tel:"].includes(url.protocol))
      return { href, native: true };
    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password
    )
      return null;
    if (!/^(?:https?:)?\/\//i.test(href)) {
      if (/^https?:/i.test(href)) return null;
      return { href, native: !href.startsWith("/") };
    }
    if (!["tullyelly.com", "www.tullyelly.com"].includes(url.host))
      return { href, external: true };
    if (url.pathname.startsWith("//")) return null;
    return { href: url.pathname + url.search + url.hash };
  } catch {
    return null;
  }
}

export default function SmartLink({
  href,
  children,
  target,
  rel,
  download,
  className,
  ...props
}: ComponentPropsWithoutRef<"a">) {
  const link = resolveSmartLink(href ?? "");
  if (!link) return <>{children}</>;
  const destination =
    target ?? (link.external && !download ? "_blank" : undefined);
  const attrs = {
    ...props,
    className: className ?? "underline hover:no-underline text-primary",
    target: destination,
    rel: destination?.toLowerCase() === "_blank" ? "noopener noreferrer" : rel,
  };
  if (link.native || link.external || destination || download != null)
    return (
      <a {...attrs} download={download} href={link.href}>
        {children}
      </a>
    );
  return (
    <Link {...attrs} href={link.href} prefetch={false}>
      {children}
    </Link>
  );
}
