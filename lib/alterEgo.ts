import { experienceIdFromAttributes } from "./experiences/section";
import { bricksDateFromAttributes } from "@/lib/bricks-date";

import { normalizeTagSlug } from "@/lib/tags";

export const ALTER_EGO_OPTIONS = [
  "mark2",
  "cardattack",
  "theabbott",
  "unclejimmy",
  "tullyelly",
  "george",
] as const;

export const DEFAULT_ALTER_EGO = "tullyelly";

export type AlterEgo = (typeof ALTER_EGO_OPTIONS)[number];

export type MdxJsxAttribute = { type?: string; name?: string; value?: unknown };
export type MdxNode = {
  position?: { start: { offset?: number }; end?: { offset?: number } };
  value?: string;
  type?: string;
  name?: string;
  attributes?: MdxJsxAttribute[];
  children?: MdxNode[];
};

export type PersonTagUsage = {
  tag: string;
  displayName: string;
};

export type ChronicleMusicUsage = {
  type: "video" | "playlist";
  id?: string;
  url?: string;
  title?: string;
  artistTag?: string;
  song?: string;
  album?: string;
  alterEgo?: AlterEgo;
};

export type InferOptions = {
  errorPrefix?: string;
  allowedAlterEgos?: readonly string[];
};

export function inferAlterEgosFromTree(
  tree: MdxNode,
  {
    errorPrefix = "Chronicle",
    allowedAlterEgos = ALTER_EGO_OPTIONS,
  }: InferOptions = {},
): AlterEgo[] {
  const foundAlterEgos: AlterEgo[] = [];

  const visitNode = (node: MdxNode | undefined) => {
    if (!node) return;
    const isReleaseSection =
      (node.type === "mdxJsxFlowElement" ||
        node.type === "mdxJsxTextElement") &&
      node.name === "ReleaseSection";

    if (isReleaseSection) {
      bricksDateFromAttributes(node.attributes ?? []);
      experienceIdFromAttributes(node.attributes ?? []);
      const alterEgoAttrs = (node.attributes ?? []).filter(
        (attr) => attr?.type === "mdxJsxAttribute" && attr.name === "alterEgo",
      );

      if (alterEgoAttrs.length === 0) {
        throw new Error(
          `${errorPrefix}: ReleaseSection is missing the required alterEgo prop.`,
        );
      }

      if (alterEgoAttrs.length > 1) {
        throw new Error(
          `${errorPrefix}: ReleaseSection should declare exactly one alterEgo prop.`,
        );
      }

      const alterEgoAttr = alterEgoAttrs[0];

      if (typeof alterEgoAttr.value !== "string") {
        throw new Error(
          `${errorPrefix}: ReleaseSection alterEgo must be a string literal.`,
        );
      }

      if (!allowedAlterEgos.includes(alterEgoAttr.value)) {
        throw new Error(
          `${errorPrefix}: alterEgo must be one of ${allowedAlterEgos.join(", ")}.`,
        );
      }

      foundAlterEgos.push(alterEgoAttr.value as AlterEgo);
    }

    if (node.children) {
      for (const child of node.children) {
        visitNode(child);
      }
    }
  };

  visitNode(tree);
  return Array.from(new Set(foundAlterEgos));
}

export function inferPersonTagsFromTree(
  tree: MdxNode,
  { errorPrefix = "Chronicle" }: InferOptions = {},
): string[] {
  const usages = inferPersonTagUsagesFromTree(tree, { errorPrefix });
  return Array.from(new Set(usages.map((usage) => usage.tag)));
}

