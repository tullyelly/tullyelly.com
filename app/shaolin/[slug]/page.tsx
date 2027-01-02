import { genericPreview } from "@/lib/seo/builders";
import { ChronicleContents } from "@/components/chronicles/ChronicleContents";
import type { Passages } from "@/lib/chronicle-passages";
import ArchiveReturnLink from "@/components/directory/ArchiveReturnLink";
import ContextDirectoryReturn from "@/components/directory/ContextDirectoryReturn";
import { PageViewCounter } from "@/components/analytics/PageViewCounter";
import { allPosts } from "contentlayer/generated";
import { notFound } from "next/navigation";
import { Card } from "@ui";
import FlowersInline from "@/components/flowers/FlowersInline";
import { ChronicleSignature } from "@/components/chronicles/ChronicleSignature";
import { ChroniclePostTailCards } from "@/components/chronicles/ChroniclePostTailCards";
import { ChroniclePrevNextNav } from "@/components/chronicles/ChroniclePrevNextNav";
import { CommentsSection } from "@/components/chronicles/CommentsSection";
import { ChronicleMdxRenderer } from "@/components/chronicles/ChronicleMdxRenderer";
import { TcdbCardTrafficChart } from "@/components/chronicles/TcdbCardTrafficChart";
import PageIntro from "@/components/layout/PageIntro";
import ShareButton from "@/components/share/ShareButton";
import { SectionDivider } from "@/components/SectionDivider";
import { fmtDate } from "@/lib/datetime";
import { getTagMetadataBatch } from "@/lib/tags-server";
import { chronicleUrl } from "@/lib/seo/url";
import { buildChronicleMetadata } from "@/lib/seo/chronicle-metadata";

type Params = { slug: string };

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateStaticParams() {
  return allPosts.filter((p) => !p.draft).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const post = allPosts.find((p) => p.slug === slug && !p.draft);
  if (!post) return genericPreview();
  return buildChronicleMetadata({
    title: post.title,
    summary: post.summary,
    canonical: post.canonical || chronicleUrl(post.slug) || undefined,
  });
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  return await PostContent({ slug });
}

async function getChronicleTagMetadata(tags: readonly string[]) {
  if (tags.length === 0) return new Map();

  try {
    return await getTagMetadataBatch(tags);
  } catch (error) {
    console.warn("[chronicles] Failed to resolve tag metadata", error);
    return new Map();
  }
}

async function PostContent({ slug }: { slug: string }) {
  const post = allPosts.find((p) => p.slug === slug && !p.draft);
  if (!post) notFound();
  const tagMetadataBySlug = await getChronicleTagMetadata(post.tags);

  return (
    <div className="-mx-2 md:mx-0">
      <article className="w-full max-w-none space-y-10 md:mx-auto md:max-w-3xl">
        <ArchiveReturnLink />
        <ContextDirectoryReturn
          directory="/theabbott/crates"
          label="Back to Crates"
        />
        <Card
          as="section"
          className="border-0 px-1 pb-6 pt-0 shadow-none md:px-8 md:pb-8 md:pt-0"
        >
          <PageIntro
            title={`${fmtDate(post.date)}: ${post.title}`}
            showProductionLink={false}
            actions={
              <ShareButton
                path={`/shaolin/${post.slug}`}
                canonical={post.canonical}
                title={post.title}
                description={post.summary}
              />
            }
          >
            <ChronicleContents
              sections={(post.passages as Passages | undefined)?.sections}
            />
            <ChronicleMdxRenderer
              publicChroniclePath={post.url}
              code={post.body.code}
              slug={post.slug}
              postDate={post.date}
              source={post.body.raw}
              tagMetadataBySlug={tagMetadataBySlug}
              identityContext={
                post.resolvedAlterEgo === "cardattack" ||
                post.resolvedAlterEgo === "theabbott" ||
                post.resolvedAlterEgo === "unclejimmy"
                  ? post.resolvedAlterEgo
                  : undefined
              }
            />
            <PageViewCounter path={post.url} />
            <ChronicleSignature
              title={post.title}
              date={post.date}
              summary={post.summary}
              tags={post.tags}
              tagMetadataBySlug={tagMetadataBySlug}
            />
            <ChroniclePrevNextNav slug={post.slug} />
          </PageIntro>
        </Card>

        <CommentsSection postSlug={post.slug} />

        <TcdbCardTrafficChart chronicleDate={post.date} />

        <SectionDivider />

        <ChroniclePostTailCards currentPost={post} posts={allPosts} />

        <SectionDivider />

        <footer className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <p className="text-[16px] md:text-[18px] text-muted-foreground">
            <FlowersInline>
              <a
                href="https://www.contentlayer.dev/"
                className="underline hover:no-underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                Contentlayer
              </a>
              {", "}
              <a
                href="https://tailwindcss.com/"
                className="underline hover:no-underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                Tailwind CSS
              </a>
              {" & "}
              <a
                href="https://nextjs.org/"
                className="underline hover:no-underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                Next.js
              </a>
            </FlowersInline>
          </p>
          <ArchiveReturnLink footer />
        </footer>
      </article>
    </div>
  );
}
