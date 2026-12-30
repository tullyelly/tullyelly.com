import { jointStories, subjectParts } from "@/lib/search/subjects";
import type { SiteSearchDocument } from "@/lib/search/site-search";
const subjects = [
  {
    slug: "freak",
    name: "Giannis Antetokounmpo",
    terms: ["giannis", "freak", "greek freak", "our boi"],
    context: "Homie",
    archive: "/a",
  },
  {
    slug: "bucks-n-six",
    name: "Milwaukee Bucks",
    terms: ["bucks-n-six", "our boi"],
    context: "Clan",
    archive: "/b",
  },
  {
    slug: "lovefest",
    name: "Giannis Lovefest",
    terms: ["lovefest"],
    context: "Squad",
    archive: "/c",
  },
];
const doc: SiteSearchDocument = {
  type: "chronicle",
  href: "/shaolin/story",
  title: "story",
  description: "",
  keywords: [],
  tags: ["freak", "bucks-n-six"],
};
const set: SiteSearchDocument = {
  ...doc,
  type: "record",
  category: "Card set",
  href: "/cardattack/set-collector/2001",
  title: "2001 Upper Deck",
};
const resolve = (q: string) => subjectParts(q, subjects, [set]);
test("preserves exact phrases and leaves genuinely shared labels unresolved", () => {
  expect(resolve("Giannis Lovefest")).toHaveLength(1);
  expect(resolve("Greek Freak")[0].choices[0].id).toBe("freak");
  expect(resolve("our boi")[0].choices).toHaveLength(2);
  expect(
    jointStories(resolve("Greek Freak freak"), [doc], new Map())?.selected,
  ).toHaveLength(1);
});
test.each([
  "Greek Freak Bucks",
  "Bucks Greek Freak",
  "Giannis Bucks",
  "Bucks Giannis",
])("requires both tags and only jumps to common sections for %s", (q) => {
  const parts = resolve(q);
  expect(
    jointStories(parts, [{ ...doc, tags: ["freak"] }], new Map())?.results,
  ).toEqual([]);
  for (const ordinal of [1, 2]) {
    const source = {
      sections: [1, 2].map((n) => ({
        ordinal: n,
        persona: "cardattack" as const,
      })),
      mentions: [],
      subjects: [
        { slug: "freak", ordinal: 1 },
        { slug: "bucks-n-six", ordinal },
      ],
    };
    const hit = jointStories(parts, [{ ...doc, source }], new Map())
      ?.results[0];
    expect(hit?.passages).toHaveLength(ordinal === 1 ? 1 : 0);
    expect(hit?.reason).toContain(
      ordinal === 1 ? "Same section" : "Different sections",
    );
  }
});
test("set intersections require the authorized reference path", () => {
  const parts = resolve("Greek Freak 2001 Upper Deck");
  const source = {
    sections: [],
    mentions: [],
    search: [{ text: set.title, recordPath: set.href }],
  };
  expect(
    jointStories(parts, [doc, { ...doc, source }], new Map())?.results,
  ).toHaveLength(1);
});
