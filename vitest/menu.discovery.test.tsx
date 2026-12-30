import MobileHeader from "@/components/app-shell/MobileHeader";
import PersonaApplications from "@/components/persona/PersonaApplications";
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { menuCoverageRows, publicDestinations } from "./fixtures/menu-coverage";
import { buildExplore } from "@/lib/menu/explore";
import { buildPersonaChildren } from "@/lib/menu/buildMenu";
const state = vi.hoisted(() => ({
  rows: [] as unknown[],
  caps: new Set<string>(),
  push: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ sql: () => Promise.resolve(state.rows) }));
vi.mock("@/lib/authz/can", () => ({ can: () => false }));
vi.mock("@/app/_auth/session", () => ({
  getCapabilities: () =>
    Promise.resolve({
      all: state.caps,
      has: (key: string) => state.caps.has(key),
    }),
}));
vi.mock("@/lib/escape-hatches", () => ({
  isDbSkipEnabled: () => false,
  isMenuBypassEnabled: () => false,
  isTestMenuModeEnabled: () => false,
}));
vi.mock("@/lib/env", () => ({ isNextBuild: () => false }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock("@/lib/blog", () => ({ getPublishedPosts: () => [] }));
vi.mock("@/lib/search/records", () => ({
  publicRecords: async () => [],
  musicRecords: () => [],
}));
vi.mock("@/lib/search/record-passages", () => ({
  attachRecordPassages: () => {},
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/menu-test",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: state.push }),
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    onClick,
    ...props
  }: React.ComponentProps<"a">) => (
    <a
      {...props}
      href={href}
      onClick={(event) => {
        onClick?.(event);
        event.preventDefault();
      }}
    >
      {children}
    </a>
  ),
}));
import { getMenu } from "@/lib/menu/getMenu";
import { searchSite } from "@/lib/search/site-search";
import MobileDrawer from "@/components/nav/MobileDrawer";
import NavDesktop from "@/components/nav/NavDesktop";
import CommandMenu, { CommandMenuProvider } from "@/components/nav/CommandMenu";
import { NavControllerProvider } from "@/components/nav/NavController";

beforeEach(() => {
  state.rows = menuCoverageRows();
  state.caps = new Set();
  state.push.mockReset();
  window.localStorage.clear();
});
afterEach(cleanup);

describe("shared database menu discovery", () => {
  it("serializes explicit Admin requirements without losing attribution", async () => {
    expect(JSON.stringify((await getMenu()).tree)).not.toContain(
      "/mark2/admin",
    );
    state.caps = new Set(["admin.app.view", "admin.membership.manage"]);
    const tree = (await getMenu()).tree;
    const admin = tree
      .flatMap((item) => ("children" in item ? (item.children ?? []) : []))
      .find((item) => "href" in item && item.href === "/mark2/admin");
    expect(admin).toMatchObject({
      featureKey: "menu.mark2.admin",
      requires: ["admin.app.view", "admin.membership.manage"],
    });
  });
  it("site page search discovers every public destination through the actual loader", async () => {
    for (const href of publicDestinations)
      expect((await searchSite(href)).map((result) => result.href)).toContain(
        href,
      );
    expect(await searchSite("admin")).toEqual([]);
  });
  it("mobile exposes tags without searching, one Shaolin landing and unique IDs; clicking closes", async () => {
    const { tree } = await getMenu();
    const close = vi.fn();
    render(
      <CommandMenuProvider items={tree}>
        <NavControllerProvider>
          <MobileDrawer open onOpenChange={close} menu={buildExplore(tree)} />
        </NavControllerProvider>
      </CommandMenuProvider>,
    );
    expect(screen.getByRole("button", { name: "Sign in" })).toBeVisible();
    const tags = screen.getByRole("link", { name: "Chronicle tags" });
    expect(tags).toHaveAttribute("href", "/shaolin/tags");
    fireEvent.click(tags);
    expect(close).toHaveBeenCalledWith(false);
  });
  it.each(["cardattack", "unclejimmy"] as const)(
    "mobile reaches the last %s link and restores focus",
    async (persona) => {
      const { tree } = await getMenu();
      render(
        <CommandMenuProvider items={tree}>
          <NavControllerProvider>
            <MobileDrawer
              open
              onOpenChange={vi.fn()}
              menu={buildExplore(tree)}
            />
          </NavControllerProvider>
        </CommandMenuProvider>,
      );
      const button = screen.getByTestId("topic-" + persona);
      fireEvent.click(button);
      const last = menuCoverageRows()
        .filter((r) => r.persona === persona)
        .at(-1)!;
      expect(
        document.querySelector('a[href="' + last.href + '"]'),
      ).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "All topics" }));
      expect(button).toHaveFocus();
    },
  );
  it("desktop exposes the final links in both longer sections", async () => {
    const childrenMap = await buildPersonaChildren(
      menuCoverageRows(),
      () => false,
    );
    render(
      <CommandMenuProvider items={(await getMenu()).tree}>
        <NavControllerProvider>
          <NavDesktop tree={(await getMenu()).tree} />
        </NavControllerProvider>
      </CommandMenuProvider>,
    );
    fireEvent.click(screen.getByTestId("nav-desktop-menu"));
    for (const persona of ["cardattack", "unclejimmy"] as const) {
      fireEvent.click(screen.getByTestId("topic-" + persona));
      expect(
        document.querySelector(
          `a[href="${childrenMap[persona].at(-1)!.href}"]`,
        ),
      ).toBeVisible();
    }
  });
  it("command searches discover all new public destinations", async () => {
    const { tree } = await getMenu();
    render(
      <CommandMenuProvider items={tree}>
        <CommandMenu />
      </CommandMenuProvider>,
    );
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const input = await screen.findByPlaceholderText(/find a page/i);
    for (const query of [
      "Chronicle tags",
      "Local Card Shops",
      "USPS",
      "Volleyball Tournaments",
      "Bricks",
      "Call A Save Point",
      "Golden Age",
      "Table Schema",
      "Traffic statistics",
      "Flowers",
      "Releases",
    ]) {
      fireEvent.change(input, { target: { value: query } });
      await waitFor(() =>
        expect(
          screen
            .getAllByRole("option")
            .some((option) =>
              option.textContent?.toLowerCase().includes(query.toLowerCase()),
            ),
        ).toBe(true),
      );
    }
    for (const href of publicDestinations.filter((href) =>
      href.endsWith("/releases"),
    )) {
      await waitFor(() =>
        expect(
          screen
            .getAllByRole("option")
            .some((option) =>
              option.getAttribute("data-value")?.includes(href),
            ),
        ).toBe(true),
      );
    }
    expect(
      document.querySelector('[data-testid="menu-item-menu.mark2.admin"]'),
    ).toBeNull();
  });
});

