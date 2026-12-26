import { indexSetChronicles } from "@/lib/set-chronicles";
test("only literal published appearances with trade evidence from the same section", () => {
  const slug = "upper-deck";
  const post = {
    url: "/post",
    title: "post",
    date: "2026-12-25",
    passages: {
      sections: [
        { ordinal: 1, persona: "cardattack" as const, trade: "880998" },
      ],
      mentions: [{ slug }, { slug, ordinal: 1 }, { slug, ordinal: 1 }],
    },
  };
  const find = indexSetChronicles([
    post,
    { ...post, draft: true, url: "/draft" },
  ]);
  expect(find("Upper Deck").map((s) => [s.url, s.trade])).toEqual([
    ["/post", undefined],
    ["/post#release-section-1", "880998"],
  ]);
  expect(find("missing")).toEqual([]);
});
