jest.mock("server-only", () => ({}));
jest.mock("@/lib/identity-server", () => ({
  listIdentityGroups: jest.fn(async () => [
    { slug: "bucks" },
    { slug: "hidden" },
    { slug: "freak" },
  ]),
  listGroupMembers: jest.fn(async () => []),
}));
jest.mock("@/lib/collection-motivations", () => ({
  listCollectionInspirations: jest.fn(async () => [
    { person: { slug: "lulu" }, reasons: [{ explanation: "Favorite player" }] },
  ]),
  listCollectionsInspiredBy: jest.fn(async () => []),
}));
import { connectedStories } from "@/lib/search/connections";
import { writingEvidence } from "@/lib/search/identities";
import { listIdentityGroups } from "@/lib/identity-server";
const people = ["freak", "bucks", "lulu"].map((slug) => ({
  name: slug,
  slug,
  archive: "/" + slug,
  terms: [],
  context: "public",
}));
const story = (tag: string) => ({
  type: "chronicle" as const,
  href: "/shaolin/" + tag,
  title: tag,
  description: "",
  keywords: [],
  tags: [tag],
});
test("only direct public edges contribute and a story cannot appear twice", async () => {
  const results = await connectedStories(
    people[0],
    people,
    [
      story("bucks"),
      story("bucks"),
      story("freak"),
      story("hidden"),
      story("lulu"),
      { ...story("seen"), tags: ["bucks"] },
    ],
    new Map(),
    new Set(["/shaolin/seen"]),
  );
  expect(results.map((r) => r.title)).toEqual(["bucks", "lulu"]);
  expect(results[0].reason).toContain("Via bucks");
  expect(results[1].reason).toContain("Favorite player");
  expect(results.every((r) => !r.passages)).toBe(true);
  expect(listIdentityGroups).toHaveBeenCalledTimes(1);
});
test("a written label requires usage evidence for that identity", () => {
  const subject = {
    ...people[0],
    aliases: ["greek freak"],
    written: new Map([
      ["our boi", new Set(["manager"])],
      ["greek freak", new Set(["other"])],
    ]),
  };
  expect(writingEvidence(subject, "our boi")).toEqual(new Set(["manager"]));
  expect(writingEvidence(people[1], "our boi")).toBeUndefined();
  expect(writingEvidence(subject, "greek freak")).toBeUndefined();
});
