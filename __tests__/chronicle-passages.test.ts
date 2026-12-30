import { inferPassages, passageHref } from "@/lib/chronicle-passages";
import { createNextOriginalReleaseSection } from "@/lib/release-section-colours";
import { getReleaseSectionAnchorId } from "@/lib/release-section-anchor";

const set = {
  type: "mdxJsxTextElement",
  name: "SetCollector",
  attributes: [{ name: "set", value: " /Upper Deck/ " }],
};
const section = {
  type: "mdxJsxFlowElement",
  name: "ReleaseSection",
  attributes: [{ name: "alterEgo", value: "cardattack" }],
  children: [set, set],
};
test("ignores code and prose, retaining post-only and repeated literal occurrences", () => {
  expect(
    inferPassages({
      children: [
        { type: "code", value: "<ReleaseSection />" },
        { type: "text", value: "🧱 SetCollector" },
      ],
    }),
  ).toEqual({
    sections: [],
    mentions: [],
    search: [{ text: "🧱 SetCollector" }],
  });
  const { sections, mentions } = inferPassages({
    children: [set, section, section],
  });
  expect(mentions.map((m) => [m.slug, m.ordinal])).toEqual([
    ["upper-deck", undefined],
    ["upper-deck", 1],
    ["upper-deck", 2],
  ]);
  const next = createNextOriginalReleaseSection(2, "fixture");
  for (const s of sections)
    expect(passageHref("/post", s.ordinal)).toBe(
      "/post#" + getReleaseSectionAnchorId(next().sectionOrdinal),
    );
  expect(passageHref("/post")).toBe("/post");
});

test("indexes visible Unicode only and preserves repeated section evidence", () => {
  const visible = {
    ...section,
    children: [
      { type: "text", value: "Café 🧱" },
      { type: "inlineCode", value: "secret" },
      {
        type: "mdxJsxFlowElement",
        name: "div",
        attributes: [{ name: "hidden" }],
        children: [{ type: "text", value: "secret" }],
      },
    ],
  };
  expect(inferPassages({ children: [visible, visible] }).search).toEqual([
    { ordinal: 1, text: "Café 🧱" },
    { ordinal: 2, text: "Café 🧱" },
  ]);
});
test.each(["serve", "birthday/serve"])(
  "only explicit verified photo text in %s",
  (folder) => {
    const gallery = {
      type: "mdxJsxFlowElement",
      name: "FolderImageCarousel",
      attributes: [
        { name: "folder", value: folder },
        { name: "altPrefix", value: "hidden" },
        {
          name: "descriptions",
          value: JSON.stringify({
            "one.webp": { alt: "Jump serve", caption: "Deciding point" },
            "two.webp": { caption: "Not here" },
          }),
        },
      ],
    };
    const data = inferPassages(
      { children: [{ ...section, children: [gallery] }] },
      "birthday",
      [
        "/images/optimus/birthday/serve/one.webp",
        "/images/optimus/other/two.webp",
      ],
    );
    expect(data.search).toEqual([
      { ordinal: 1, text: "Jump serve" },
      { ordinal: 1, text: "Deciding point" },
    ]);
  },
);

test("indexes literal identity coordinates only in visible content", () => {
  const person = {
    type: "mdxJsxTextElement",
    name: "PersonTag",
    attributes: [
      { name: "tag", value: "freak" },
      { name: "displayName", value: "our boi" },
    ],
  };
  expect(
    inferPassages({
      children: [
        {
          ...section,
          children: [
            person,
            {
              ...person,
              attributes: [
                ...person.attributes,
                { name: "hidden", value: "true" },
              ],
            },
          ],
        },
      ],
    }).subjects,
  ).toEqual([{ slug: "freak", label: "our boi", ordinal: 1 }]);
});
