import manifest from "./lib/images/optimus-images-manifest.json";
import {
  publishedSections,
  type PassageSource,
  inferPassages,
  type Passages,
} from "./lib/chronicle-passages";
import path from "node:path";

import { defineDocumentType, makeSource } from "contentlayer2/source-files";
import {
  ALTER_EGO_OPTIONS,
  DEFAULT_ALTER_EGO,
  inferAlterEgosFromTree,
  inferClanSnapshotTagUsagesFromTree,
  inferChronicleMusicUsagesFromTree,
  inferPersonTagUsagesFromTree,
  inferYouTubeVideoTagsFromTree,
  mergeChronicleTags,
  type MdxNode,
  type ChronicleMusicUsage,
  type PersonTagUsage,
} from "./lib/alterEgo";

const contentDirPath = "content";
const passages = new Map<string, { data: Passages; length?: number }>();
const inferredAlterEgos = new Map<string, string[]>();
const inferredClanSnapshotTags = new Map<string, string[]>();
const inferredClanSnapshotTagUsages = new Map<string, PersonTagUsage[]>();
const inferredPersonTags = new Map<string, string[]>();
const inferredPersonTagUsages = new Map<string, PersonTagUsage[]>();
const inferredYouTubeVideoTags = new Map<string, string[]>();
const inferredMusicUsages = new Map<string, ChronicleMusicUsage[]>();

function resolveInferenceSourceFilePath(file: any): string | undefined {
  const rawDocPath = file?.data?.rawDocumentData?.sourceFilePath;
  if (typeof rawDocPath === "string") return rawDocPath;

  const historyPath =
    Array.isArray(file?.history) && file.history.length > 0
      ? (file.history.find((entry: string) => entry.endsWith(".mdx")) ??
        file.history[file.history.length - 1])
      : undefined;

  const absolutePath = typeof file?.path === "string" ? file.path : historyPath;

  return absolutePath
    ? path.relative(path.join(process.cwd(), contentDirPath), absolutePath)
    : undefined;
}

