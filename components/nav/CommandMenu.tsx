"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Route } from "next";
import type { NavItem } from "@/types/nav";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import * as Lucide from "lucide-react";
import { useSearchSuggestions } from "@/components/navigation/useSearchSuggestions";
import { shortlist, type Suggestion } from "@/lib/search/suggestions";
import { normalize, scoreFields } from "@/lib/search/matching";
import { searchSelected } from "@/lib/search/metrics";
import { analytics } from "@/lib/analytics";
import { flattenLinks, type FlatLink } from "@/lib/menu.flatten";
import { recordRecentVisit } from "@/lib/menu.recents";
import { useRecentDestinations } from "./useRecentDestinations";
import { TEST_MENU_ITEMS } from "@/lib/menu.test-data";
import { isTestMenuModeEnabled } from "@/lib/escape-hatches";

const TEST_MODE = isTestMenuModeEnabled();

type Ctx = {
  open: boolean;
  setOpen(value: boolean): void;
  toggle(): void;
  items: NavItem[];
  restoreFocus(): void;
};
const CommandMenuContext = React.createContext<Ctx | null>(null);

export function CommandMenuProvider({
  items,
  children,
}: {
  items: NavItem[];
  children: React.ReactNode;
}) {
  const [open, setOpenState] = React.useState(false);
  const openRef = React.useRef(false);
  const lastTriggerRef = React.useRef<HTMLElement | null>(null);

  const captureActiveElement = React.useCallback(() => {
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      active !== document.body &&
      active.tagName !== "BODY"
    ) {
      lastTriggerRef.current = active;
    } else {
      lastTriggerRef.current = null;
    }
  }, []);

  const setOpen = React.useCallback(
    (value: boolean) => {
      if (value && !openRef.current) {
        captureActiveElement();
      }
      openRef.current = value;
      setOpenState(value);
    },
    [captureActiveElement],
  );

  const toggle = React.useCallback(() => {
    setOpen(!openRef.current);
  }, [setOpen]);

  const restoreFocus = React.useCallback(() => {
    // A rapid reopen must not let the previous scope's delayed cleanup take focus.
    if (openRef.current) return;
    const previous = lastTriggerRef.current;
    lastTriggerRef.current = null;
    const active = document.activeElement;
    // Non-modal outside interactions should keep their newly focused target.
    if (
      active instanceof HTMLElement &&
      active !== document.body &&
      active.isConnected &&
      !active.closest("[data-overlay-root]")
    )
      return;

    const candidates = [
      previous,
      document.querySelector<HTMLElement>('[data-testid="nav-mobile-search"]'),
      document.querySelector<HTMLElement>('[data-testid="nav-desktop-search"]'),
      document.querySelector<HTMLElement>("main"),
    ];
    for (const target of candidates) {
      if (
        !target?.isConnected ||
        target.closest('[hidden], [inert], [aria-hidden="true"]') ||
        target.matches(":disabled")
      )
        continue;
      const hadTabIndex = target.hasAttribute("tabindex");
      if (target.tagName === "MAIN" && !hadTabIndex) target.tabIndex = -1;
      target.focus({ preventScroll: true });
      if (document.activeElement !== target) continue;
      if (target.tagName === "MAIN" && !hadTabIndex) {
        target.addEventListener(
          "blur",
          () => target.removeAttribute("tabindex"),
          { once: true },
        );
      }
      if (document.activeElement === target) return;
    }
  }, []);
  const pathname = usePathname();
  const previousPathname = React.useRef(pathname);
  const resolvedItems = React.useMemo(() => {
    if (items.length) return items;
    if (TEST_MODE) return TEST_MENU_ITEMS;
    return items;
  }, [items]);

  React.useEffect(() => {
    if (previousPathname.current !== pathname) {
      previousPathname.current = pathname;
      setOpen(false);
    }
  }, [pathname, setOpen]);

  React.useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const platform = globalThis.navigator?.platform ?? "";
      const isMod = /Mac|iPhone|iPad/i.test(platform)
        ? event.metaKey
        : event.ctrlKey;
      if (!isMod) return;
      if (event.key === "k" || event.key === "K") {
        event.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [toggle]);

  const ctx: Ctx = {
    open,
    setOpen,
    toggle,
    items: resolvedItems,
    restoreFocus,
  };

  return (
    <CommandMenuContext.Provider value={ctx}>
      {children}
    </CommandMenuContext.Provider>
  );
}

export function useCommandMenu() {
  const ctx = React.useContext(CommandMenuContext);
  if (!ctx) {
    throw new Error("useCommandMenu must be used within CommandMenuProvider");
  }
  return ctx;
}

const GENERAL_PERSONA_LABEL = "General";

