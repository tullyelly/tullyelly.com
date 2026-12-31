import type { ComponentProps } from "react";
import IdentityDetailPage from "@/components/identity/IdentityDetailPage";
import { render, screen } from "@testing-library/react";
import FamPage, { generateMetadata } from "@/app/unclejimmy/fam/[slug]/page";
import Bonnibel from "@/app/unclejimmy/squad/bonnibel/page";
import Jeff from "@/app/unclejimmy/squad/jeff-meff/page";

jest.mock("server-only", () => ({}));
jest.mock("@/lib/identity-chronicles", () => ({
  getIdentityTaggedPosts: async () => [],
}));
jest.mock("@/lib/identity-server", () => ({
  getIdentityBySlug: async (slug: string) => ({
    slug,
    displayName: slug,
    metadata: { kind: "person", contexts: {} },
  }),
  listIdentityAncestorGroups: async () => [],
}));
jest.mock("@/components/identity/CollectionRelationships", () => () => null);
jest.mock(
  "@/components/unclejimmy/VolleyballTournamentDirectory",
  () =>
    function VolleyballFixture() {
      return <p>Volleyball</p>;
    },
);
jest.mock("@/components/unclejimmy/SquadMemberPosts", () => () => null);
jest.mock("@/components/unclejimmy/RedditEmbed", () => () => null);

describe("reading from Fam", () => {
  it.each([
    ["jeff-meff", Jeff, "act-iv-noahkopia", "Chromakopia"],
    ["bonnibel", Bonnibel, "act-vii-transformer", "Live From the Garden"],
  ] as const)(
    "renders one native scene and a fallback permalink for %s",
    async (slug, Profile, id, title) => {
      const params = Promise.resolve({ slug });
      expect((await FamPage({ params })).type).toBe(Profile);
      const { container } = render(await Profile());
      expect(
        container.querySelectorAll('a[href^="/unclejimmy/lost"]'),
      ).toHaveLength(1);
      expect(
        screen.getByRole("link", { name: /lost\. · Act/ }),
      ).toHaveAttribute("href", "/unclejimmy/lost#" + id);
      expect(screen.getByRole("link", { name: title })).toHaveAttribute(
        "href",
        expect.stringContaining("https://www.reddit.com/r/"),
      );
      expect(container.innerHTML).not.toMatch(/docs\.google|iframe|Stay tuned/);
      expect(
        container.querySelector("#family-collections"),
      ).toBeInTheDocument();
      expect(container.querySelector("#family-chronicles")).toBeInTheDocument();
      if (slug === "jeff-meff") {
        expect(screen.getByText("Volleyball")).toBeVisible();
        expect(screen.getByAltText(/at the concert/)).toBeVisible();
      }
      expect((await generateMetadata({ params })).alternates?.canonical).toBe(
        "https://www.tullyelly.com/unclejimmy/fam/" + slug,
      );
    },
  );
});

it.each([
  ["lulu", "#act-vi-lululemon"],
  ["eeeeeeeemma", "#act-v-rent-free"],
  ["nikkigirl", ""],
  ["unrelated", null],
])("scopes the shared Fam link and return path for %s", async (slug, hash) => {
  const params = Promise.resolve({ slug: slug! });
  const returnTo = "/unclejimmy/fam?q=lulu";
  window.history.replaceState(
    {},
    "",
    "/unclejimmy/fam/" + slug + "?returnTo=" + encodeURIComponent(returnTo),
  );
  const page = await FamPage({
    params,
    searchParams: Promise.resolve({ returnTo }),
  });
  expect(page.type).toBe(IdentityDetailPage);
  const { container } = render(
    await IdentityDetailPage(
      page.props as ComponentProps<typeof IdentityDetailPage>,
    ),
  );
  const links = container.querySelectorAll('a[href^="/unclejimmy/lost"]');
  expect(links).toHaveLength(hash === null ? 0 : 1);
  if (hash !== null)
    expect(links[0]).toHaveAttribute("href", "/unclejimmy/lost" + hash);
  expect(screen.getByRole("link", { name: "Back to Fam" })).toHaveAttribute(
    "href",
    returnTo,
  );
  expect((await generateMetadata({ params })).alternates?.canonical).toBe(
    "https://www.tullyelly.com/unclejimmy/fam/" + slug,
  );
  window.history.replaceState({}, "", "/");
});