it("landing applications reuse authorized menu links without exposing Admin to anonymous visitors", async () => {
  const { rerender } = render(
    <PersonaApplications tree={(await getMenu()).tree} persona="mark2" />,
  );
  expect(screen.queryByRole("link", { name: /admin/i })).toBeNull();
  expect(
    screen.getByRole("link", { name: /Shaolin Scrolls/i }),
  ).toHaveAttribute("href", "/mark2/shaolin-scrolls");
  state.caps = new Set(["admin.app.view", "admin.membership.manage"]);
  rerender(
    <PersonaApplications tree={(await getMenu()).tree} persona="mark2" />,
  );
  expect(screen.getByRole("link", { name: /admin/i })).toHaveAttribute(
    "href",
    "/mark2/admin",
  );
});
it("landing discovery preserves external destinations and covers every public persona child", async () => {
  const tree = (await getMenu()).tree;
  const { rerender } = render(
    <PersonaApplications tree={tree} persona="tullyelly" />,
  );
  expect(screen.getByRole("link", { name: /github/i })).toHaveAttribute(
    "rel",
    "noopener noreferrer",
  );
  for (const persona of ["cardattack", "theabbott", "unclejimmy"] as const) {
    rerender(<PersonaApplications tree={tree} persona={persona} />);
    for (const href of publicDestinations.filter((href) =>
      href.startsWith(`/${persona}/`),
    )) {
      expect(document.querySelector(`a[href="${href}"]`)).not.toBeNull();
    }
  }
});
it("keeps duplicate names scoped to their persona and omits an empty section", async () => {
  const { tree } = await getMenu();
  const { rerender } = render(
    <PersonaApplications tree={tree} persona="cardattack" />,
  );
  expect(screen.getByRole("link", { name: "Homies" })).toHaveAttribute(
    "aria-description",
    "Players on the cards",
  );
  expect(screen.getByRole("link", { name: "Trades" })).not.toHaveAttribute(
    "aria-description",
  );
  rerender(<PersonaApplications tree={tree} persona="theabbott" />);
  expect(screen.getByRole("link", { name: "Homies" })).toHaveAttribute(
    "aria-description",
    "Music artists",
  );
  rerender(<PersonaApplications tree={[]} persona="theabbott" />);
  expect(screen.queryByRole("navigation")).toBeNull();
});
it.each([
  ["restaurant reviews", "/unclejimmy/table-schema"],
  ["video games", "/unclejimmy/call-a-save-point"],
  ["LEGO", "/unclejimmy/bricks"],
  ["music artists", "/theabbott/homies"],
  ["trading cards", "/cardattack"],
  ["Table Schema", "/unclejimmy/table-schema"],
  ["bands", "/theabbott/clans"],
  ["sports teams", "/cardattack/clans"],
])("finds %s in both signed-out searches", async (query, href) => {
  const { tree } = await getMenu();
  expect((await searchSite(query))[0]?.href).toBe(href);
  render(
    <CommandMenuProvider items={tree}>
      <CommandMenu />
    </CommandMenuProvider>,
  );
  fireEvent.keyDown(window, { key: "k", ctrlKey: true });
  fireEvent.change(await screen.findByPlaceholderText(/find a page/i), {
    target: { value: query },
  });
  await waitFor(() =>
    expect(
      screen
        .getAllByRole("option")
        .find((option) => option.closest("[data-suggestion-scroll]"))
        ?.getAttribute("data-value"),
    ).toContain(href),
  );
});
it("keeps Homies distinct and respects a restricted music directory", async () => {
  expect((await searchSite("homies")).map((item) => item.description)).toEqual(
    expect.arrayContaining(["Music artists", "Players on the cards"]),
  );
  state.rows = menuCoverageRows().map((row) =>
    row.href === "/theabbott/homies"
      ? { ...row, feature_key: "restricted" }
      : row,
  );
  expect(
    (await searchSite("music artists")).map((item) => item.href),
  ).not.toContain("/theabbott/homies");
  const { tree } = await getMenu();
  render(
    <CommandMenuProvider items={tree}>
      <CommandMenu />
    </CommandMenuProvider>,
  );
  fireEvent.keyDown(window, { key: "k", ctrlKey: true });
  fireEvent.change(await screen.findByPlaceholderText(/find a page/i), {
    target: { value: "homies" },
  });
  expect(await screen.findByText("Players on the cards")).toBeVisible();
  expect(screen.queryByText("Music artists")).toBeNull();
});

