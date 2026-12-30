import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import NavDesktop from "@/components/nav/NavDesktop";
import { NavControllerProvider } from "@/components/nav/NavController";
import CommandMenu, { CommandMenuProvider } from "@/components/nav/CommandMenu";
jest.mock("next/navigation", () => ({
  usePathname: () => "/shaolin/aau-nationals",
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock("next-auth/react", () => ({
  signIn: jest.fn(),
  signOut: jest.fn(),
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));

beforeAll(() => {
  if (typeof window.ResizeObserver === "undefined") {
    class StubResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    window.ResizeObserver = StubResizeObserver;
  }

  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }
});

function renderDesktopNav() {
  render(
    <CommandMenuProvider items={[]}>
      <NavControllerProvider>
        <NavDesktop
          tree={[
            {
              kind: "persona",
              id: "t",
              persona: "tullyelly",
              label: "tullyelly",
              children: [
                {
                  kind: "link",
                  id: "r",
                  label: "ruins",
                  href: "/tullyelly/ruins",
                },
              ],
            },
          ]}
        />
        <CommandMenu />
      </NavControllerProvider>
    </CommandMenuProvider>,
  );
}

describe("NavDesktop", () => {
  it("shows a global search trigger that opens the command menu", async () => {
    renderDesktopNav();

    const trigger = screen.getByRole("button", {
      name: "Search tullyelly",
    });
    expect(screen.getByTestId("nav-desktop")).toHaveClass("lg:block");
    expect(trigger).toHaveTextContent(/^Search$/);
    fireEvent.click(trigger);

    expect(
      await screen.findByPlaceholderText("Find a page or search…"),
    ).toBeVisible();
  });

  it("opens all persona destinations from one desktop menu", () => {
    renderDesktopNav();

    const trigger = screen.getByRole("button", { name: "Explore" });
    fireEvent.click(trigger);

    expect(screen.getByTestId("nav-desktop-panel")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("topic-tullyelly"));
    expect(screen.getByRole("link", { name: "ruins" })).toBeInTheDocument();
  });

  it("returns focus to the menu trigger when Escape closes the panel", async () => {
    renderDesktopNav();

    const trigger = screen.getByRole("button", { name: "Explore" });
    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByTestId("nav-desktop-panel"), {
      key: "Escape",
      code: "Escape",
      keyCode: 27,
    });

    await waitFor(() => expect(trigger).toHaveFocus());
  });
});
