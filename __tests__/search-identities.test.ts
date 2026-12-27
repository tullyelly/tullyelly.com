jest.mock("server-only", () => ({}));
jest.mock("contentlayer/generated", () => ({ allPosts: [] }));
jest.mock("@/lib/db", () => ({ sql: jest.fn() }));
jest.mock("@/lib/env", () => ({ isNextBuild: () => false }));
import { sql } from "@/lib/db";
import { collectIdentities, rankIdentities } from "@/lib/search/identities";
import { verifyProfiles } from "@/lib/search/identity-routes";
const row = {
  slug: "freak",
  displayName: "Giannis Antetokounmpo",
  isClickable: true,
  hrefKind: "homie" as const,
  href: "/cardattack/homies/freak",
  meta: {
    identity: { kind: "person", contexts: { cardattack: { role: "homie" } } },
  },
};
const menu = new Set(["/cardattack/homies", "/shaolin/tags"]);
const post = {
  slug: "one",
  tags: ["freak", "alternate", "freak"],
  personTagUsages: [{ tag: "alternate", displayName: "Greek Freak" }],
};
test("published usages and reviewed aliases share one archive", () => {
  const result = collectIdentities(
    [post, post, { ...post, slug: "draft", draft: true }],
    new Map([["alternate", "freak"]]),
    new Map([
      ["freak", row],
      ["alternate", { ...row, slug: "alternate" }],
    ]),
    menu,
  );
  expect(result).toEqual([
    expect.objectContaining({
      profile: row.href,
      archive: "/shaolin/tags/freak",
      count: 1,
      terms: expect.arrayContaining(["alternate", "Greek Freak"]),
    }),
  ]);
});
test("visibility and stale profiles fail closed independently", async () => {
  const data = new Map([["freak", row]]);
  expect(collectIdentities([post], new Map(), data, new Set())).toEqual([]);
  const matches = collectIdentities([post], new Map(), data, menu);
  jest.mocked(sql).mockResolvedValue([]);
  expect(await verifyProfiles(matches)).toEqual([
    expect.objectContaining({ profile: undefined, count: 1 }),
  ]);
  expect(
    await verifyProfiles(collectIdentities([], new Map(), data, menu)),
  ).toEqual([]);
});

test("exact names and nicknames beat prefixes without merging homonyms", () => {
  const player = {
    slug: "freak",
    context: "Homie",
    name: "Giannis Antetokounmpo",
    terms: ["Giannis", "Greek Freak", "Greek Freak"],
  };
  const squad = {
    slug: "lovefest",
    context: "Squad",
    name: "Giannis Lovefest",
    terms: [],
  };
  const other = { ...player, slug: "another", terms: [] };
  const matches = [squad, player, other];
  expect(rankIdentities(matches, "  GIANNIS ")).toEqual([player, other, squad]);
  expect(rankIdentities(matches, "giannis-lovefest")).toEqual([squad]);
  expect(rankIdentities(matches, "GREEK   freak")).toEqual([player]);
  expect(rankIdentities(matches, "doom vomitspit")).toEqual([]);
  expect(rankIdentities(matches, "gi")).toEqual([]);
});

test("one route read covers all candidates, keeping only confirmed destinations", async () => {
  jest
    .mocked(sql)
    .mockClear()
    .mockResolvedValue([{ href: row.href }]);
  const matches = Array.from({ length: 60 }, (_, i) => ({
    slug: i ? "team-" + i : "freak",
    name: "Example",
    context: "CardAttack",
    terms: [],
    profile: i ? "/cardattack/clans/team-" + i : row.href,
  }));
  expect(await verifyProfiles(matches)).toEqual([matches[0]]);
  expect(sql).toHaveBeenCalledTimes(1);
});
test("disabled and arbitrary links never become profiles", () => {
  for (const href of [
    "https://example.org",
    "/admin",
    "//example.org",
    "/cardattack/homies/other",
  ]) {
    const data = new Map([["freak", { ...row, href }]]);
    expect(collectIdentities([post], new Map(), data, menu)[0]).toMatchObject({
      archive: "/shaolin/tags/freak",
      profile: undefined,
    });
  }
  expect(
    collectIdentities(
      [post],
      new Map(),
      new Map([["freak", { ...row, isClickable: false }]]),
      menu,
    ),
  ).toEqual([]);
});

test("dotted tags retain their own archive when the profile points elsewhere", () => {
  const slug = "a.b";
  const data = new Map([
    [slug, { ...row, slug, href: "/cardattack/homies/a-b" }],
  ]);
  const posts = [{ slug: "example", tags: [slug] }];
  expect(collectIdentities(posts, new Map(), data, menu)).toEqual([
    expect.objectContaining({
      archive: "/shaolin/tags/a.b",
      profile: undefined,
    }),
  ]);
  expect(
    collectIdentities(posts, new Map(), data, new Set(["/shaolin/tags"])),
  ).toEqual([]);
});
