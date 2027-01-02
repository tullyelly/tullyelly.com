jest.mock("server-only", () => ({}));
jest.mock("contentlayer/generated", () => ({
  allPosts: [
    { slug: "lost", title: "Lost", summary: "Story" },
    {
      slug: "alternate",
      title: "Second",
      summary: "Story",
      canonical: "https://example.org/Mixed?edition=1",
    },
    { slug: "hidden", title: "Private", draft: true },
  ],
}));
jest.mock("@/components/chronicles/ChronicleMdxRenderer", () => ({}));
jest.mock("@/components/chronicles/CommentsSection", () => ({}));
jest.mock("@/lib/authz", () => ({}));
import { metadata as home } from "@/app/page";
import { generateMetadata as story } from "@/app/shaolin/[slug]/page";
import { generateMetadata as homies } from "@/app/cardattack/homies/page";

it("advertises the production homepage and published Chronicle regardless of list context", async () => {
  expect(home.alternates.canonical).toBe("https://www.tullyelly.com/");
  const context = {
    params: Promise.resolve({ slug: "lost" }),
    searchParams: Promise.resolve({ returnTo: "/shaolin?q=private" }),
  };
  expect((await story(context)).alternates?.canonical).toBe(
    "https://www.tullyelly.com/shaolin/lost",
  );
  expect(
    (await story({ params: Promise.resolve({ slug: "alternate" }) })).alternates
      ?.canonical,
  ).toBe("https://example.org/Mixed?edition=1");
});
it.each(["hidden", "missing"])(
  "does not promote %s Chronicles",
  async (slug) => {
    expect(await story({ params: Promise.resolve({ slug }) })).toMatchObject({
      title: "tullyelly",
      robots: { index: false, follow: false },
    });
  },
);
it("keeps the real Homies canonical clean", async () => {
  const params = { q: "A&B", page: "3", sort: "name", returnTo: "private" };
  expect(
    (await homies({ searchParams: Promise.resolve(params) })).alternates
      ?.canonical,
  ).toBe("https://www.tullyelly.com/cardattack/homies");
});
