import { it, expect } from "vitest";
import { buildExplore } from "@/lib/menu/explore";
import { filterRowsByAccess } from "@/lib/menu/buildMenu";
import { menuCoverageRows } from "./fixtures/menu-coverage";
import type { NavItem } from "@/types/nav";

it.each(
  [[], ["admin.app.view"], ["admin.app.view", "admin.membership.manage"]].map(
    (caps) => ({ caps }),
  ),
)("keeps exactly the allowed destinations for $caps", async ({ caps }) => {
  const rows = await filterRowsByAccess(menuCoverageRows(), (key) =>
    caps.includes(key),
  );
  const tree: NavItem[] = rows
    .filter((r) => r.kind === "persona")
    .map((root) => ({
      kind: "persona",
      persona: root.persona,
      id: String(root.id),
      label: root.label,
      children: rows
        .filter((r) => r.parent_id === root.id)
        .map((r) => ({
          kind: r.target === "_blank" ? "external" : "link",
          id: String(r.id),
          href: r.href!,
          label: r.label,
        })),
    }));
  const { chronicles, archive, sections } = buildExplore(tree);
  expect(sections.map((s) => s.persona)).toEqual([
    "cardattack",
    "theabbott",
    "unclejimmy",
    "mark2",
    "tullyelly",
  ]);
  expect(
    [
      chronicles,
      ...archive,
      ...sections.flatMap((s) => s.groups.flatMap((g) => g.links)),
    ]
      .map((l) => l?.href)
      .sort(),
  ).toEqual(
    rows
      .filter((r) => r.href)
      .map((r) => r.href)
      .sort(),
  );
});
it("keeps new links intact and ignores hidden subtrees", () => {
  const link = {
    kind: "external",
    id: "x",
    href: "https://example.org",
    target: "_self",
    label: "custom",
    hotkey: "x",
    badge: { text: "new" },
    featureKey: "custom",
  } as const;
  const menu = buildExplore([
    {
      kind: "persona",
      persona: "theabbott",
      id: "a",
      label: "a",
      children: [
        link,
        link,
        {
          kind: "group",
          id: "g",
          label: "hidden",
          hidden: true,
          children: [{ ...link, href: "/hidden" }],
        },
      ],
    },
  ]);
  expect(menu.sections[0].groups).toEqual([
    { title: "Explore", links: [link] },
  ]);
  expect(buildExplore([]).sections).toEqual([]);
});

import { exploreContext } from "@/lib/menu/explore";
const contextMenu = buildExplore(
  (["cardattack", "theabbott", "tullyelly", "shaolin"] as const).map(
    (persona) => ({
      kind: "persona",
      id: persona,
      label: persona,
      persona,
      children: [
        "/" + persona,
        ...(persona === "tullyelly"
          ? ["/stats", "/credits"]
          : persona === "shaolin"
            ? ["/shaolin/tags"]
            : ["/" + persona + "/homies"]),
      ].map((href) => ({ kind: "link", href, id: href, label: href })),
    }),
  ),
);
it.each([
  "/",
  "/search?q=Giannis",
  "/unknown",
  "/cardattack/homies-extra",
  "/cardattack/clans/kings",
  "/mark2/admin",
  "/stats/missing",
])("starts neutral at %s", (path) => {
  expect(exploreContext(contextMenu, path)).toBeNull();
});
it("resolves each location afresh and marks only exact links", () => {
  for (const persona of ["cardattack", "theabbott"]) {
    expect(
      exploreContext(contextMenu, "/" + persona + "/homies/giannis/?a#x"),
    ).toEqual({ persona, current: null });
  }
  for (const href of ["/stats", "/credits", "/shaolin", "/shaolin/tags"]) {
    expect(exploreContext(contextMenu, href + "/?a#x")?.current?.href).toBe(
      href,
    );
  }
});
