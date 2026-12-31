import { explore, directories } from "@/lib/experiences/explore";
import { readExperiences } from "@/lib/experiences/reader";
jest.mock("server-only", () => ({}), { virtual: true });
const record = {
  type: "record" as const,
  title: "Shop",
  description: "Madison",
  category: "Card shop",
  href: "/cardattack/lcs/shop",
  keywords: [],
};
test("keeps date, reviewer, criterion and score on the same eligible opinion", async () => {
  const opinion = {
    id: "a",
    revision: 1,
    public: true,
    withdrawn: false,
    reviewerId: "owner",
    reviewer: "James",
    guest: false,
    consent: true,
    on: "2026-01-01",
    enteredAt: "2026-01-02T00:00:00Z",
    score: "9",
    answers: [{ criterion: "service", value: "positive" as const }],
  };
  const { items } = await readExperiences(
    async () => true,
    async () => [
      {
        id: "s",
        name: "Shop",
        public: true,
        collection: "lcs",
        href: record.href,
        stories: [],
        entries: [],
        criteria: ["service"],
        opinions: [
          opinion,
          { ...opinion, id: "b", score: "5", on: "2026-02-02" },
          {
            ...opinion,
            id: "c",
            guest: true,
            consent: false,
            reviewer: "Secret",
          },
          { ...opinion, id: "d", on: null, reviewer: "Unknown" },
        ],
      },
    ],
  );
  const filters = {
    criterion: "service",
    verdict: "positive",
    rating: "8",
    reviewer: "James",
    location: "Madison",
  };
  const results = explore([record], new Map(), items, filters);
  expect(results.results[0].history).toHaveLength(1);
  expect(JSON.stringify(items)).not.toMatch(/Secret|Unknown/);
  expect(
    explore([record], new Map(), items, { ...filters, from: "2026-02-01" })
      .total,
  ).toBe(0);
  expect(
    explore([record], new Map(), items, { ...filters, reviewer: "Secret" })
      .total,
  ).toBe(0);
});
test("all nine directories paginate deterministically without counting multiple links as visits", () => {
  const categories = Object.keys(directories);
  expect(categories).toHaveLength(9);
  const rows = Array.from({ length: 1320 }, (_, i) => ({
    ...record,
    category: categories[i % 9],
    href: "/" + i,
  }));
  const links = new Map([
    [
      "/1",
      [
        { title: "First", date: "2026-03-01", href: "/a" },
        { title: "Later", date: "2026-04-01", href: "/b" },
      ],
    ],
  ]);
  expect(explore(rows, links, [], { page: "999" })).toMatchObject({
    total: 1320,
    page: 66,
  });
  expect(explore(rows, links, [], { from: "2026-04-01" }).total).toBe(1);
  expect(explore([], links, [], {}).results).toEqual([]);
});
