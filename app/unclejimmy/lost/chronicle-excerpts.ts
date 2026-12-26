import type { Post } from "contentlayer/generated";
import type { photos } from "./photos";

type Source = Pick<Post, "slug" | "title" | "date" | "url" | "draft"> & {
  body: Pick<Post["body"], "raw">;
};
export type ExcerptPhoto = keyof typeof photos | "nPlusJ";
type Block = string | { photo: ExcerptPhoto } | { rainbow: true };
export type ChronicleExcerpt = Omit<Source, "draft" | "body"> & {
  blocks: Block[];
};

// Paragraph openings, in reading order within each article. Keep the rest of
// the text in the Chronicle, including the writer's spelling and punctuation.
const selections: Record<string, Block[]> = {
  "mamas-big-ones": ["One of these days I'll get around"],
  "lulu-found-it": [
    "Remember when I mentioned",
    "When I finished the first",
    "I've already pre-written",
    "So there you have it. She saved me.",
    "Oh, and number two",
  ],
  bonnibel: [
    "Before we go, how about one more",
    { photo: "milwaukee" },
    "Happy birthday young lady.",
  ],
  water: [
    '<PersonTag tag="bonnibel" /> stopped over',
    { photo: "transformer" },
    "She's the first one",
  ],
  "jeff-meff": [
    "We started our travel day",
    "A few hours later, it was time",
    { photo: "record" },
    "He doesn't have this one",
  ],
  "blank-canvas": [
    "I didn't quite get to sharing",
    { photo: "noahkopia" },
    "My weird years long art project",
  ],
  "this-is-gay": [
    "Let's get back to the gay of it all.",
    { rainbow: true },
    "Next, let's talk about random structure.",
    "Because of this, the first hashtag",
    "Random structure.",
    "Lastly, let's talk about any pages",
  ],
  "rip-biggie-smalls": [
    "On her birthday, I don't wish her",
    "By chirping about dead people.",
    { photo: "palette" },
    "That's just the pics of the supplies",
    "These are the bits leading up",
    { photo: "nPlusJ" },
    'The <PersonTag displayName="love of my life"',
    "Here is me paying it forward",
    "N+J",
  ],
  "strange-fruit": ["That said, it's", "Can I just say this though?"],
  lululemon: [
    'I love you <PersonTag tag="lulu"',
    { photo: "lululemon" },
    'Well, if <PersonTag tag="lulu"',
  ],
  hunter: [
    "Point being, early in the creation",
    "I don't think it's exaggeration",
    "She healed me.",
  ],
  sturtevant: [
    "Let's end the night with",
    { photo: "rentFree" },
    "There's a whole story here",
    "That's another project",
  ],
};

export const chronicleSlugs = Object.keys(selections);

export function selectExcerpts(posts: readonly Source[]): ChronicleExcerpt[] {
  const published = new Map(
    posts.filter((post) => !post.draft).map((post) => [post.slug, post]),
  );
  const entries: ChronicleExcerpt[] = [];
  for (const slug of chronicleSlugs) {
    const post = published.get(slug);
    if (!post) continue;
    const paragraphs = post.body.raw
      .replace(/<\/?ReleaseSection\b[^>]*>/g, "\n\n")
      .split(/\n\s*\n/)
      .map((text) => text.trim().replace(/\s+/g, " "));
    const blocks = selections[slug].flatMap<Block>((selection) => {
      if (typeof selection !== "string") return [selection];
      const paragraph = paragraphs.find((text) => text.startsWith(selection));
      return paragraph ? [paragraph] : [];
    });
    // Contentlayer stores the Chronicle's Chicago midnight as 05:00 or 06:00 UTC.
    entries.push({
      slug,
      title: post.title,
      date: post.date.slice(0, 10),
      url: post.url,
      blocks,
    });
  }
  return entries.sort((a, b) => a.date.localeCompare(b.date));
}
