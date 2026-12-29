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
  if (path.endsWith("/releases")) return "Release log";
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
    chronicles,
    archive: stories.filter((link) => link !== chronicles),
    sections,
  };
}
export type ExploreMenu = ReturnType<typeof buildExplore>;
