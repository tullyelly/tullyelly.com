import { refineSearch } from "@/lib/search/refine";
const story = {
  id: "one",
  type: "chronicle" as const,
  href: "/story",
  title: "Mixed",
  reason: "Title",
  score: 10,
  keywords: [],
  description: "",
  date: "2025-12-31",
  personas: ["cardattack", "unclejimmy"],
};
const rows = [
  story,
  { ...story, id: "two", related: true, date: "2026-01-01" },
  { ...story, id: "three", date: undefined },
];
test("applies inclusive year boundaries and either represented persona once", () => {
  expect(
    refineSearch(rows, {
      from: "2025-12-31",
      to: "2026-01-01",
      ego: "unclejimmy",
    }).hits,
  ).toHaveLength(2);
  expect(
    refineSearch(rows, {
      from: "2026-01-01",
      ego: "cardattack",
      related: "only",
    }).hits.map((r) => r.id),
  ).toEqual(["two"]);
  expect(refineSearch(rows, { ego: "private" }).fields).toEqual({});
});
test("does not guess impossible dates or invert ranges", () => {
  expect(refineSearch(rows, { from: "2026-02-29" }).invalid).toBe(true);
  expect(
    refineSearch(rows, { from: "2026-01-01", to: "2025-12-31" }).hits,
  ).toEqual([]);
});
