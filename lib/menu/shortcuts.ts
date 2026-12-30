import { flattenLinks } from "@/lib/menu.flatten";
import { isRecentRouteEligible } from "@/lib/menu.recents";
import type { NavItem } from "@/types/nav";

export function publicDestinations(tree: NavItem[]) {
  function eligible(nodes: NavItem[]): NavItem[] {
    return nodes.flatMap<NavItem>((node) => {
      if (node.hidden || node.requires?.length || node.featureKey) return [];
      if (node.kind === "group" || node.kind === "persona")
        return [{ ...node, children: eligible(node.children ?? []) }];
      return node.kind === "link" &&
        isRecentRouteEligible(node.href) &&
        /^\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/i.test(node.href) &&
        !/(?:^|\/)admin(?:\/|$)/i.test(node.href)
        ? [node]
        : [];
    });
  }
  return new Map(flattenLinks(eligible(tree)).map((link) => [link.href, link]));
}