for (const mobile of [false, true]) {
  it.each(["guest", "restricted", "admin", "empty"])(
    "matches the filtered inventory for %s on " +
      (mobile ? "phone" : "desktop"),
    async (viewer) => {
      const rows = menuCoverageRows();
      const sample = rows.find((row) => row.href === "/theabbott/homies")!;
      rows.push({
        ...sample,
        id: 900,
        label: "new app",
        href: "/theabbott/new",
      });
      if (viewer === "restricted") {
        sample.hidden = true;
        state.caps.add("admin.app.view");
      }
      if (viewer === "admin")
        state.caps = new Set(["admin.app.view", "admin.membership.manage"]);
      state.rows = viewer === "empty" ? [] : rows;
      const { tree } = await getMenu();
      const menu = buildExplore(tree);
      const expected = tree
        .flatMap((root) => ("children" in root ? (root.children ?? []) : []))
        .flatMap((link) =>
          "href" in link
            ? [[link.href, link.kind === "external" ? link.target : ""]]
            : [],
        );
      render(
        <CommandMenuProvider items={tree}>
          <NavControllerProvider>
            {mobile ? (
              <>
                <MobileHeader menu={menu} open onOpen={() => {}} />
                <MobileDrawer open menu={menu} onOpenChange={vi.fn()} />
              </>
            ) : (
              <NavDesktop tree={tree} />
            )}
          </NavControllerProvider>
        </CommandMenuProvider>,
      );
      const links = (selector: string) =>
        Array.from(document.querySelectorAll<HTMLAnchorElement>(selector))
          .filter((a) => a.getAttribute("href") !== "/")
          .map((a) => [a.getAttribute("href"), a.target]);
      const actual = links("nav a");
      if (!mobile && menu.sections.length)
        fireEvent.click(screen.getByTestId("nav-desktop-menu"));
      actual.push(...links('[role="dialog"] a'));
      for (const section of menu.sections) {
        fireEvent.click(screen.getByTestId("topic-" + section.persona));
        actual.push(
          ...links('[role="dialog"] a').filter(
            ([url]) => !menu.archive.some((link) => link.href === url),
          ),
        );
        if (mobile)
          fireEvent.click(screen.getByRole("button", { name: "All topics" }));
      }
      expect(actual).toHaveLength(expected.length);
      expect(actual).toEqual(expect.arrayContaining(expected));
    },
  );
}

import { Shortcuts } from "@/components/nav/Explore";
import { RECENT_STORAGE_KEY, recordRecentVisit } from "@/lib/menu.recents";

