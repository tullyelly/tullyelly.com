/** @jest-environment node */
import { GET } from "@/app/shaolin/feed.xml/route";
jest.mock("contentlayer/generated", () => ({
  allPosts: [
    ...Array.from({ length: 25 }, (_, i) => ({
      slug: `post-${i}`,
      title: `Title & <${i}>`,
      summary: 'Summary "quoted" & <text>',
      date: `2026-12-${String(i + 1).padStart(2, "0")}`,
      draft: false,
    })),
    { slug: "draft", date: "2026-12-30", draft: true },
  ],
}));

test("RSS route serves twenty newest published items with escaped metadata and stable public URLs", async () => {
  const response = GET();
  expect(response.headers.get("content-type")).toBe(
    "application/rss+xml; charset=utf-8",
  );
  const text = await response.text();
  const { JSDOM } = require("jsdom") as {
    JSDOM: new (
      text: string,
      options: { contentType: string },
    ) => { window: { document: Document } };
  };
  const document = new JSDOM(text, { contentType: "text/xml" }).window.document;
  expect(document.querySelector("parsererror")).toBeNull();
  const items = [...document.querySelectorAll("item")];
  expect(items).toHaveLength(20);
  expect(items[0].querySelector("title")?.textContent).toBe("Title & <24>");
  expect(items[0].querySelector("description")?.textContent).toBe(
    'Summary "quoted" & <text>',
  );
  expect(items[0].querySelector("link")?.textContent).toBe(
    "https://tullyelly.com/shaolin/post-24",
  );
  expect(items[0].querySelector("guid")?.textContent).toBe(
    "https://tullyelly.com/shaolin/post-24",
  );
  expect(items[0].querySelector("pubDate")?.textContent).toBe(
    "Fri, 25 Dec 2026 00:00:00 GMT",
  );
  expect(items[19].querySelector("link")?.textContent).toBe(
    "https://tullyelly.com/shaolin/post-5",
  );
  expect(text).not.toContain("/shaolin/draft");
});