export function inferPersonTagUsagesFromTree(
  tree: MdxNode,
  { errorPrefix = "Chronicle" }: InferOptions = {},
): PersonTagUsage[] {
  const foundUsages: PersonTagUsage[] = [];

  const visitNode = (node: MdxNode | undefined) => {
    if (!node) return;
    const isPersonTag =
      (node.type === "mdxJsxFlowElement" ||
        node.type === "mdxJsxTextElement") &&
      node.name === "PersonTag";

    if (isPersonTag) {
      const tagAttrs = (node.attributes ?? []).filter(
        (attr) => attr?.type === "mdxJsxAttribute" && attr.name === "tag",
      );

      if (tagAttrs.length === 0) {
        throw new Error(
          `${errorPrefix}: PersonTag is missing the required tag prop.`,
        );
      }

      if (tagAttrs.length > 1) {
        throw new Error(
          `${errorPrefix}: PersonTag should declare exactly one tag prop.`,
        );
      }

      const tagAttr = tagAttrs[0];

      if (typeof tagAttr.value !== "string") {
        throw new Error(
          `${errorPrefix}: PersonTag tag must be a string literal.`,
        );
      }

      const displayNameAttrs = (node.attributes ?? []).filter(
        (attr) =>
          attr?.type === "mdxJsxAttribute" && attr.name === "displayName",
      );

      if (displayNameAttrs.length > 1) {
        throw new Error(
          `${errorPrefix}: PersonTag should declare at most one displayName prop.`,
        );
      }

      const displayNameAttr = displayNameAttrs[0];

      if (
        displayNameAttr &&
        displayNameAttr.value !== undefined &&
        typeof displayNameAttr.value !== "string"
      ) {
        throw new Error(
          `${errorPrefix}: PersonTag displayName must be a string literal.`,
        );
      }

      const displayName =
        typeof displayNameAttr?.value === "string" &&
        displayNameAttr.value.trim().length > 0
          ? displayNameAttr.value.trim()
          : tagAttr.value;

      foundUsages.push({ tag: tagAttr.value, displayName });
    }

    if (node.children) {
      for (const child of node.children) {
        visitNode(child);
      }
    }
  };

  visitNode(tree);
  return foundUsages;
}

export function inferClanSnapshotTagUsagesFromTree(
  tree: MdxNode,
  { errorPrefix = "Chronicle" }: InferOptions = {},
): PersonTagUsage[] {
  const foundUsages: PersonTagUsage[] = [];

  const visitNode = (node: MdxNode | undefined) => {
    if (!node) return;
    const isClanSnapshot =
      (node.type === "mdxJsxFlowElement" ||
        node.type === "mdxJsxTextElement") &&
      node.name === "ClanSnapshot";

    if (isClanSnapshot) {
      const tagAttrs = (node.attributes ?? []).filter(
        (attr) => attr?.type === "mdxJsxAttribute" && attr.name === "tag",
      );

      if (tagAttrs.length === 0) {
        throw new Error(
          `${errorPrefix}: ClanSnapshot is missing the required tag prop.`,
        );
      }

      if (tagAttrs.length > 1) {
        throw new Error(
          `${errorPrefix}: ClanSnapshot should declare exactly one tag prop.`,
        );
      }

      const tagAttr = tagAttrs[0];

      if (typeof tagAttr.value !== "string") {
        throw new Error(
          `${errorPrefix}: ClanSnapshot tag must be a string literal.`,
        );
      }

      foundUsages.push({ tag: tagAttr.value, displayName: tagAttr.value });
    }

    if (node.children) {
      for (const child of node.children) {
        visitNode(child);
      }
    }
  };

  visitNode(tree);
  return foundUsages;
}

export function inferClanSnapshotTagsFromTree(
  tree: MdxNode,
  { errorPrefix = "Chronicle" }: InferOptions = {},
): string[] {
  const usages = inferClanSnapshotTagUsagesFromTree(tree, { errorPrefix });
  return Array.from(new Set(usages.map((usage) => usage.tag)));
}

