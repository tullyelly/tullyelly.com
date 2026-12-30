import { render, screen, fireEvent } from "@testing-library/react";
import IdentityDirectoryClient from "@/components/identity/IdentityDirectoryClient";
import { TagMetadataProvider } from "@/components/tags/TagLink";
test.each([
  "/unclejimmy/fam",
  "/unclejimmy/squads",
  "/theabbott/homies",
  "/theabbott/clans",
])(
  "uses context destinations and respects disabled identities in %s",
  (directory) => {
    window.history.replaceState(null, "", directory);
    render(
      <TagMetadataProvider
        metadata={{
          disabled: { hrefKind: "none", href: null, isClickable: false },
        }}
      >
        <IdentityDirectoryClient
          identities={[
            {
              id: 1,
              slug: "one",
              displayName: "Artist",
              aliases: ["alias"],
              contextHref: directory + "/one",
            },
            {
              id: 2,
              slug: "disabled",
              displayName: "Disabled",
              contextHref: directory + "/disabled",
            },
          ]}
          title="People"
          emptyLabel="Empty"
          directoryHref={directory}
        />
      </TagMetadataProvider>,
    );
    expect(screen.getByText("Disabled").closest("a")).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "alias" },
    });
    expect(
      screen.getByRole("link", { name: "Artist" }).getAttribute("href"),
    ).toContain(directory + "/one?returnTo=");
    expect(screen.queryByText("Disabled")).toBeNull();
  },
);
