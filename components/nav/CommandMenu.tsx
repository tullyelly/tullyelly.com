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
import {
  useSearchSuggestions,
  type Suggestion,
} from "@/components/navigation/useSearchSuggestions";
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

type PersonaGroup = {
  key: string;
  label: string;
  items: FlatLink[];
};

const GENERAL_PERSONA_KEY = "__general";
const GENERAL_PERSONA_LABEL = "General";

function Icon({ name, className }: { name?: string; className?: string }) {
  if (!name) return null;
  const maybeIcon = Lucide[name as keyof typeof Lucide];
  if (typeof maybeIcon !== "function") return null;
  const Component = maybeIcon as React.ComponentType<{ className?: string }>;
  return <Component className={className} aria-hidden="true" />;
}

function buildPersonaGroups(flat: FlatLink[]): PersonaGroup[] {
  const order: string[] = [];
  const lookup = new Map<string, PersonaGroup>();

  for (const link of flat) {
    const key = link.persona?.id ?? GENERAL_PERSONA_KEY;
    if (!lookup.has(key)) {
      lookup.set(key, {
        key,
        label: link.persona?.label ?? GENERAL_PERSONA_LABEL,
        items: [],
      });
      order.push(key);
    }
    const group = lookup.get(key);
    if (group) {
      group.items.push(link);
    }
  }

  return order.map((key) => {
    const group = lookup.get(key);
    if (!group) {
      return {
        key,
        label: GENERAL_PERSONA_LABEL,
        items: [],
      } satisfies PersonaGroup;
    }
    return group;
  });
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

function suggestionGroups(items: Suggestion[]) {
  const groups = new Map<string, Suggestion[]>();
  for (const item of items) {
    const heading = item.group ?? "People and groups";
    const rows = groups.get(heading) ?? [];
    rows.push(item);
    groups.set(heading, rows);
  }
  return Array.from(groups, ([heading, rows]) => ({ heading, rows }));
}

export default function CommandMenu() {
  const { open, setOpen, items, restoreFocus } = useCommandMenu();
  const router = useRouter();
  const flat = React.useMemo(() => flattenLinks(items), [items]);
  const prevOpenRef = React.useRef(open);
  const lastSearchLen = React.useRef<number | null>(null);
  const [searchQuery, setSearchQuery] = React.useState("");
  const suggestions = useSearchSuggestions(open ? searchQuery : "");
  const deliberate = React.useRef(false);
  const openViaTest = React.useCallback(() => setOpen(true), [setOpen]);

  React.useEffect(() => {
    if (open && !prevOpenRef.current) {
      analytics.track("menu.cmdk.open");
    }
    prevOpenRef.current = open;
    if (!open) {
      lastSearchLen.current = null;
      setSearchQuery("");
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

  const personaGroups = React.useMemo(() => {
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
    return buildPersonaGroups(ranked.slice(0, 6).map((item) => item.link));
  }, [flat, searchQuery]);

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

      const personaLabel = link.persona?.label ?? GENERAL_PERSONA_LABEL;
      const menuItemTestId = link.featureKey
        ? `menu-item-${link.featureKey}`
        : `menu-item-${link.id}`;

      return (
        <CommandItem
          key={`${link.kind}:${link.id}`}
          value={[link.label, personaLabel, link.keywords.join(" "), link.href]
            .filter(Boolean)
            .join(" ")}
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

    if (isSearching && personaGroups.length) {
      nodes.push({
        key: "all",
        element: (
          <>
            {personaGroups.map((group) => (
              <CommandGroup key={group.key} heading={group.label}>
                {group.items.map((link) => renderItem(link))}
              </CommandGroup>
            ))}
          </>
        ),
      });
    }

    return nodes;
  }, [featured, personaGroups, recentLinks, renderItem, searchQuery]);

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
        shouldFilter={false}
        loop
        onKeyDownCapture={(event) => {
          if (event.target instanceof HTMLButtonElement) {
            event.stopPropagation();
            return;
          }
          if (["ArrowDown", "ArrowUp"].includes(event.key))
            deliberate.current = true;
          if (
            event.key === "Enter" &&
            searchQuery.trim() &&
            !deliberate.current &&
            !event.nativeEvent.isComposing
          ) {
            event.preventDefault();
            event.stopPropagation();
            handleSiteSearch();
          }
        }}
        data-testid="cmdk"
        data-state={open ? "open" : "closed"}
        className="bg-[var(--surface)] text-[var(--text)]"
      >
        <CommandInput
          value={searchQuery}
          maxLength={120}
          enterKeyHint="search"
          placeholder="Find a page or search tullyelly…"
          onValueChange={(value) => {
            deliberate.current = false;
            setSearchQuery(value);
            const trimmed = value.trim();
            const length = trimmed.length;
            if (lastSearchLen.current === length) return;
            lastSearchLen.current = length;
            analytics.track("menu.cmdk.search", { qLen: length });
          }}
        />
        <span role="status" className="sr-only">
          {suggestions
            ? suggestions.items.length + " additional suggestions"
            : ""}
        </span>
        <CommandList className="max-h-[min(52dvh,26rem)]">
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
            <p className="px-2 text-sm">Matches for {suggestions.correction}</p>
          )}
          {suggestions &&
            suggestionGroups(suggestions.items).map(({ heading, rows }) => (
              <CommandGroup key={heading} heading={heading}>
                {rows.map((item) => {
                  const go = (href: string) => {
                    setOpen(false);
                    searchSelected(
                      "suggestions",
                      undefined,
                      suggestions.items.indexOf(item) + 1,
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
          {searchQuery.trim() ? (
            <div className="sticky bottom-0 mt-2 border-t border-black/10 bg-[var(--surface)] pt-2">
              <CommandGroup heading="Search the whole site" className="mb-0">
                <CommandItem
                  value={`Search all tullyelly ${searchQuery}`}
                  onSelect={handleSiteSearch}
                  className="font-medium text-[color:var(--blue-contrast)]"
                >
                  <Icon name="Search" className="mr-2 size-4" />
                  <span className="truncate">
                    Search all tullyelly for &quot;{searchQuery.trim()}&quot;
                  </span>
                  <Icon name="ArrowRight" className="ml-auto size-4" />
                </CommandItem>
              </CommandGroup>
            </div>
          ) : null}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