function remarkInferReleaseSectionAlterEgo() {
  return (tree: MdxNode, file: any) => {
    const sourceFilePath = resolveInferenceSourceFilePath(file);

    if (!sourceFilePath || sourceFilePath.startsWith("..")) {
      throw new Error(
        "ReleaseSection alterEgo inference failed because the source file path could not be resolved.",
      );
    }

    const errorPrefix = `Chronicle ${sourceFilePath}`;

    const foundAlterEgos = inferAlterEgosFromTree(tree, {
      errorPrefix,
      allowedAlterEgos: ALTER_EGO_OPTIONS,
    });

    passages.set(sourceFilePath, {
      data: inferPassages(
        tree,
        sourceFilePath.replace(/^chronicles\//, "").replace(/\.mdx?$/, ""),
        manifest.urls,
      ),
      length: tree.position?.end?.offset,
    });
    if (foundAlterEgos.length > 0) {
      inferredAlterEgos.set(sourceFilePath, foundAlterEgos);
    } else {
      inferredAlterEgos.delete(sourceFilePath);
    }
  };
}

function remarkInferPersonTags() {
  return (tree: MdxNode, file: any) => {
    const sourceFilePath = resolveInferenceSourceFilePath(file);

    if (!sourceFilePath || sourceFilePath.startsWith("..")) {
      throw new Error(
        "PersonTag inference failed because the source file path could not be resolved.",
      );
    }

    const errorPrefix = `Chronicle ${sourceFilePath}`;

    // PersonTag enables inline authoring of people and concepts while feeding the shared tag system.
    const foundUsages = inferPersonTagUsagesFromTree(tree, { errorPrefix });
    const foundTags = Array.from(
      new Set(foundUsages.map((usage) => usage.tag)),
    );
    const foundClanSnapshotUsages = inferClanSnapshotTagUsagesFromTree(tree, {
      errorPrefix,
    });
    const foundClanSnapshotTags = Array.from(
      new Set(foundClanSnapshotUsages.map((usage) => usage.tag)),
    );

    if (foundTags.length > 0) {
      inferredPersonTags.set(sourceFilePath, foundTags);
      inferredPersonTagUsages.set(sourceFilePath, foundUsages);
    } else {
      inferredPersonTags.delete(sourceFilePath);
      inferredPersonTagUsages.delete(sourceFilePath);
    }

    if (foundClanSnapshotTags.length > 0) {
      inferredClanSnapshotTags.set(sourceFilePath, foundClanSnapshotTags);
      inferredClanSnapshotTagUsages.set(
        sourceFilePath,
        foundClanSnapshotUsages,
      );
    } else {
      inferredClanSnapshotTags.delete(sourceFilePath);
      inferredClanSnapshotTagUsages.delete(sourceFilePath);
    }
  };
}

function remarkInferYouTubeVideoTags() {
  return (tree: MdxNode, file: any) => {
    const sourceFilePath = resolveInferenceSourceFilePath(file);

    if (!sourceFilePath || sourceFilePath.startsWith("..")) {
      throw new Error(
        "YouTubeVideo tag inference failed because the source file path could not be resolved.",
      );
    }

    const errorPrefix = `Chronicle ${sourceFilePath}`;

    const foundTags = inferYouTubeVideoTagsFromTree(tree, {
      errorPrefix,
    });
    const musicUsages = inferChronicleMusicUsagesFromTree(tree, {
      errorPrefix,
    });

    if (foundTags.length > 0) {
      inferredYouTubeVideoTags.set(sourceFilePath, foundTags);
    } else {
      inferredYouTubeVideoTags.delete(sourceFilePath);
    }
    if (musicUsages.length > 0) {
      inferredMusicUsages.set(sourceFilePath, musicUsages);
    } else {
      inferredMusicUsages.delete(sourceFilePath);
    }
  };
}

const Post = defineDocumentType(() => ({
  name: "Post",
  filePathPattern: "chronicles/**/*.mdx",
  contentType: "mdx",
  // Chronicles frontmatter; alterEgo is an optional persona key (mark2 | cardattack | theabbott | unclejimmy | tullyelly | george) and defaults via computedFields below.
  fields: {
    title: { type: "string", required: true },
    date: { type: "date", required: true },
    summary: { type: "string", required: true },
    tags: { type: "list", of: { type: "string" }, default: [] },
    draft: { type: "boolean", default: false },
    infinityStone: { type: "boolean", default: false },
    cover: { type: "string", required: false },
    canonical: { type: "string", required: false },
    alterEgo: {
      type: "enum",
      options: ALTER_EGO_OPTIONS,
      required: false,
    },
  },
  computedFields: {
    slug: {
      type: "string",
      resolve: (doc) => doc._raw.flattenedPath.replace(/^chronicles\//, ""),
    },
    url: {
      type: "string",
      resolve: (doc) =>
        `/shaolin/${doc._raw.flattenedPath.replace(/^chronicles\//, "")}`,
    },
    tags: {
      type: "list",
      of: { type: "string" },
      resolve: (doc) => {
        const inferredAlterEgoTags = inferredAlterEgos.get(
          doc._raw.sourceFilePath,
        );
        const inferredInlinePersonTags = inferredPersonTags.get(
          doc._raw.sourceFilePath,
        );
        const inferredInlineClanSnapshotTags = inferredClanSnapshotTags.get(
          doc._raw.sourceFilePath,
        );
        const inferredVideoTags = inferredYouTubeVideoTags.get(
          doc._raw.sourceFilePath,
        );

        // PersonTag lets authors tag people or concepts inline without changing tag page UI behavior.
        return mergeChronicleTags(
          doc.tags,
          inferredAlterEgoTags ?? [],
          inferredInlinePersonTags ?? [],
          inferredInlineClanSnapshotTags ?? [],
          inferredVideoTags ?? [],
        );
      },
    },
    passages: {
      type: "json",
      resolve: (doc) => {
        const entry = passages.get(doc._raw.sourceFilePath);
        if (!entry) return { sections: [], mentions: [] };
        const prefix = (entry.length ?? 0) - doc.body.raw.length;
        return {
          ...entry.data,
          search: doc.draft ? [] : entry.data.search,
          sections: entry.data.sections.map((s) => {
            const offset = (s.offset ?? -1) - prefix;
            return {
              ...s,
              offset: doc.body.raw.startsWith("<ReleaseSection", offset)
                ? offset
                : undefined,
            };
          }),
        };
      },
    },
    resolvedAlterEgo: {
      type: "string",
      resolve: (doc) =>
        doc.alterEgo ??
        inferredAlterEgos.get(doc._raw.sourceFilePath)?.[0] ??
        DEFAULT_ALTER_EGO,
    },
    personTagUsages: {
      type: "json",
      resolve: (doc) =>
        inferredPersonTagUsages.get(doc._raw.sourceFilePath) ?? [],
    },
    clanTagUsages: {
      type: "json",
      resolve: (doc) =>
        inferredClanSnapshotTagUsages.get(doc._raw.sourceFilePath) ?? [],
    },
    musicUsages: {
      type: "json",
      resolve: (doc) => inferredMusicUsages.get(doc._raw.sourceFilePath) ?? [],
    },
  },
}));

export default makeSource({
  onSuccess: async (getData) => {
    publishedSections(
      (await getData()).allDocuments as unknown as PassageSource[],
    );
  },
  contentDirPath,
  documentTypes: [Post],
  date: { timezone: "America/Chicago" },
  mdx: {
    remarkPlugins: [
      remarkInferReleaseSectionAlterEgo,
      remarkInferPersonTags,
      remarkInferYouTubeVideoTags,
    ],
    rehypePlugins: [],
  },
});