it("filters before limiting and resolves both Homies from the current menu", async () => {
  state.caps = new Set(["admin.app.view", "admin.membership.manage"]);
  const menu = buildExplore((await getMenu()).tree);
  localStorage.setItem(
    RECENT_STORAGE_KEY,
    JSON.stringify([
      "//unsafe",
      "/mark2/admin",
      "/gone",
      { href: "/cardattack/homies?x#y", title: "Secret" },
      "/cardattack/homies",
      "/theabbott/homies",
      "/cardattack/clans",
      "/mark2",
    ]),
  );
  render(
    <ExplorePins menu={menu}>
      <Shortcuts close={vi.fn()} />
    </ExplorePins>,
  );
  const paths = () =>
    screen.getAllByRole("link").map((a) => a.getAttribute("href"));
  expect(paths()).toEqual([
    "/cardattack/homies",
    "/theabbott/homies",
    "/cardattack/clans",
  ]);
  expect(screen.queryByText("Secret")).toBeNull();
  recordRecentVisit({ href: "/mark2", title: "stale" });
  await waitFor(() => expect(paths()[0]).toBe("/mark2"));
});

import { DesktopExplore } from "@/components/nav/Explore";
it("keeps three public favorites, rejects replacement and clears history separately", async () => {
  const menu = buildExplore((await getMenu()).tree);
  localStorage.setItem(
    "te_explore_pins_v1",
    JSON.stringify([
      "/gone",
      "/mark2/admin",
      "/mark2",
      "/mark2",
      "//bad",
      null,
    ]),
  );
  recordRecentVisit({ href: "/cardattack/clans", title: "old" });
  render(<DesktopExplore menu={menu} close={vi.fn()} />);
  fireEvent.click(screen.getByTestId("topic-cardattack"));
  const click = (name: RegExp) =>
    fireEvent.click(screen.getByRole("button", { name }));
  click(/^Pin Set Collector/);
  click(/^Pin Homies/);
  click(/^Pin Clans/);
  expect(screen.getByRole("status")).toHaveTextContent("Unpin one");
  click(/^Clear recent/);
  expect(JSON.parse(localStorage.getItem("te_explore_pins_v1")!)).toEqual([
    "/mark2",
    "/cardattack/set-collector",
    "/cardattack/homies",
  ]);
  expect(localStorage.getItem(RECENT_STORAGE_KEY)).toBe("[]");
});

it("recovers from malformed pins and drops withdrawn destinations on a viewer change", async () => {
  const { tree } = await getMenu();
  localStorage.setItem("te_explore_pins_v1", "{");
  const view = render(
    <DesktopExplore menu={buildExplore(tree)} close={vi.fn()} />,
  );
  fireEvent.click(screen.getByTestId("topic-cardattack"));
  fireEvent.click(screen.getByRole("button", { name: /^Pin Set Collector/ }));
  expect(screen.getByLabelText("Favorites on this device")).toBeVisible();
  view.rerender(
    <DesktopExplore
      menu={buildExplore(
        tree.filter(
          (node) => node.kind !== "persona" || node.persona !== "cardattack",
        ),
      )}
      close={vi.fn()}
    />,
  );
  expect(screen.queryByLabelText("Favorites on this device")).toBeNull();
});

it("uses the one authorized log and keeps the schedule separate", async () => {
  const { tree } = await getMenu();
  const menu = buildExplore(tree);
  for (const section of menu.sections) {
    const logs = section.groups.filter((group) => group.title === "What’s new");
    expect(
      logs.flatMap((group) => group.links.map((link) => link.href)),
    ).toEqual(["/" + section.persona + "/releases"]);
  }
  const restricted = tree.map((node) =>
    node.kind === "persona"
      ? {
          ...node,
          children: node.children?.filter(
            (link) => !("href" in link) || !link.href.endsWith("/releases"),
          ),
        }
      : node,
  );
  expect(
    buildExplore(restricted)
      .sections.flatMap((topic) => topic.groups)
      .some((group) => group.title === "What’s new"),
  ).toBe(false);
});

import { ExplorePins } from "@/components/nav/ExplorePins";
import { nextDestination } from "@/lib/menu/explore";
import { publicDestinations as catalogFor } from "@/lib/menu/shortcuts";
it.each([
  ["cardattack", "clans"],
  ["theabbott", "crates"],
] as const)(
  "only explains eligible %s profile routes",
  async (persona, slug) => {
    const allowed = catalogFor((await getMenu()).tree);
    const href = "/" + persona + "/" + slug;
    const profile = "/" + persona + "/homies/giannis";
    expect(nextDestination(profile, persona, allowed, [])?.href).toBe(href);
    expect(
      nextDestination(profile, persona, allowed, [{ href }]),
    ).toBeUndefined();
    expect(
      nextDestination(profile + "/unknown", persona, allowed, []),
    ).toBeUndefined();
    expect(nextDestination(href, persona, allowed, [])).toBeUndefined();
    allowed.delete(href);
    expect(nextDestination(profile, persona, allowed, [])).toBeUndefined();
  },
);
