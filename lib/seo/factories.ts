import type { Metadata } from "next";
import { canonicalFor } from "./url";
import { buildMetadata } from "./builders";

type ListMetaOpts = {
  path: string; // e.g., "/mark2/shaolin-scrolls"
  getTitle: (q?: string, page?: string) => string;
  getDescription: (q?: string, page?: string) => string;
};

export function makeListGenerateMetadata({
  path,
  getTitle,
  getDescription,
}: ListMetaOpts) {
  return async function generateMetadata({
    searchParams,
  }: {
    searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>;
  }): Promise<Metadata> {
    const params = (await searchParams) ?? {};
    const q = typeof params.q === "string" ? params.q.trim() : "";
    const page = typeof params.page === "string" ? params.page : "";
    const title = getTitle(q, page);
    const description = getDescription(q, page);
    const canonical = canonicalFor(path);
    return buildMetadata({
      title,
      description,
      canonical,
      type: "website",
      twitterCard: "summary_large_image",
    });
  };
}

type DetailMetaOpts<T> = {
  pathBase: string; // e.g., "/mark2/shaolin-scrolls"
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
  pathBase,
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
    if (!entity) {
      return buildMetadata({
        title: "Not found",
        description: "The requested resource could not be located.",
        canonical: canonicalFor(`${pathBase}/${id}`),
        robots: { index: false, follow: false },
      });
    }
    const out = resolve(entity);
    return buildMetadata({
      title: out.title,
      description: out.description,
      canonical: canonicalFor(out.canonicalPath),
      robots: { index: out.index ?? true, follow: out.index ?? true },
      type: "website",
      twitterCard: "summary_large_image",
    });
  };
}
