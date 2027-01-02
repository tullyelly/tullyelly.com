import {
  resolveStoneDestination as resolve,
  type DestinationSources,
} from "../lib/stone-destination";
const post = {
  slug: "the-lazer",
  draft: false,
  passages: {
    sections: [
      {
        ordinal: 2,
        persona: "cardattack" as const,
        sectionKey: "box-17-heisman",
      },
    ],
  },
};
const section = { kind: "section", key: "box-17-heisman" };
const scene = { kind: "lost", thread: "play", act: "act-iii-x-man" };
const trade = { kind: "trade", id: "1152101" };
const routes = [
  "/shaolin/the-lazer",
  "/unclejimmy/lost",
  "/cardattack/tcdb-trades/1152101",
  "/shaolin",
];
const sources: DestinationSources = {
  posts: [post],
  publicPath: async (path) => (routes.includes(path) ? path : null),
};
test.each([
  [section, "/shaolin/the-lazer#release-section-2"],
  [scene, "/unclejimmy/lost?thread=play#act-iii-x-man"],
  [trade, "/cardattack/tcdb-trades/1152101"],
  [{ kind: "page", path: "/shaolin" }, "/shaolin"],
] as const)(
  "resolve %j without inheriting sender state",
  async (input, href) => {
    for (const origin of [
      "http://localhost:3000",
      "https://preview.vercel.app",
      "https://www.tullyelly.com",
    ]) {
      const result = await resolve(input, sources);
      expect(result).toEqual({
        status: "ready",
        href,
        shareUrl: "https://www.tullyelly.com" + href,
      });
      if (result.status === "ready")
        expect(
          new URL(result.href, origin + "/?return=bad&utm_source=x").href,
        ).toBe(origin + href);
    }
  },
);
test.each([
  "https://evil.com",
  "//evil",
  "/s",
  "/s/code",
  "/api/write",
  "/admin",
  "/mark2/admin",
  "/private",
  "/drafts",
  "/shaolin#fake",
  "/shaolin?next=x",
  "/a/%252e%252e",
  "/a/../b",
  "/a%2fb",
  "/a\\b",
])("invalid page %s", async (path) => {
  expect(await resolve({ kind: "page", path }, sources)).toEqual({
    status: "invalid",
  });
});
test.each([
  { ...scene, thread: "photos" },
  { ...scene, act: "unknown" },
  { ...trade, id: "../1" },
  { ...trade, query: "a" },
  { ...section, key: "Bad" },
])("invalid destination %j", async (input) => {
  expect(await resolve(input, sources)).toEqual({ status: "invalid" });
});
test("fail closed on ambiguous, unavailable or redirected records", async () => {
  expect(await resolve(section, { ...sources, posts: [post, post] })).toEqual({
    status: "ambiguous",
  });
  for (const target of [
    { ...section, key: "missing" },
    { ...trade, id: "1" },
    { kind: "page", path: "/retired" },
  ])
    expect(await resolve(target, sources)).toEqual({ status: "unavailable" });
  for (const publicPath of [
    async () => null,
    async () => "/login",
    async () => {
      throw Error("private");
    },
  ])
    expect(await resolve(trade, { ...sources, publicPath })).toEqual({
      status: "unavailable",
    });
});