export function inferYouTubeVideoTagsFromTree(
  tree: MdxNode,
  { errorPrefix = "Chronicle" }: InferOptions = {},
): string[] {
  const foundTags: string[] = [];

  const visitNode = (node: MdxNode | undefined) => {
    if (!node) return;
    const isYouTubeVideo =
      (node.type === "mdxJsxFlowElement" ||
        node.type === "mdxJsxTextElement") &&
      node.name === "YouTubeVideo";

    if (isYouTubeVideo) {
      const tagAttrs = (node.attributes ?? []).filter(
        (attr) => attr?.type === "mdxJsxAttribute" && attr.name === "tag",
      );

      if (tagAttrs.length > 1) {
        throw new Error(
          `${errorPrefix}: YouTubeVideo should declare exactly one tag prop.`,
        );
      }

      const tagAttr = tagAttrs[0];

      if (tagAttr) {
        if (typeof tagAttr.value !== "string") {
          throw new Error(
            `${errorPrefix}: YouTubeVideo tag must be a string literal.`,
          );
        }

        const normalizedArtistTag = normalizeTagSlug(tagAttr.value);

        if (normalizedArtistTag) {
          foundTags.push(normalizedArtistTag);
        }
      }
    }

    if (node.children) {
      for (const child of node.children) {
        visitNode(child);
      }
    }
  };

  visitNode(tree);
  return Array.from(new Set(foundTags));
}

function literalAttribute(node: MdxNode, name: string): string | undefined {
  const matches = (node.attributes ?? []).filter(
    (attribute) =>
      attribute?.type === "mdxJsxAttribute" && attribute.name === name,
  );
  if (matches.length > 1) return undefined;
  const value = matches[0]?.value;
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function inferChronicleMusicUsagesFromTree(
  tree: MdxNode,
  { errorPrefix = "Chronicle" }: InferOptions = {},
): ChronicleMusicUsage[] {
  const usages: ChronicleMusicUsage[] = [];

  const visitNode = (node: MdxNode | undefined, alterEgo?: AlterEgo) => {
    if (!node) return;
    const isElement =
      node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement";
    let context = alterEgo;

    if (isElement && node.name === "ReleaseSection") {
      const rawContext = literalAttribute(node, "alterEgo");
      if (rawContext && ALTER_EGO_OPTIONS.includes(rawContext as AlterEgo)) {
        context = rawContext as AlterEgo;
      }
    }

    if (isElement && node.name === "YouTubeVideo") {
      const id = literalAttribute(node, "id");
      if (!id) {
        throw new Error(
          `${errorPrefix}: YouTubeVideo id must be a string literal.`,
        );
      }
      const artistTag = literalAttribute(node, "tag");
      usages.push({
        type: "video",
        id,
        ...(artistTag ? { artistTag: normalizeTagSlug(artistTag) } : {}),
        ...(literalAttribute(node, "song")
          ? { song: literalAttribute(node, "song") }
          : {}),
        ...(literalAttribute(node, "album")
          ? { album: literalAttribute(node, "album") }
          : {}),
        ...(context ? { alterEgo: context } : {}),
      });
    }

    if (isElement && node.name === "YouTubeMusicPlaylist") {
      const id = literalAttribute(node, "id");
      const url = literalAttribute(node, "url");
      if (!id && !url) {
        throw new Error(
          `${errorPrefix}: YouTubeMusicPlaylist requires a string literal id or url.`,
        );
      }
      usages.push({
        type: "playlist",
        ...(id ? { id } : {}),
        ...(url ? { url } : {}),
        ...(literalAttribute(node, "title")
          ? { title: literalAttribute(node, "title") }
          : {}),
        ...(context ? { alterEgo: context } : {}),
      });
    }

    for (const child of node.children ?? []) visitNode(child, context);
  };

  visitNode(tree);
  return usages;
}

export function mergeChronicleTags(
  tags: string[] | undefined,
  ...inferredGroups: Array<string | string[] | undefined>
): string[] {
  const merged = [...(tags ?? [])];

  for (const group of inferredGroups) {
    if (Array.isArray(group)) {
      merged.push(...group);
    } else if (group) {
      merged.push(group);
    }
  }

  return Array.from(new Set(merged));
}

export function mergeTagsWithAlterEgo(
  tags: string[] | undefined,
  alterEgo: string | string[] | undefined,
): string[] {
  return mergeChronicleTags(tags, alterEgo);
}
