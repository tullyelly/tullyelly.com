"use client";

import * as React from "react";
import { buildExplore } from "@/lib/menu/explore";
import type { NavItem } from "@/types/nav";
import { DesktopExplore, Chronicles } from "./Explore";
import { useCommandMenu } from "./CommandMenu";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ExploreSelection,
  useExploreMeasurement,
} from "./useExploreMeasurement";
import { Icon, isActiveHref } from "./menuUtils";
import { useNavController } from "@/components/nav/NavController";
import { useNavResetOnRouteChange } from "@/hooks/useNavResetOnRouteChange";
import { handleSameRouteNoop, isSameRoute } from "@/components/nav/sameRoute";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import HeaderUser from "./HeaderUser";
import DesktopSearchTrigger from "./DesktopSearchTrigger";

export default function NavDesktop({ tree }: { tree: NavItem[] }) {
  const menu = React.useMemo(() => buildExplore(tree), [tree]);
  const { open: searchOpen, setOpen: setSearch } = useCommandMenu();
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();
  const currentRoute = React.useMemo(() => {
    const search = searchParams?.toString() ?? "";
    return search ? `${pathname}?${search}` : pathname;
  }, [pathname, searchParams]);
  const { registerCloseHandler } = useNavController();
  const [open, setOpen] = React.useState(false);
  const select = useExploreMeasurement("desktop", open, searchOpen);
  const menuTriggerRef = React.useRef<HTMLButtonElement | null>(null);
  useNavResetOnRouteChange();

  const closeMenu = React.useCallback(() => setOpen(false), []);

  React.useEffect(
    () => registerCloseHandler(closeMenu),
    [closeMenu, registerCloseHandler],
  );

  React.useEffect(() => setOpen(false), [currentRoute]);

  React.useEffect(() => {
    if (searchOpen) closeMenu();
  }, [searchOpen, closeMenu]);
  React.useEffect(() => {
    const media = window.matchMedia?.("(min-width: 1024px)");
    media?.addEventListener?.("change", closeMenu);
    return () => media?.removeEventListener?.("change", closeMenu);
  }, [closeMenu]);
  function handleOpenChange(next: boolean) {
    if (next) {
      setSearch(false);
    }
    setOpen(next);
  }
  const homeActive = isActiveHref(pathname, "/");

  return (
    <nav
      data-testid="nav-desktop"
      aria-label="Primary navigation"
      className="relative z-[var(--z-header)] hidden bg-transparent text-white shadow-sm lg:block"
    >
      <div className="mx-auto flex w-full max-w-[var(--content-max)] items-center gap-3 px-6 py-3 md:px-8 md:pl-[var(--bookmark-offset)] lg:px-10">
        <Link
          href="/"
          data-nav-home
          aria-current={homeActive ? "page" : undefined}
          aria-label="home"
          data-testid="nav-top-home"
          onClick={(event) => {
            if (isSameRoute(currentRoute, "/")) {
              handleSameRouteNoop(event, closeMenu);
            }
          }}
          className={cn(
            "inline-flex h-11 items-center rounded-lg px-3.5 text-[15px] font-semibold lowercase !text-white !no-underline transition-colors",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70",
            homeActive ? "bg-white/20" : "hover:bg-white/10",
          )}
        >
          tullyelly
        </Link>

        <Chronicles menu={menu} />
        {(menu.sections.length > 0 || menu.archive.length > 0) && (
          <Popover open={open} onOpenChange={handleOpenChange}>
            <PopoverTrigger asChild>
              <button
                ref={menuTriggerRef}
                type="button"
                data-testid="nav-desktop-menu"
                className={cn(
                  "inline-flex h-11 items-center gap-2 rounded-lg px-3.5 text-[15px] font-semibold text-white transition-colors",
                  "hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70",
                  open && "bg-white/20",
                )}
              >
                <span>Explore</span>
                <Icon
                  name="ChevronDown"
                  className={cn(
                    "size-3 transition-transform",
                    open && "rotate-180",
                  )}
                />
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              sideOffset={8}
              collisionPadding={16}
              data-testid="nav-desktop-panel"
              onCloseAutoFocus={(event) => {
                // A closing animation must not steal focus from a newly opened
                // command menu or another control the visitor already selected.
                const active = document.activeElement;
                if (
                  active instanceof HTMLElement &&
                  active !== document.body &&
                  !active.closest('[data-testid="nav-desktop-panel"]')
                )
                  event.preventDefault();
              }}
              onEscapeKeyDown={(event) => {
                event.preventDefault();
                closeMenu();
                queueMicrotask(() => menuTriggerRef.current?.focus());
              }}
              onKeyDown={(event) => {
                if (event.key !== "Escape") return;
                event.preventDefault();
                event.stopPropagation();
                closeMenu();
                queueMicrotask(() => menuTriggerRef.current?.focus());
              }}
              aria-label="Explore"
              className="w-[min(49rem,calc(100vw-2rem))] rounded-2xl border border-[color:var(--border-subtle)] bg-white p-0 text-[color:var(--ink)] shadow-xl"
            >
              <ExploreSelection.Provider value={select}>
                <DesktopExplore menu={menu} close={closeMenu} />
              </ExploreSelection.Provider>
            </PopoverContent>
          </Popover>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-3">
          <DesktopSearchTrigger />
          <HeaderUser />
        </div>
      </div>
    </nav>
  );
}
