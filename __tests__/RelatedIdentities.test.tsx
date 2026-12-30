import { render, screen, fireEvent } from "@testing-library/react";
import RelatedIdentities from "@/components/identity/RelatedIdentities";
import { TagMetadataProvider } from "@/components/tags/TagLink";
it("deduplicates group members, preserves disabled tags and exposes the full roster", () => {
  const members = Array.from({ length: 10 }, (_, id) => ({
    id,
    displayName: "Artist " + id,
    slug: "artist-" + id,
    metadata: {
      kind: "group" as const,
      contexts: { theabbott: { href: "/theabbott/clans/" + id } },
    },
    href: null,
    meta: {},
  }));
  render(
    <TagMetadataProvider
      metadata={{
        "artist-0": { href: null, isClickable: false, hrefKind: "none" },
      }}
    >
      <RelatedIdentities
        title="Members"
        context="theabbott"
        identities={[...members, members[0]]}
      />
    </TagMetadataProvider>,
  );
  expect(screen.getByText("9 links")).toBeVisible();
  expect(screen.getAllByText("Artist 0")).toHaveLength(1);
  expect(screen.getByText("Artist 0").closest("a")).toBeNull();
  expect(screen.getByText("Artist 9")).not.toBeVisible();
  fireEvent.click(screen.getByText("Show 2 more"));
  expect(screen.getByText("Artist 9")).toBeVisible();
  expect(screen.getByText("Artist 9")).toHaveAttribute(
    "href",
    "/theabbott/clans/9",
  );
});
