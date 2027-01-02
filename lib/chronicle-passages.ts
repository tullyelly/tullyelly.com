import { photoDescriptions } from "./images/photo-descriptions";
import {
  resolveChronicleCarouselFolder,
  resolveChronicleImagePath,
} from "./images/resolve-chronicle-image-path";
import { normalizeBricksPublicId } from "./bricks-types";
import type { AlterEgo, MdxNode } from "./alterEgo";
import { normalizeSetCollectorSlug } from "./set-collector-types";
import { getReleaseSectionHref } from "./release-section-anchor";

export type Passage = {
  sectionKey?: string;
  ordinal: number;
  offset?: number;
  persona: AlterEgo;
  trade?: string;
  heading?: string;
};
export type SearchBlock = {
  ordinal?: number;
  text: string;
  reference?: boolean;
  recordPath?: string;
};
export type Passages = {
  subjects?: { slug: string; ordinal?: number; label?: string }[];
  search?: SearchBlock[];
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
export function inferPassages(
  tree: MdxNode,
  slug?: string,
  images: readonly string[] = [],
): Passages {
  const subjects: NonNullable<Passages["subjects"]> = [];
  const sections: Passage[] = [];
  const mentions: Passages["mentions"] = [];
  const search: SearchBlock[] = [];
  function visit(node: MdxNode, section?: Passage, visible = true) {
    const jsx =
      node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement";
    if (
      jsx &&
      (![
        "ScrollAmendment",
        "FolderImageCarousel",
        "ChronicleImage",
        "ReleaseSection",
        "PersonTag",
        "ClanTag",
        "SetCollector",
        "CipherSays",
        "LuluLearns",
        "FlowersInline",
        "strong",
        "em",
        "span",
        "a",
        "p",
        "br",
      ].includes(node.name ?? "") ||
        node.attributes?.some(
          (a) =>
            a.type === "mdxJsxExpressionAttribute" ||
            ["hidden", "aria-hidden", "className", "style"].includes(
              a.name ?? "",
            ),
        ))
    )
      visible = false;
    if (visible && slug) {
      const add = (text?: string) => {
        if (text?.trim())
          search.push({ ordinal: section?.ordinal, text: text.trim() });
      };
      if (jsx && node.name === "FolderImageCarousel") {
        const folder = literal(node, "folder");
        if (folder || !node.attributes?.some((a) => a.name === "folder")) {
          const raw = literal(node, "descriptions");
          if (raw) {
            const resolved = resolveChronicleCarouselFolder(slug, folder);
            for (const photo of photoDescriptions(
              resolved,
              raw,
              images,
            ).values()) {
              add(photo.alt);
              add(photo.caption);
            }
          }
        }
      }
      const image = node as MdxNode & { url?: string; alt?: string };
      const src =
        node.type === "image"
          ? image.url
          : jsx && node.name === "ChronicleImage"
            ? literal(node, "src")
            : undefined;
      if (src) {
        const url = resolveChronicleImagePath(slug, src);
        if (
          url.startsWith("/images/optimus/" + slug + "/") &&
          images.includes(url)
        ) {
          add(node.type === "image" ? image.alt : literal(node, "alt"));
          if (jsx) add(literal(node, "caption"));
        }
      }
    }
    if (jsx && node.name === "ReleaseSection") {
      const heading = node.children?.find((child) => child.type === "heading");
      const keys =
        node.attributes?.filter((a) => a.name === "sectionKey") ?? [];
      const key = literal(node, "sectionKey");
      if (
        keys.length &&
        (!visible ||
          !key ||
          key !== keys[0].value ||
          !validSectionKey(key) ||
          sections.some((s) => s.sectionKey === key))
      )
        throw new Error(
          `${slug ?? "Chronicle"} section ${sections.length + 1}: expected one visible, unique literal sectionKey (lowercase kebab case), received ${key ?? "invalid value"}`,
        );
      section = {
        ...(key ? { sectionKey: key } : {}),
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
      if (visible) {
        const bricks = literal(node, "bricks");
        const shop = literal(node, "lcs");
        const targets = [
          ["/cardattack/tcdb-trades", section.trade],
          ["/mark2/shaolin-scrolls", literal(node, "releaseId")],
          ["/unclejimmy/bricks", bricks && normalizeBricksPublicId(bricks)],
          ["/cardattack/lcs", shop],
          ["/cardattack/usps", literal(node, "usps")],
        ] as const;
        for (const [path, id] of targets)
          if (id)
            search.push({
              ordinal: section.ordinal,
              text: id.replace(/-/g, " "),
              reference: true,
              recordPath: path + "/" + encodeURIComponent(id),
            });
      }
    }
    if (jsx && node.name === "SetCollector") {
      const set = literal(node, "set");
      if (set && /[a-z0-9]/i.test(set)) {
        const slug = normalizeSetCollectorSlug(set);
        const ordinal = section?.ordinal;
        if (visible)
          search.push({
            ordinal,
            recordPath: "/cardattack/set-collector/" + encodeURIComponent(slug),
            text: slug.replace(/-/g, " "),
            reference: true,
          });
        if (!mentions.some((m) => m.slug === slug && m.ordinal === ordinal))
          mentions.push({ slug, ordinal });
      }
    }
    if (visible) {
      if (jsx && (node.name === "PersonTag" || node.name === "ClanTag")) {
        const tag = literal(node, "tag");
        if (tag)
          subjects.push({
            slug: tag,
            ordinal: section?.ordinal,
            label: literal(node, "displayName"),
          });
      }
      const value =
        node.type === "text"
          ? node.value
          : jsx && ["PersonTag", "ClanTag"].includes(node.name ?? "")
            ? literal(node, "displayName")
            : undefined;
      if (value?.trim()) {
        const text = value
          .replace(/https?:\/\/\S+/g, "")
          .replace(/\s+/g, " ")
          .trim();
        const last = search.at(-1);
        if (last && !last.reference && last.ordinal === section?.ordinal)
          last.text += " " + text;
        else if (text) search.push({ ordinal: section?.ordinal, text });
      }
    }
    node.children?.forEach((child) => visit(child, section, visible));
  }
  visit(tree);
  return {
    sections,
    mentions,
    search,
    ...(subjects.length ? { subjects } : {}),
  };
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

export function validSectionKey(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

export type PassageSource = {
  slug: string;
  draft: boolean;
  passages: Pick<Passages, "sections">;
};
export function publishedSections(posts: readonly PassageSource[]) {
  const index = new Map<string, { slug: string; ordinal: number }>();
  for (const { slug, draft, passages } of [...posts].sort((a, b) =>
    a.slug.localeCompare(b.slug),
  )) {
    if (draft !== false) continue;
    for (const { sectionKey, ordinal } of passages.sections) {
      if (sectionKey === undefined) continue;
      const previous = index.get(sectionKey);
      if (previous)
        throw new Error(
          `Duplicate sectionKey ${sectionKey} in ${previous.slug} section ${previous.ordinal} and ${slug} section ${ordinal}`,
        );
      if (
        !validSectionKey(sectionKey) ||
        !validSectionKey(slug) ||
        !Number.isSafeInteger(ordinal) ||
        ordinal < 1
      )
        throw new Error(
          `Invalid sectionKey or position in ${slug} section ${ordinal}`,
        );
      index.set(sectionKey, { slug, ordinal });
    }
  }
  return index;
}
