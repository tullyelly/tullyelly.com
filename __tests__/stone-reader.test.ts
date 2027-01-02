import { sql } from "@/lib/db";
import { readStone, stoneAddress } from "@/lib/stone-reader";
import { renderToStaticMarkup } from "react-dom/server";
import type { DestinationSources } from "@/lib/stone-destination";
let mockSources: DestinationSources | undefined;
import StonePage, { metadata } from "@/app/s/[code]/page";
jest.mock("@/lib/stone-reader", () => ({
  ...jest.requireActual("@/lib/stone-reader"),
  readStone: (key: string, input?: DestinationSources) =>
    jest
      .requireActual("@/lib/stone-reader")
      .readStone(key, input ?? mockSources),
}));
jest.mock("server-only", () => ({}));
jest.mock("@/lib/db", () => ({ sql: jest.fn() }));
jest.mock("@/lib/images/optimus-image-metadata", () => ({
  getOptimusImageMetadata: (src: string) =>
    src === "/images/optimus/demo.webp"
      ? { width: 200, height: 300 }
      : undefined,
}));
const query = jest.mocked(sql);
const code = "a".repeat(32);
const gift = {
  status: "unlisted",
  title: "Canary",
  serial: "X001",
  recipient_label: "Guest",
  date_label: "2026-12-18",
  dedication: "Sample",
  image_path: "/images/optimus/demo.webp",
  image_alt: "Gold",
  target_kind: "trade",
  target_ref: { id: "1152101" },
  actor: "private",
  repair_history: ["internal"],
};
const sources = { posts: [], publicPath: async (path: string) => path };
beforeEach(() => {
  query.mockReset();
});
test("inactive route and invalid codes never access a database", async () => {
  expect(stoneAddress(code)).toBe("https://www.tullyelly.com/s/" + code);
  expect(await readStone(code)).toEqual({ state: "missing" });
  expect(await readStone("../a", sources)).toEqual({ state: "missing" });
  expect(query).not.toHaveBeenCalled();
  expect(metadata.robots).toMatchObject({ index: false });
  expect(JSON.stringify(metadata)).not.toMatch(/Canary|Guest|X001/);
});
test("signed-out route renders only the intended projection and forgets it on retirement", async () => {
  mockSources = sources;
  const request = async () =>
    renderToStaticMarkup(
      await StonePage({ params: Promise.resolve({ code }) }),
    );
  try {
    query
      .mockResolvedValueOnce([gift])
      .mockResolvedValueOnce([{ ...gift, status: "retired" }]);
    const html = await request();
    expect(html).toContain("Canary");
    expect(html).toContain("/cardattack/tcdb-trades/1152101");
    expect(html).not.toMatch(/internal|target_ref|repair_history|abcdef01/);
    expect(html).not.toContain(code);
    const retired = await request();
    expect(retired).toContain("retired");
    expect(retired).not.toMatch(/Canary|Guest|X001|1152101/);
  } finally {
    mockSources = undefined;
  }
});
test("unknown and draft are indistinguishable, outages and retirement are neutral", async () => {
  query
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([{ ...gift, status: "draft" }])
    .mockResolvedValueOnce([{ ...gift, status: "retired" }])
    .mockRejectedValueOnce(Error(code));
  for (const state of ["missing", "missing", "retired", "outage"])
    expect(await readStone(code, sources)).toEqual({ state });
});
test("signed out projection binds one code and holds withdrawn targets until the same identity resolves again", async () => {
  query.mockResolvedValue([gift]);
  const blocked = await readStone(code, {
    ...sources,
    publicPath: async () => "/unrelated",
  });
  expect(blocked).toMatchObject({
    state: "ready",
    destination: { status: "unavailable" },
    card: { artwork: { width: 200 }, certificate: { serial: "X001" } },
  });
  const result = await readStone(code, sources);
  expect(query.mock.calls[0].slice(1)).toEqual([code]);
  expect(result).toMatchObject({
    state: "ready",
    destination: { href: "/cardattack/tcdb-trades/1152101" },
    card: { certificate: { serial: "X001" } },
  });
  expect(JSON.stringify(result)).not.toMatch(
    /internal|private|target_ref|target_kind/,
  );
});
test("no card or visibility cache and missing image does not block the story", async () => {
  query
    .mockResolvedValueOnce([
      { ...gift, status: "public", image_path: "https://outside.invalid" },
    ])
    .mockResolvedValueOnce([{ ...gift, serial: "X002", title: "Other" }])
    .mockResolvedValueOnce([{ status: "retired" }]);
  const [a, b] = await Promise.all([
    readStone(code, sources),
    readStone("b".repeat(32), sources),
  ]);
  expect(a).toMatchObject({
    card: { artwork: undefined },
    destination: { status: "ready" },
  });
  expect(JSON.stringify(b)).not.toMatch(/Canary|X001/);
  expect(await readStone(code, sources)).toEqual({ state: "retired" });
});
