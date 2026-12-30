process.env.NEXT_PUBLIC_TEST_MODE = "1";
process.env.TEST_MODE = "1";

import React from "react";
import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  beforeAll,
  vi,
} from "vitest";
import {
  render,
  renderHook,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { axe, toHaveNoViolations } from "jest-axe";
import { SessionProvider } from "next-auth/react";
import { NavControllerProvider } from "@/components/nav/NavController";
import { buildExplore } from "@/lib/menu/explore";
type EventName = import("@/lib/analytics").EventName;

type CommandMenuModule = typeof import("@/components/nav/CommandMenu");

let NavDesktop: (typeof import("@/components/nav/NavDesktop"))["default"];
let MobileDrawer: (typeof import("@/components/nav/MobileDrawer"))["default"];
let CommandMenu: CommandMenuModule["default"];
let CommandMenuProvider: CommandMenuModule["CommandMenuProvider"];
let TEST_MENU_ITEMS: (typeof import("@/lib/menu.test-data"))["TEST_MENU_ITEMS"];
let setAnalyticsRecorder: (typeof import("@/lib/analytics"))["setAnalyticsRecorder"];

expect.extend(toHaveNoViolations);

vi.mock("next/link", () => {
  return {
    __esModule: true,
    default: ({
      children,
      href,
      onClick,
      prefetch: _prefetch,
      ...props
    }: any) => {
      const resolved =
        typeof href === "string" ? href : (href?.pathname ?? "#");
      const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        event.preventDefault();
      };
      return React.createElement(
        "a",
        { href: resolved, ...props, onClick: handleClick },
        children,
      );
    },
  };
});

vi.mock("next/navigation", () => {
  return {
    usePathname: () => "/menu-test",
    useRouter: () => ({ push: vi.fn() }),
    useSearchParams: () => new URLSearchParams(""),
  };
});

beforeAll(async () => {
  const [
    { default: navDesktop },
    { default: mobileDrawer },
    commandMenuModule,
    menuData,
    analyticsModule,
  ] = await Promise.all([
    import("@/components/nav/NavDesktop"),
    import("@/components/nav/MobileDrawer"),
    import("@/components/nav/CommandMenu"),
    import("@/lib/menu.test-data"),
    import("@/lib/analytics"),
  ]);

  NavDesktop = navDesktop;
  MobileDrawer = mobileDrawer;
  CommandMenu = commandMenuModule.default;
  CommandMenuProvider = commandMenuModule.CommandMenuProvider;
  TEST_MENU_ITEMS = menuData.TEST_MENU_ITEMS;
  setAnalyticsRecorder = analyticsModule.setAnalyticsRecorder;
});

type Recorded = { name: EventName; props: Record<string, unknown> };

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider session={null}>
      <CommandMenuProvider items={TEST_MENU_ITEMS}>
        <NavControllerProvider>{children}</NavControllerProvider>
      </CommandMenuProvider>
    </SessionProvider>
  );
}

function MobileDrawerHarness() {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="Open menu"
        onClick={() => setOpen(true)}
      >
        Open menu
      </button>
      <MobileDrawer
        open={open}
        onOpenChange={setOpen}
        menu={buildExplore(TEST_MENU_ITEMS)}
      />
    </>
  );
}

