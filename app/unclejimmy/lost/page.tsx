import { buildPageMetadata } from "@/lib/page-metadata";
import { canonicalUrl } from "@/lib/share/canonicalUrl";
import LostReading from "./Reading";

export const metadata = buildPageMetadata({
  title: "lost. for nikkigirl",
  description:
    "Paintings, a Christmas dramedy, and the places they took us. A story by unclejimmy, for nikkigirl.",
  canonical: canonicalUrl("/unclejimmy/lost"),
});

export default async function LostPage({
  searchParams,
}: {
  searchParams: Promise<{ thread?: string | string[] }>;
}) {
  const { thread } = await searchParams;
  return <LostReading thread={thread} />;
}
