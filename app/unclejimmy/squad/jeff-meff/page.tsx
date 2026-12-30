import { SectionLinks } from "@/components/layout/PageSections";
import FamLink from "@/app/unclejimmy/lost/FamLink";
import CollectionRelationships from "@/components/identity/CollectionRelationships";
import DataPageShell from "@/components/layout/DataPageShell";
import PageIntro from "@/components/layout/PageIntro";
import DirectoryReturnLink from "@/components/directory/DirectoryReturnLink";
import Image from "next/image";

import { SectionDivider } from "@/components/SectionDivider";
import RedditEmbed from "@/components/unclejimmy/RedditEmbed";
import SquadMemberPosts from "@/components/unclejimmy/SquadMemberPosts";
import VolleyballTournamentDirectory from "@/components/unclejimmy/VolleyballTournamentDirectory";
import { getIdentityTaggedPosts } from "@/lib/identity-chronicles";
import { canonicalUrl } from "@/lib/share/canonicalUrl";
import {
  SHARED_OPEN_GRAPH_FIELDS,
  SHARED_TWITTER_FIELDS,
} from "@/lib/seo/constants";

const pageTitle = "jeff meff | 🎙unclejimmy squad";
const pageDescription =
  "jeff meff keeps the 🎙unclejimmy squad energy loud and fun; this page tracks his lost series notes and recent chronicles.";

export const metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: { canonical: canonicalUrl("unclejimmy/squad/jeff-meff") },
  openGraph: {
    ...SHARED_OPEN_GRAPH_FIELDS,
    title: pageTitle,
    description: pageDescription,
    url: "/unclejimmy/squad/jeff-meff",
    type: "website",
  },
  twitter: {
    ...SHARED_TWITTER_FIELDS,
    title: pageTitle,
    description: pageDescription,
  },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function UncleJimmySquadJeffMeffPage() {
  const taggedPosts = await getIdentityTaggedPosts(["jeff-meff"]);

  return (
    <DataPageShell width="wide">
      <div className="space-y-8">
        <PageIntro
          compactProductionLink
          className="pt-2 md:pt-3 space-y-1"
          eyebrow="unclejimmy · Fam"
          title="jeff meff"
        />
        <p className="text-[16px] md:text-[18px] text-muted-foreground">
          <i>jeff meff</i> is the next dedicated page in 🎙<i>unclejimmy</i>
          &rsquo;s squad. He's the greatest teammate, always sporting a smile,
          might lose an occasional phone or two, and most importantly, our #1
          living his best life guy.
        </p>
        <p className="text-[16px] md:text-[18px] text-muted-foreground">
          I hope to keep evolving his page as we grow together. Scroll through
          for the latest and greatest.
        </p>
        <p>
          <DirectoryReturnLink
            directory="/unclejimmy/squad"
            alternatives={["/unclejimmy/fam"]}
            className="text-[16px] md:text-[18px] underline hover:no-underline"
          >
            ← Back to directory
          </DirectoryReturnLink>
        </p>
      </div>
      <SectionDivider className="my-6" />
      <VolleyballTournamentDirectory />
      <SectionDivider className="my-6" />
      <SectionLinks
        sections={[
          { id: "family-story", title: "Personal story" },
          { id: "family-collections", title: "Collections" },
          { id: "family-chronicles", title: "Chronicles" },
        ]}
      />
      <section
        id="family-story"
        aria-label="Personal story"
        className="min-w-0 space-y-4"
      >
        <h2 className="text-xl md:text-2xl font-semibold leading-snug">
          lost series
        </h2>
        <p className="text-[16px] md:text-[18px] text-muted-foreground">
          For xmas 2024, I made a special series of paintings for the kiddos,
          titled <i>lost</i>, and we&rsquo;re going to share some content around{" "}
          <i>jeff meff</i>
          &rsquo;s painting next. Let&rsquo;s start with the OG reddit post,{" "}
          <a
            href="https://www.reddit.com/r/tylerthecreator/comments/1hla7n7/chromakopia/"
            className="link-blue"
          >
            Chromakopia
          </a>
          .
        </p>
        <div className="rounded-lg border border-border bg-white p-2 shadow-sm">
          <RedditEmbed
            permalink="/r/tylerthecreator/comments/1hla7n7/chromakopia/"
            subreddit="tylerthecreator"
            height={740}
          />
        </div>
        <p className="text-[16px] md:text-[18px] text-muted-foreground">
          If you have a reddit account, be sure to upvote and comment on the
          original post to show some love! If you don&rsquo;t have a reddit
          account, create a burner at least. 😉
        </p>
        <p className="text-[16px] md:text-[18px] text-muted-foreground">
          I wrote this part of the Christmas 2024 dramedy in third person
          because <i>eeeeeeeemma</i> performed it. <FamLink slug="jeff-meff" />
        </p>
        <p className="text-[16px] md:text-[18px] text-muted-foreground">
          Here's us at the concert a few months later!
        </p>
        <Image
          src="/images/optimus/unclejimmy/squad/jeff-meff/chromakopia.webp"
          alt="jeff meff, bonnibel and unclejimmy at the concert"
          width={1280}
          height={964}
          className="w-full rounded-lg border border-border shadow-sm"
        />
      </section>
      <SectionDivider className="my-6" />
      <div id="family-collections" className="scroll-mt-24">
        <CollectionRelationships
          slug="jeff-meff"
          displayName="jeff meff"
          mode="person"
        />
      </div>
      <div id="family-chronicles" className="scroll-mt-24">
        <SquadMemberPosts tag="jeff-meff" posts={taggedPosts} />
      </div>
    </DataPageShell>
  );
}
