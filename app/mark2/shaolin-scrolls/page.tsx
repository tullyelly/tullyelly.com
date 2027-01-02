import { makeListGenerateMetadata } from "@/lib/seo/factories";
import { renderScrollsPage } from "./renderScrollsPage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export const generateMetadata = makeListGenerateMetadata({
  path: "/mark2/shaolin-scrolls",
  title: "Shaolin Scrolls",
  description:
    "Browse all Shaolin Scrolls. Releases, statuses, and dates; queryable and paginated.",
});

interface PageProps {
  searchParams: Promise<{
    q?: string;
    sort?: string;
    page?: string;
    pageSize?: string;
  }>;
}

export default async function Page({ searchParams }: PageProps) {
  return renderScrollsPage(searchParams);
}
