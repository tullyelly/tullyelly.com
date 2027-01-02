import type { Metadata } from "next";
import { canonicalFor } from "./url";
import { buildMetadata, genericPreview } from "./builders";

type ListMetaOpts = { path: string; title: string; description: string };
export function makeListGenerateMetadata({
  path,
  title,
  description,
}: ListMetaOpts) {
  return async function generateMetadata(_props: {
    searchParams: Promise<unknown>;
  }): Promise<Metadata> {
    return buildMetadata({
      title,
      description,
      canonical: canonicalFor(path),
      preview: path === "/search" ? "Search" : "Directory",
    });
  };
}

type DetailMetaOpts<T> = {
  preview?: import("./preview").PreviewKind;
  paramKey?: string;
  fetcher: (id: string) => Promise<T | null>;
  resolve: (entity: T) => {
    title: string;
    description: string;
    canonicalPath: string; // include /:id
    index?: boolean;
  };
};

export function makeDetailGenerateMetadata<T>({
  preview,
  paramKey = "id",
  fetcher,
  resolve,
}: DetailMetaOpts<T>) {
  return async function generateMetadata({
    params,
  }: {
    params: Promise<Record<string, string | undefined>>;
  }): Promise<Metadata> {
    const resolvedParams = await params;
    const id = resolvedParams[paramKey] ?? "";
    const entity = await fetcher(id);
    if (!entity) return genericPreview();
    const out = resolve(entity);
    return buildMetadata({
      preview,
      title: out.title,
      description: out.description,
      canonical: canonicalFor(out.canonicalPath),
      robots: { index: out.index ?? true, follow: out.index ?? true },
      type: "website",
      twitterCard: "summary_large_image",
    });
  };
}
