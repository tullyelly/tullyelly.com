import "server-only";
import type { Metadata } from "next";
import { getIdentityBySlug } from "@/lib/identity-server";
import type { IdentityKind } from "@/lib/identity";
import { buildMetadata, genericPreview } from "./builders";
import { canonicalUrl } from "@/lib/share/canonicalUrl";

export function makeIdentityGenerateMetadata({
  directory,
  kind,
  noun,
  authored = {},
}: {
  directory: string;
  kind: IdentityKind;
  noun: string;
  authored?: Record<string, Metadata>;
}) {
  return async function generateMetadata({
    params,
  }: {
    params: Promise<{ slug: string }>;
  }): Promise<Metadata> {
    const { slug } = await params;
    const original = Object.hasOwn(authored, slug) ? authored[slug] : undefined;
    if (original) {
      const canonical = canonicalUrl(
        `${directory}/${encodeURIComponent(slug)}`,
      );
      return {
        ...original,
        alternates: { canonical },
        openGraph: { ...original.openGraph, url: canonical },
      };
    }
    const identity = await getIdentityBySlug(slug);
    const found = identity?.metadata.kind === kind;
    if (!found)
      return { ...genericPreview(), robots: { index: false, follow: true } };
    const name = identity.displayName;
    return buildMetadata({
      preview: noun === "Homie" || noun === "Clan" ? noun : undefined,
      title: `${name} | ${noun} | tullyelly`,
      description: `${name}: relationships, stories and ${noun.toLowerCase()} details.`,
      canonical: canonicalUrl(
        `${directory}/${encodeURIComponent(identity.slug)}`,
      ),
      robots: { index: found, follow: true },
    });
  };
}