function Icon({ name, className }: { name?: string; className?: string }) {
  if (!name) return null;
  const maybeIcon = Lucide[name as keyof typeof Lucide];
  if (typeof maybeIcon !== "function") return null;
  const Component = maybeIcon as React.ComponentType<{ className?: string }>;
  return <Component className={className} aria-hidden="true" />;
}

function buildHotkeyLookup(flat: FlatLink[]): Map<number, FlatLink> {
  const map = new Map<number, FlatLink>();
  for (const link of flat) {
    if (!link.hotkeyIndex) continue;
    if (!map.has(link.hotkeyIndex)) {
      map.set(link.hotkeyIndex, link);
    }
  }
  return map;
}

type MenuMatch = Suggestion & { link?: FlatLink };
function suggestionGroups(items: MenuMatch[]) {
  const groups: { heading: string; rows: MenuMatch[] }[] = [];
  for (const item of items) {
    const heading = item.group ?? "People and groups";
    const previous = groups.at(-1);
    if (previous?.heading === heading) previous.rows.push(item);
    else groups.push({ heading, rows: [item] });
  }
  return groups;
}

export default function CommandMenu() {
  const { open, setOpen, items, restoreFocus } = useCommandMenu();
  const router = useRouter();
  const flat = React.useMemo(() => flattenLinks(items), [items]);
  const prevOpenRef = React.useRef(open);
  const lastSearchLen = React.useRef<number | null>(null);
  const [searchQuery, setSearchQuery] = React.useState("");
  const commandRef = React.useRef<HTMLDivElement>(null);
  const [choice, setChoice] = React.useState("site-search");
  const suggestions = useSearchSuggestions(open ? searchQuery : "");

  const openViaTest = React.useCallback(() => setOpen(true), [setOpen]);

  React.useEffect(() => {
    if (open && !prevOpenRef.current) {
      analytics.track("menu.cmdk.open");
    }
    prevOpenRef.current = open;
    if (!open) {
      lastSearchLen.current = null;
      setSearchQuery("");
      setChoice("site-search");
    }
  }, [open]);

  React.useEffect(() => {
    if (!TEST_MODE) return;
    if (typeof globalThis === "undefined") return;
    const scope = globalThis as any;
    const target = scope.__navTest ?? {};
    target.openCmdk = openViaTest;
    scope.__navTest = target;
    return () => {
      if (scope.__navTest?.openCmdk === openViaTest) {
        delete scope.__navTest.openCmdk;
      }
    };
  }, [openViaTest]);

  const featured = React.useMemo(
    () => flat.filter((link) => link.featured),
    [flat],
  );

  const hotkeyLookup = React.useMemo(() => buildHotkeyLookup(flat), [flat]);

  const recentLinks = useRecentDestinations(items, open).filter(
    (link) => !link.featured,
  );

  const matches = React.useMemo(() => {
    const query = normalize(searchQuery);
    if (!query) return [];
    const ranked = flat
      .map((link) => ({
        link,
        score: scoreFields(
          link.label,
          link.keywords,
          [link.href, link.hint ?? "", link.persona?.label ?? ""],
          query,
        ),
      }))
      .filter((item) => item.score > 0)
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.link.label.localeCompare(b.link.label) ||
          a.link.href.localeCompare(b.link.href),
      );
    const remote = suggestions?.items ?? [];
    const destinations = new Set(remote.flatMap((r) => [r.href, r.archive]));
    const local = ranked
      .filter(({ link }) => !destinations.has(link.href))
      .map(({ link, score }) => ({
        link,
        priority: score,
        href: link.href,
        title: link.label,
        group: link.persona?.label ?? GENERAL_PERSONA_LABEL,
      }));
    return shortlist<MenuMatch>([...local, ...remote]);
  }, [flat, searchQuery, suggestions]);

  // A delayed response can remove a whole group before cmdk observes its selected item.
  if (
    searchQuery.trim() &&
    choice !== "site-search" &&
    !matches.some((item) => item.href === choice || item.archive === choice)
  )
    setChoice("site-search");

  // cmdk updates aria-activedescendant on keyboard movement, but a controlled
  // fallback after an async removal can leave the old, detached option ID.
  React.useLayoutEffect(() => {
    const root = commandRef.current;
    if (!root || !searchQuery.trim()) return;
    const option = Array.from(
      root.querySelectorAll<HTMLElement>("[cmdk-item]"),
    ).find((node) => node.dataset.value === choice);
    if (!option) return;
    for (const element of root.querySelectorAll("[cmdk-input],[cmdk-list]")) {
      element.setAttribute("aria-activedescendant", option.id);
    }
    if (choice !== "site-search") option.scrollIntoView({ block: "nearest" });
  }, [choice, matches, searchQuery]);

  const handleSelect = React.useCallback(
    (link: FlatLink) => {
      recordRecentVisit({
        href: link.href,
        title: link.label,
        ...(link.persona?.label ? { category: link.persona.label } : {}),
      });

      analytics.track("menu.cmdk.select", {
        path: link.id.startsWith("story:") ? null : link.href.split(/[?#]/)[0],
        featureKey: link.featureKey ?? null,
        persona: link.persona?.id ?? null,
      });

      setOpen(false);

      if (link.kind === "external") {
        const win = globalThis.window;
        if (win) {
          if (link.target === "_blank") {
            win.open(link.href, "_blank", "noopener");
          } else {
            win.location.assign(link.href);
          }
        }
        return;
      }

      router.push(link.href as Route);
    },
    [router, setOpen],
  );

  const handleSiteSearch = React.useCallback(() => {
    const query = searchQuery.trim();
    if (!query) return;
    setOpen(false);
    router.push(`/search?q=${encodeURIComponent(query)}` as Route);
  }, [router, searchQuery, setOpen]);

  React.useEffect(() => {
    if (!open) return;
    const handleNumberHotkey = (event: KeyboardEvent) => {
      const platform = globalThis.navigator?.platform ?? "";
      const isMod = /Mac|iPhone|iPad/i.test(platform)
        ? event.metaKey
        : event.ctrlKey;
      if (!isMod) return;

      const value = Number.parseInt(event.key, 10);
      if (!Number.isFinite(value)) return;

      const link = hotkeyLookup.get(value);
      if (!link) return;

      event.preventDefault();
      handleSelect(link);
    };

    window.addEventListener("keydown", handleNumberHotkey);
    return () => window.removeEventListener("keydown", handleNumberHotkey);
  }, [handleSelect, hotkeyLookup, open]);

  const renderItem = React.useCallback(
    (link: FlatLink) => {
      const contextLabels = link.pathLabels
        .slice(0, -1)
        .filter((label) => label !== link.persona?.label);
      const contextText = contextLabels.join(" / ");

      const menuItemTestId = link.featureKey
        ? `menu-item-${link.featureKey}`
        : `menu-item-${link.id}`;

      return (
        <CommandItem
          key={`${link.kind}:${link.id}`}
          value={link.href}
          keywords={link.keywords}
          aria-description={link.hint}
          onSelect={() => handleSelect(link)}
          data-featured={link.featured ? "true" : undefined}
          data-testid={menuItemTestId}
        >
          {link.icon ? (
            <span className="mr-2 inline-flex size-6 items-center justify-center rounded-md bg-[color:var(--surface-page)] text-[color:var(--blue-contrast)]">
              <Icon name={link.icon} className="size-3.5" />
            </span>
          ) : null}
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{link.label}</span>
            {link.hint ? (
              <span className="block text-xs opacity-80">
                <span className="sr-only">
                  {contextText || link.persona?.label}
                </span>
                <span aria-hidden="true">{link.hint}</span>
              </span>
            ) : contextText ? (
              <span className="block truncate text-xs opacity-60">
                {contextText}
              </span>
            ) : link.persona ? (
              <span className="block truncate text-xs opacity-60">
                {link.persona.label}
              </span>
            ) : null}
          </span>
          {link.badge ? (
            <span
              className="ml-2 rounded border px-1.5 py-0.5 text-[10px] uppercase tracking-wide opacity-80"
              data-tone={link.badge.tone}
              data-type={link.badge.type}
            >
              {link.badge.text}
            </span>
          ) : null}
          {link.hotkey ? (
            <CommandShortcut>{link.hotkey}</CommandShortcut>
          ) : null}
        </CommandItem>
      );
    },
    [handleSelect],
  );

  const sections = React.useMemo(() => {
    const nodes: Array<{ key: string; element: React.ReactNode }> = [];
    const isSearching = searchQuery.trim().length > 0;

    if (!isSearching && featured.length) {
      nodes.push({
        key: "featured",
        element: (
          <CommandGroup heading="Featured">
            {featured.map((link) => renderItem(link))}
          </CommandGroup>
        ),
      });
    }

    if (!isSearching && recentLinks.length) {
      nodes.push({
        key: "recent",
        element: (
          <CommandGroup heading="Recently Viewed">
            {recentLinks.map((link) => renderItem(link))}
          </CommandGroup>
        ),
      });
    }

    return nodes;
  }, [featured, recentLinks, renderItem, searchQuery]);

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        restoreFocus();
      }}
    >
      <Command
        ref={commandRef}
        shouldFilter={false}
        loop
        label="Search tullyelly"
        value={searchQuery.trim() ? choice : undefined}
        onValueChange={setChoice}
        disablePointerSelection
        onKeyDownCapture={(event) => {
          if (
            event.target instanceof HTMLButtonElement &&
            event.key !== "Escape"
          )
            event.stopPropagation();
        }}
        data-testid="cmdk"
        data-state={open ? "open" : "closed"}
        className="h-auto max-h-[inherit] bg-[var(--surface)] text-[var(--text)]"
      >
        <CommandInput
          value={searchQuery}
          maxLength={120}
          enterKeyHint="search"
          placeholder="Find a page or search tullyelly…"
          onValueChange={(value) => {
            setChoice("site-search");
            setSearchQuery(value);
            const trimmed = value.trim();
            const length = trimmed.length;
            if (lastSearchLen.current === length) return;
            lastSearchLen.current = length;
            analytics.track("menu.cmdk.search", { qLen: length });
          }}
        />
        <span role="status" className="sr-only">
          {suggestions ? matches.length + " suggestions" : ""}
        </span>
        <CommandList className="flex min-h-0 max-h-none flex-col overflow-hidden p-0 [&_[cmdk-list-sizer]]:flex [&_[cmdk-list-sizer]]:min-h-0 [&_[cmdk-list-sizer]]:flex-col">
          {/* cmdk selects the first option on edits. Keep that default in the stationary footer. */}
          {searchQuery.trim() && (
            <CommandItem
              value="site-search"
              onSelect={handleSiteSearch}
              className="order-last mt-2 shrink-0 gap-2 border border-[var(--border-subtle)] text-sm font-semibold text-[var(--bucks-green)]"
            >
              <Lucide.Search aria-hidden className="size-4 shrink-0" />
              <span className="truncate">
                See all results
                <span className="max-[360px]:sr-only">
                  {" "}
                  for &quot;{searchQuery.trim()}&quot;
                </span>
              </span>
              <Lucide.CornerDownLeft
                aria-hidden
                className="ml-auto size-4 shrink-0"
              />
            </CommandItem>
          )}
          <div
            data-suggestion-scroll=""
            className="max-h-[min(58dvh,29rem)] min-h-0 overflow-y-auto overscroll-contain"
          >
            <CommandEmpty>
              {searchQuery.trim()
                ? "No navigation matches."
                : "Start typing to find a destination."}
            </CommandEmpty>
            {sections.map((section, index) => (
              <React.Fragment key={section.key}>
                {section.element}
                {index < sections.length - 1 ? <CommandSeparator /> : null}
              </React.Fragment>
            ))}
            {suggestions?.correction && (
              <p className="px-2 text-sm">
                Matches for {suggestions.correction}
              </p>
            )}
            {suggestionGroups(matches).map(({ heading, rows }) => (
              <CommandGroup key={rows[0].href} heading={heading}>
                {rows.map((item) => {
                  if (item.link) return renderItem(item.link);
                  const go = (href: string) => {
                    setOpen(false);
                    searchSelected(
                      "suggestions",
                      undefined,
                      matches.indexOf(item) + 1,
                    );
                    router.push(href as Route);
                  };
                  const Mark = item.action
                    ? /Squad|Clan/.test(item.detail ?? "")
                      ? Lucide.Users
                      : Lucide.User
                    : item.group === "Chronicles"
                      ? Lucide.BookOpen
                      : Lucide.FileText;
                  return (
                    <div
                      key={item.href}
                      role="presentation"
                      className="flex items-center gap-1"
                    >
                      <CommandItem
                        value={item.href}
                        aria-label={
                          item.action
                            ? item.title +
                              ", " +
                              item.detail +
                              ", " +
                              item.action
                            : undefined
                        }
                        onSelect={() => go(item.href)}
                        className="min-w-0 flex-1 gap-2"
                      >
                        <Mark
                          aria-hidden
                          className="size-4 shrink-0 text-[var(--bucks-green)]"
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold leading-tight [overflow-wrap:anywhere]">
                            {item.title}
                          </span>
                          <span className="block text-xs opacity-80">
                            {item.detail}
                            {item.action === "Tagged stories"
                              ? " · Tagged stories"
                              : ""}
                          </span>
                        </span>
                      </CommandItem>
                      {item.archive && (
                        <CommandItem
                          value={item.archive}
                          aria-label={
                            "Tagged stories for " +
                            item.title +
                            ", " +
                            item.detail
                          }
                          className="max-w-20 justify-center text-center text-xs font-semibold text-[var(--bucks-green)] sm:max-w-none"
                          onSelect={() => go(item.archive!)}
                        >
                          Tagged stories
                        </CommandItem>
                      )}
                    </div>
                  );
                })}
              </CommandGroup>
            ))}
          </div>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
