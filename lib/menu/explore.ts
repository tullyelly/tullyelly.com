import {
  getPersonaReleaseLogHref,
  isPersonaReleaseFeed,
} from "@/lib/persona-release-feeds";
import { __normalizeMenuPath } from "@/lib/menu.index";
import type { NavItem, Persona } from "@/types/nav";

export type Destination = Extract<NavItem, { kind: "link" | "external" }>;
export type Topic = {
  persona: Persona;
  title: string;
  groups: { title: string; links: Destination[] }[];
};

// Presentation only. Unclassified links stay with their published owner.
const topics: [Persona, string][] = [
  ["cardattack", "Trading cards"],
  ["theabbott", "Music"],
  ["unclejimmy", "Family, hobbies & reviews"],
  ["mark2", "Plans & prototypes"],
  ["tullyelly", "About the site"],
];

function groupFor(persona: Persona, href: string) {
  const path = href.split(/[?#]/)[0].replace(/\/+$/, "");
  if (path === "/" + persona) return "Overview";
  if (
    isPersonaReleaseFeed(persona) &&
    href === getPersonaReleaseLogHref(persona)
  )
    return "What’s new";
  const slug = path.split("/").pop();
  if (persona === "cardattack") {
    switch (slug) {
      case "homies":
      case "clans":
      case "categories":
      case "set-collector":
        return "Collection";
      case "tcdb-trades":
      case "tcdb-trade-partners":
      case "hof":
        return "Trading";
      case "lcs":
      case "usps":
        return "Places";
    }
  }
  if (persona === "unclejimmy") {
    switch (slug) {
      case "squad":
      case "squads":
      case "fam":
        return "Family";
      case "bricks":
      case "volleyball":
      case "cute-stamps":
      case "hug-ball":
        return "Hobbies";
      case "call-a-save-point":
      case "golden-age":
      case "table-schema":
        return "Reviews";
    }
  }
  return "Explore";
}

export function buildExplore(tree: NavItem[]) {
  const byOwner = new Map<Persona, Destination[]>();
  function visit(nodes: NavItem[], owner?: Persona) {
    for (const node of nodes) {
      if (node.hidden) continue;
      if (node.kind === "persona") visit(node.children ?? [], node.persona);
      else if (node.kind === "group") visit(node.children, owner);
      else if (owner && node.href) {
        const links = byOwner.get(owner) ?? [];
        if (!links.some((link) => link.href === node.href)) links.push(node);
        byOwner.set(owner, links);
      }
    }
  }
  visit(tree);
  const stories = byOwner.get("shaolin") ?? [];
  const chronicles = stories.find((link) => link.href === "/shaolin");
  const sections: Topic[] = [];
  for (const [persona, title] of topics) {
    const groups = new Map<string, Destination[]>();
    for (const link of byOwner.get(persona) ?? []) {
      const name = groupFor(persona, link.href);
      const group = groups.get(name) ?? [];
      group.push(link);
      groups.set(name, group);
    }
    if (groups.size)
      sections.push({
        persona,
        title,
        groups: Array.from(groups, ([title, links]) => ({ title, links })),
      });
  }
  return {
    tree,
    chronicles,
    archive: stories.filter((link) => link !== chronicles),
    sections,
  };
}
export type ExploreMenu = ReturnType<typeof buildExplore>;

// Landing pages are exact-only. Otherwise a missing directory would
// silently inherit its parent persona, even after access was removed.
export function exploreContext(menu: ExploreMenu, pathname: string) {
  const path = __normalizeMenuPath(pathname);
  if (!path || path === "/" || path === "/search") return null;
  let best: { persona: Persona; current: Destination | null } | null = null;
  let length = 0;
  for (const section of [
    ...menu.sections,
    {
      persona: "shaolin" as const,
      groups: [{ links: [menu.chronicles, ...menu.archive] }],
    },
  ]) {
    for (const group of section.groups) {
      for (const link of group.links) {
        if (link?.kind !== "link") continue;
        const href = __normalizeMenuPath(link.href);
        if (!href) continue;
        if (path === href) return { persona: section.persona, current: link };
        if (
          href.length > length &&
          href.startsWith("/" + section.persona + "/") &&
          path.startsWith(href + "/")
        ) {
          best = { persona: section.persona, current: null };
          length = href.length;
        }
      }
    }
  }
  return best;
}

// Directory context is evidence for a browsing route, never for membership.
export function nextDestination(
  path: string,
  persona: Persona,
  allowed: ReadonlyMap<string, unknown>,
  shortcuts: readonly { href: string }[],
) {
  const match = /^\/(cardattack|theabbott)\/homies\/[a-z0-9_-]+\/?$/i.exec(
    path,
  );
  if (!match || match[1] !== persona || !allowed.has("/" + persona + "/homies"))
    return;
  const next =
    persona === "cardattack"
      ? {
          href: "/cardattack/clans",
          reason: "Sports teams · Find more players by team.",
        }
      : {
          href: "/theabbott/crates",
          reason: "Albums and songs · Discover artists by album.",
        };
  if (
    allowed.has(next.href) &&
    !shortcuts.some((link) => link.href === next.href)
  )
    return next;
}
