import { publicRecords } from "@/lib/search/records";
const mockSets = jest.fn();
jest.mock("@/lib/set-collector-content", () => ({
  listSetCollectorSummaryRows: () => mockSets(),
  getSetCollectorDetailHref: (s: string) => "/cardattack/set-collector/" + s,
}));
test("scope, unknown progress, zero and partial results", async () => {
  const failed = jest.fn();
  await publicRecords(new Set(), failed);
  expect(mockSets).not.toHaveBeenCalled();
  const visible = new Set(["/cardattack/set-collector"]);
  mockSets.mockResolvedValueOnce(
    [undefined, 0].map((cardsOwned, i) => ({
      cardsOwned,
      totalCards: 10,
      setName: "Upper Deck",
      releaseYear: 2001,
      setSlug: String(i),
    })),
  );
  expect(
    (await publicRecords(visible, failed)).map((r) => [r.title, r.description]),
  ).toEqual([
    ["2001 Upper Deck", "Progress unknown"],
    ["2001 Upper Deck", "0 of 10 cards"],
  ]);
  mockSets.mockRejectedValueOnce(new Error());
  expect(await publicRecords(visible, failed)).toEqual([]);
  expect(failed).toHaveBeenCalledTimes(1);
});