describe("navigation analytics instrumentation", () => {
  let events: Recorded[];

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_ANALYTICS_ENABLED", "1");
    events = [];
    setAnalyticsRecorder((event) => {
      events.push(event);
    });
    const scope = globalThis as typeof globalThis & { localStorage?: Storage };
    scope.localStorage?.clear?.();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    setAnalyticsRecorder(null);
    events = [];
    cleanup();
  });

  it("stays silent when the flag is off even with an injected recorder", async () => {
    vi.stubEnv("NEXT_PUBLIC_ANALYTICS_ENABLED", "0");
    const { recordExplore } = await import("@/lib/analytics");
    recordExplore("desktop", "open");
    recordExplore("mobile", "select", "recent");
    expect(events).toEqual([]);
  });
  it("terminates each open once and ignores global instrumentation", async () => {
    const { useExploreMeasurement } =
      await import("@/components/nav/useExploreMeasurement");
    const { result, rerender } = renderHook(
      ({ open, search }) => useExploreMeasurement("mobile", open, search),
      { initialProps: { open: true, search: false } },
    );
    rerender({ open: true, search: false });
    rerender({ open: false, search: true });
    rerender({ open: true, search: false });
    rerender({ open: false, search: false });
    rerender({ open: true, search: false });
    result.current("favorite");
    result.current("favorite");
    rerender({ open: false, search: false });
    expect(events.map((e) => e.props)).toEqual([
      { state: "open" },
      { state: "search" },
      { state: "open" },
      { state: "dismiss" },
      { state: "open" },
      { state: "select", choice: "favorite" },
    ]);
    setAnalyticsRecorder(null);
    const record = vi.fn();
    vi.stubGlobal("__analytics", { record });
    try {
      rerender({ open: true, search: false });
      result.current("recent");
      expect(record).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("tracks desktop menu open and click, with accessible markup", async () => {
    const { container } = render(
      <Wrapper>
        <NavDesktop tree={TEST_MENU_ITEMS} />
      </Wrapper>,
    );

    const trigger = await screen.findByTestId("nav-desktop-menu");
    fireEvent.click(trigger);
    fireEvent.click(screen.getByTestId("topic-mark2"));

    await waitFor(() => {
      expect(events.some((event) => event.name === "menu.desktop.open")).toBe(
        true,
      );
    });

    await waitFor(() => {
      expect(
        document.querySelector('[data-testid="menu-item-menu.mark2.scrolls"]'),
      ).toBeTruthy();
    });

    const menuItem = document.querySelector(
      '[data-testid="menu-item-menu.mark2.scrolls"]',
    ) as HTMLElement;
    fireEvent.click(menuItem);

    await waitFor(() => {
      expect(
        events.some(
          (event) =>
            event.name === "menu.desktop.click" &&
            event.props.choice === "directory",
        ),
      ).toBe(true);
    });

    expect(
      events.filter((e) => e.name.endsWith(".click")).map((e) => e.props),
    ).toEqual([{ state: "select", choice: "directory" }]);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it("tracks mobile drawer interactions and remains accessible", async () => {
    const { container } = render(
      <Wrapper>
        <MobileDrawerHarness />
      </Wrapper>,
    );

    const openButton = screen.getByLabelText("Open menu");
    fireEvent.click(openButton);

    await waitFor(() => {
      expect(
        events.some(
          (event) =>
            event.name === "menu.mobile.open" && event.props.state === "open",
        ),
      ).toBe(true);
    });

    const drillButton = await screen.findByRole("button", {
      name: /mark2/,
    });
    fireEvent.click(drillButton);

    const menuItem = await screen.findByRole("link", {
      name: "Shaolin Scrolls",
    });
    fireEvent.click(menuItem);

    await waitFor(() => {
      expect(
        events.some(
          (event) =>
            event.name === "menu.mobile.click" &&
            event.props.choice === "directory",
        ),
      ).toBe(true);
    });

    expect(
      events.filter((e) => e.name.endsWith(".click")).map((e) => e.props),
    ).toEqual([{ state: "select", choice: "directory" }]);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it("tracks command menu open, search, and select with axe coverage", async () => {
    localStorage.setItem(
      "te_cmdk_recent_v1",
      JSON.stringify([
        { href: "/admin/removed", title: "Revoked destination" },
      ]),
    );
    const { container } = render(
      <Wrapper>
        <CommandMenu />
      </Wrapper>,
    );

    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "k", ctrlKey: true }),
    );

    await waitFor(() => {
      expect(events.some((event) => event.name === "menu.cmdk.open")).toBe(
        true,
      );
    });

    const command = await screen.findByPlaceholderText(/find a page/i);
    expect(screen.queryByText("Revoked destination")).toBeNull();
    fireEvent.change(command, { target: { value: "scrolls" } });

    await waitFor(() => {
      expect(
        events.some(
          (event) =>
            event.name === "menu.cmdk.search" &&
            Number(event.props.qLen) === "scrolls".length,
        ),
      ).toBe(true);
    });

    await waitFor(() => {
      expect(
        document.querySelector('[data-testid="menu-item-menu.mark2.scrolls"]'),
      ).toBeTruthy();
    });

    const menuItem = document.querySelector(
      '[data-testid="menu-item-menu.mark2.scrolls"]',
    ) as HTMLElement;
    fireEvent.pointerDown(menuItem);
    fireEvent.click(menuItem);

    await waitFor(() => {
      expect(
        events.some(
          (event) =>
            event.name === "menu.cmdk.select" &&
            event.props.path === "/menu-test/target",
        ),
      ).toBe(true);
    });

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
