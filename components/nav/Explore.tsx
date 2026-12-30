"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronRight, ExternalLink } from "lucide-react";
import { ExploreSelection } from "./useExploreMeasurement";
import { destinationCopy } from "@/lib/menu/destination-copy";
import {
  exploreContext,
  nextDestination,
  type ExploreMenu,
  type Destination,
  type Topic,
} from "@/lib/menu/explore";
import { cn } from "@/lib/utils";
import { DestinationLabel } from "./DestinationLabel";
import { handleSameRouteNoop, isSameRoute } from "./sameRoute";

import { ExplorePins, Pins, PinButton } from "./ExplorePins";
const row =
  "flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-[color:var(--ink)] no-underline hover:bg-[color:var(--surface-page)] focus-visible:outline-2 focus-visible:outline-[color:var(--blue)]";
export function Chronicles({ menu }: { menu: ExploreMenu }) {
  const path = usePathname();
  const link = menu.chronicles;
  if (!link) return null;
  return (
    <Link
      href={link.href}
      aria-current={path === link.href ? "page" : undefined}
      className="inline-flex min-h-11 items-center rounded-lg px-1 font-semibold !text-white !no-underline hover:bg-white/10 lg:px-3"
    >
      Chronicles
    </Link>
  );
}
export function Shortcuts({ close }: { close: () => void }) {
  const select = React.useContext(ExploreSelection);
  const state = React.useContext(Pins);
  const pins = state?.pins ?? [];
  const recent = state?.recent ?? [];
  function section(title: string, links: typeof recent, favorite: boolean) {
    if (!links.length) return null;
    return (
      <section
        aria-label={title}
        className="mb-2 border-b border-[color:var(--border-subtle)] pb-1"
      >
        <div className="flex items-center justify-between pl-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[color:var(--blue-contrast)]">
            {title}
          </h3>
          {!favorite && (
            <button
              className="min-h-11 px-2 text-xs underline"
              aria-label="Clear recent destinations on this device"
              onClick={(e) => {
                e.currentTarget
                  .closest("section")
                  ?.parentElement?.querySelector<HTMLElement>(
                    "[data-explore-topic]",
                  )
                  ?.focus();
                state?.clear();
              }}
            >
              Clear
            </button>
          )}
        </div>
        {links.map((link) => (
          <div className="flex items-center" key={link.href}>
            <Link
              className={cn(
                row,
                "min-w-0 !text-[color:var(--ink)] !no-underline",
              )}
              href={link.href}
              aria-description={link.hint}
              onClick={(e) => {
                if (
                  e.metaKey ||
                  e.ctrlKey ||
                  e.altKey ||
                  e.shiftKey ||
                  e.button !== 0
                )
                  return;
                select(favorite ? "favorite" : "recent");
                close();
              }}
            >
              <DestinationLabel hint={link.hint}>{link.label}</DestinationLabel>
            </Link>
            {favorite && <PinButton href={link.href} favorite />}
          </div>
        ))}
      </section>
    );
  }
  return (
    <>
      {section("Favorites on this device", pins, true)}
      {section("Recent destinations", recent, false)}
    </>
  );
}
export function Topics({
  menu,
  selected,
  onSelect,
}: {
  menu: ExploreMenu;
  selected?: Topic;
  onSelect: (topic: Topic) => void;
}) {
  return menu.sections.map((topic) => (
    <button
      type="button"
      key={topic.persona}
      data-explore-topic=""
      data-testid={"topic-" + topic.persona}
      aria-pressed={topic === selected}
      className={cn(
        row,
        "my-1 py-3",
        topic === selected &&
          "bg-[color:var(--blue)] !text-white hover:bg-[color:var(--blue)]",
      )}
      onClick={() => onSelect(topic)}
    >
      <span className="flex-1 font-semibold">
        {topic.title}
        <span className="block text-xs font-normal opacity-80">
          {topic.persona}
        </span>
      </span>
      <ChevronRight aria-hidden className="size-4" />
    </button>
  ));
}
export function Destinations({
  menu,
  topic,
  close,
}: {
  menu: ExploreMenu;
  topic?: Topic;
  close: () => void;
}) {
  const path = usePathname() ?? "/";
  const query = useSearchParams()?.toString();
  const current = exploreContext(menu, path)?.current;
  const owner = topic?.persona ?? "shaolin";
  const shortcuts = React.useContext(Pins);
  const next =
    shortcuts &&
    nextDestination(path, owner, shortcuts.catalog, [
      ...shortcuts.pins,
      ...shortcuts.recent,
    ]);
  const select = React.useContext(ExploreSelection);
  function click(
    e: React.MouseEvent<HTMLAnchorElement>,
    link: Destination,
    suggested: boolean,
  ) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.button !== 0)
      return;
    if (
      link.kind === "link" &&
      isSameRoute(query ? path + "?" + query : path, link.href)
    )
      return handleSameRouteNoop(e, close);
    select(
      suggested
        ? "suggestion"
        : link.kind === "link" && link.href === "/" + owner + "/releases"
          ? "release"
          : "directory",
    );
    close();
  }
  const groups =
    topic?.groups ??
    (menu.archive.length ? [{ title: "Chronicles", links: menu.archive }] : []);
  return groups.map(({ title, links }) => (
    <section key={title} className="mb-3">
      <div className="flex items-center justify-between">
        <h3 className="px-3 pt-2 text-xs font-semibold uppercase tracking-wider text-[color:var(--blue-contrast)]">
          {title}
        </h3>
        {!topic && menu.chronicles && <PinButton href={menu.chronicles.href} />}
      </div>
      <div
        className={
          topic && title !== "What’s new" ? "grid lg:grid-cols-2" : "grid"
        }
      >
        {links.map((link) => {
          const suggested = next?.href === link.href ? next.reason : undefined;
          const external = link.kind === "external";
          const hint = external
            ? undefined
            : (link.latestRelease ?? destinationCopy(link.href)?.hint);
          return (
            <div key={link.id} className="flex min-w-0 items-center">
              <Link
                href={link.href}
                target={external ? (link.target ?? "_blank") : undefined}
                rel={external ? "noopener noreferrer" : undefined}
                data-testid={
                  link.href === "/" + owner
                    ? "nav-menu-" + owner + "-overview"
                    : "menu-item-" + (link.featureKey ?? link.id)
                }
                aria-description={suggested ?? hint}
                aria-current={current === link ? "page" : undefined}
                className={cn(
                  row,
                  "min-w-0 !text-[color:var(--ink)] !no-underline",
                  suggested && "bg-[color:var(--surface-page)]",
                  current === link &&
                    "bg-[color:var(--surface-page)] !underline",
                )}
                onClick={(e) => click(e, link, !!suggested)}
              >
                <DestinationLabel hint={suggested ?? hint}>
                  {link.label}
                </DestinationLabel>
                {link.badge && (
                  <span className="text-xs">{link.badge.text}</span>
                )}
                {link.hotkey && <kbd>{link.hotkey}</kbd>}
                {external && <ExternalLink aria-hidden className="size-4" />}
              </Link>
              {!external && <PinButton href={link.href} />}
            </div>
          );
        })}
      </div>
    </section>
  ));
}
export function DesktopExplore({
  menu,
  close,
}: {
  menu: ExploreMenu;
  close: () => void;
}) {
  const path = usePathname() ?? "/";
  const [selected, setSelected] = React.useState(
    exploreContext(menu, path)?.persona,
  );
  const topic = menu.sections.find((s) => s.persona === selected);
  return (
    <ExplorePins menu={menu}>
      <div className="grid grid-cols-[15rem_1fr]">
        <div className="max-h-[70dvh] overflow-y-auto overscroll-contain border-r border-[color:var(--border-subtle)] p-3">
          <Shortcuts close={close} />
          <Topics
            menu={menu}
            selected={topic}
            onSelect={(s) => setSelected(s.persona)}
          />
          <Destinations menu={menu} close={close} />
        </div>
        <div
          key={selected}
          className="max-h-[70dvh] overflow-y-auto overscroll-contain p-4"
        >
          {topic ? (
            <>
              <h2 className="px-3 text-lg font-semibold">{topic.title}</h2>
              <Destinations menu={menu} topic={topic} close={close} />
            </>
          ) : (
            <div className="p-4">
              <h2 className="text-xl font-semibold">Explore tullyelly</h2>
              <p className="mt-2">Choose a topic to see its pages.</p>
            </div>
          )}
        </div>
      </div>
    </ExplorePins>
  );
}
