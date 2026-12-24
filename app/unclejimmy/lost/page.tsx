import { buildPageMetadata } from "@/lib/page-metadata";
import { canonicalUrl } from "@/lib/share/canonicalUrl";
import { selectExcerpts } from "./chronicle-excerpts";
import { resolveThread } from "./Threads";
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
  const entries =
    resolveThread(thread) === "chronicles"
      ? selectExcerpts((await import("contentlayer/generated")).allPosts)
      : undefined;
  return <LostReading thread={thread} entries={entries} />;
}
