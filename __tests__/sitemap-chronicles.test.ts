/** @jest-environment node */
import { getPublishedPosts } from "@/lib/blog";
import sitemap, { dynamic } from "@/app/sitemap";
import robots from "@/app/robots";
import { getScrollsPage } from "@/lib/scrolls";

jest.mock("@/lib/blog", () => {
  const actual = jest.requireActual<typeof import("@/lib/blog")>("@/lib/blog");
  return { ...actual, getPublishedPosts: jest.fn(actual.getPublishedPosts) };
});
jest.mock("@/lib/scrolls", () => ({ getScrollsPage: jest.fn() }));
jest.mock("contentlayer/generated", () => ({
  allPosts: [
    { slug: "published", date: "2026-12-06", draft: false },
    { slug: "hidden", date: "2026-12-07", draft: true },
    { slug: "published" },
    { slug: "Café & Co" },
    { slug: ".." },
    { slug: "nested/path" },
    { slug: "alias", canonical: "/shaolin/published" },
    { slug: "external", canonical: "https://example.com/story" },
    { slug: "original", canonical: "https://tullyelly.com/shaolin/original" },
  ],
}));
const read = jest.mocked(getScrollsPage);
const origin = "https://www.tullyelly.com";
beforeEach(() => {
  read.mockReset();
});
afterEach(() => {
  jest.restoreAllMocks();
});

test("served sitemap includes only canonical public entrances and published writing", async () => {
  read.mockImplementation(async () => ({
    items: [],
    page: { total: 0, offset: 0, limit: 200, sort: "semver:desc" },
  }));
  const entries = await sitemap();
  const paths = entries.map(({ url }) => new URL(url).pathname);
  expect(
    entries.every(
      ({ url, lastModified }) =>
        url.startsWith(origin + "/") && !/[?#]/.test(url) && !lastModified,
    ),
  ).toBe(true);
  expect(new Set(paths).size).toBe(entries.length);
  expect(paths).toEqual(
    expect.arrayContaining([
      "/",
      "/mark2",
      "/cardattack",
      "/theabbott",
      "/unclejimmy",
      "/tullyelly",
      "/shaolin",
      "/shaolin/published",
      "/shaolin/original",
      "/shaolin/Caf%C3%A9%20%26%20Co",
      "/theabbott/roadwork-rappin",
      "/cardattack/homies",
      "/theabbott/crates",
      "/mark2/shaolin-scrolls",
    ]),
  );
  for (const path of [
    "/search",
    "/login",
    "/profile",
    "/mark2/admin",
    "/shaolin/hidden",
    "/shaolin/alias",
    "/shaolin/external",
    "/cardattack/tcdb-trade",
    "/unclejimmy/fam/bonnibel",
    "/shaolin/tags/alias",
  ])
    expect(paths).not.toContain(path);
  expect(robots()).toMatchObject({
    host: origin,
    sitemap: origin + "/sitemap.xml",
  });
  expect(read).toHaveBeenCalledTimes(1);
});

test("production build never invokes the Scrolls reader", async () => {
  jest.replaceProperty(process, "env", {
    ...process.env,
    NEXT_PHASE: "phase-production-build",
  });
  expect(dynamic).toBe("force-dynamic");
  expect(await sitemap()).toContainEqual({
    url: origin + "/shaolin/published",
  });
  expect(read).not.toHaveBeenCalled();
});

test("keeps validated Scrolls through a later outage", async () => {
  const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  read
    .mockResolvedValueOnce({
      items: [
        { id: "7", status: "released" },
        { id: "7", status: "released" },
        { id: "0", status: "released" },
        { id: "8", status: "private" },
        { id: "../x", status: "released" },
        { id: "9", status: "planned" },
      ],
      page: { total: 7 },
    } as Awaited<ReturnType<typeof getScrollsPage>>)
    .mockRejectedValueOnce(new Error("offline"));
  expect(
    (await sitemap()).filter((e) => e.url.includes("/shaolin-scrolls/")),
  ).toEqual(
    ["7", "9"].map((id) => ({ url: origin + "/mark2/shaolin-scrolls/" + id })),
  );
  expect(read).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 6 }));
  expect(warn).toHaveBeenCalled();
});

test("static entrances remain with no posts and unavailable Scrolls", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
  read.mockRejectedValue(new Error("offline"));
  jest.mocked(getPublishedPosts).mockReturnValueOnce([]);

  const entries = await sitemap();
  expect(entries).toHaveLength(42);
  expect(entries).toContainEqual({ url: origin + "/" });
});
