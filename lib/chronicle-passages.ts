import type { AlterEgo, MdxNode } from "./alterEgo";
import { normalizeSetCollectorSlug } from "./set-collector-types";
import { getReleaseSectionHref } from "./release-section-anchor";

export type Passage = {
  ordinal: number;
  offset?: number;
  persona: AlterEgo;
  trade?: string;
  heading?: string;
};
export type Passages = {
  sections: Passage[];
  mentions: { slug: string; ordinal?: number }[];
};

function literal(node: MdxNode, name: string) {
  const attrs = node.attributes ?? [];
  if (attrs.some((a) => a.type === "mdxJsxExpressionAttribute")) return;
  const matches = attrs.filter((a) => a.name === name);
  const value = matches[0]?.value;
  return matches.length === 1 && typeof value === "string"
    ? value.trim() || undefined
    : undefined;
}

// Walk the same validated JSX nodes as persona inference, retaining repeats.
export function inferPassages(tree: MdxNode): Passages {
  const sections: Passage[] = [];
  const mentions: Passages["mentions"] = [];
  function visit(node: MdxNode, section?: Passage) {
    const jsx =
      node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement";
    if (jsx && node.name === "ReleaseSection") {
      const heading = node.children?.find((child) => child.type === "heading");
      section = {
        ordinal: sections.length + 1,
        offset: node.position?.start.offset,
        persona: node.attributes?.find((a) => a.name === "alterEgo")
          ?.value as AlterEgo,
        trade: literal(node, "tcdbTradeId"),
        heading:
          heading?.children?.length === 1 && heading.children[0].type === "text"
            ? heading.children[0].value?.trim()
            : undefined,
      };
      sections.push(section);
    }
    if (jsx && node.name === "SetCollector") {
      const set = literal(node, "set");
      if (set && /[a-z0-9]/i.test(set)) {
        const slug = normalizeSetCollectorSlug(set);
        const ordinal = section?.ordinal;
        if (!mentions.some((m) => m.slug === slug && m.ordinal === ordinal))
          mentions.push({ slug, ordinal });
      }
    }
    node.children?.forEach((child) => visit(child, section));
  }
  visit(tree);
  return { sections, mentions };
}

export function passageHref(url: string, ordinal?: number) {
  return ordinal ? getReleaseSectionHref(url, ordinal) : url;
}

// Domain extractors count visits or reviews. Only a shared body offset proves
// which original section supplied that occurrence.
export function sourceOrdinal(passages: Passages | undefined, offset: number) {
  const matches = passages?.sections.filter(
    (section) => section.offset === offset,
  );
  return matches?.length === 1 ? matches[0].ordinal : undefined;
}
