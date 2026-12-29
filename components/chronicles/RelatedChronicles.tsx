import { ChroniclePreview } from "@/app/shaolin/_components/ChronicleListClient";

import type { Post } from "contentlayer/generated";
import { Card } from "@ui";

import {
  getRelatedChronicles,
  type RelatedChronicle,
} from "@/lib/related-chronicles";

type RelatedChroniclesProps = {
  currentPost: Post;
  posts: readonly Post[];
};

function reasonLabel(post: RelatedChronicle): string {
  const tags = post.reasons
    .filter((reason) => reason.type === "tag")
    .map((reason) => `#${reason.value}`);
  const persona = post.reasons.find((reason) => reason.type === "persona");
  return [...tags, ...(persona ? [`persona: ${persona.value}`] : [])].join(
    ", ",
  );
}

export function RelatedChronicles({
  currentPost,
  posts,
}: RelatedChroniclesProps) {
  const related = getRelatedChronicles(currentPost, posts);
  if (related.length === 0) return null;

  return (
    <Card as="section" aria-labelledby="related-chronicles-title">
      <h2 id="related-chronicles-title" className="text-xl font-semibold">
        Related Chronicles
      </h2>
      <ul className="mt-3 divide-y divide-border">
        {related.map((post) => (
          <li key={post.id} className="py-3 first:pt-0 last:pb-0">
            <ChroniclePreview
              row={{
                title: post.title,
                url: post.href,
                summary: post.summary,
                date: post.date,
                alterEgo: post.persona as import("@/lib/alterEgo").AlterEgo,
                infinityStone: posts.find((p) => p.slug === post.id)
                  ?.infinityStone,
              }}
            />{" "}
            <p className="mt-1 text-xs text-muted-foreground">
              Related by {reasonLabel(post)}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
