import { execFileSync } from "node:child_process";
import { createProcessor } from "@mdx-js/mdx";
import matter from "gray-matter";
import type { MdxNode } from "../lib/alterEgo";
import {
  inferPassages,
  passageHref,
  type Passages,
} from "../lib/chronicle-passages";

function destinations({ sections, mentions }: Passages) {
  const index = new Map<string, number[]>();
  function record(label: string, n: number) {
    const values = index.get(label) ?? [];
    values.push(n);
    index.set(label, values);
  }
  for (const section of sections) {
    if (section.trade) record("trade " + section.trade, section.ordinal);
    record("persona " + section.persona, section.ordinal);
  }
  for (const m of mentions) if (m.ordinal) record("set " + m.slug, m.ordinal);
  return index;
}
export function changedPassages(slug: string, base: string, candidate: string) {
  function parse(source: string) {
    const { data, content } = matter(source);
    if (data.draft || data.published === false) return;
    const tree = createProcessor().parse(content) as unknown as MdxNode;
    const passages = inferPassages(tree, slug);
    // Compare only the original JSX spans, never surrounding prose or offsets.
    const spans = new Map<number, string>();
    function visit(node: MdxNode) {
      if (
        node.name === "ReleaseSection" &&
        node.position?.start.offset !== undefined
      )
        spans.set(
          node.position.start.offset,
          content.slice(node.position.start.offset, node.position.end?.offset),
        );
      node.children?.forEach(visit);
    }
    visit(tree);
    return {
      links: destinations(passages),
      sections: passages.sections.map((s) => ({
        ...s,
        span: spans.get(s.offset!),
      })),
    };
  }
  const before = parse(base),
    after = parse(candidate);
  if (!before) return [];
  if (!after)
    return before.sections
      .filter((s) => s.sectionKey)
      .map(
        (s) =>
          passageHref(slug, s.ordinal) +
          " (" +
          s.sectionKey +
          ") unpublished, restore or review retirement",
      );
  const conflicts: string[] = [];
  for (const old of before.sections) {
    const current = after.sections[old.ordinal - 1];
    if (current?.span === old.span) continue;
    const label = old.sectionKey;
    const matches = after.sections.filter((s) =>
      label ? s.sectionKey === label : s.span === old.span,
    );
    // Identical persona and release labels can mask a replacement at the old number.
    const repeated =
      before.sections.some((s) => s !== old && s.persona === old.persona) ||
      after.sections.filter((s) => s.persona === old.persona).length > 1;
    if (
      !label &&
      !repeated &&
      !matches.length &&
      before.sections.length === after.sections.length
    )
      continue;
    const evidence =
      matches.length === 1 &&
      matches[0].ordinal !== old.ordinal &&
      (label || before.sections.filter((s) => s.span === old.span).length === 1)
        ? "moved to " + passageHref(slug, matches[0].ordinal)
        : label && !matches.length
          ? "removed"
          : "changed or ambiguous";
    conflicts.push(
      passageHref(slug, old.ordinal) +
        " (" +
        (label ?? "legacy section") +
        ") " +
        evidence +
        ", restore the original section or review the conflict",
    );
  }
  for (const [key, old] of before.links) {
    const next = after.links.get(key) ?? [];
    for (const ordinal of old) {
      if (next.includes(ordinal)) continue;
      const target =
        old.length === 1 && next.length === 1
          ? passageHref("", next[0])
          : next.length
            ? "ambiguous"
            : "removed";
      conflicts.push(passageHref(slug, ordinal) + " (" + key + ") → " + target);
    }
  }
  return conflicts;
}

export function checkPublishedPassages(
  root: string,
  baseline: string,
  slug: string,
  source: string,
) {
  if (!/^[a-f0-9]{40}$/.test(baseline) || !/^[a-z0-9-]+$/.test(slug))
    throw new Error("Invalid passage comparison");
  const path = "content/chronicles/" + slug + ".mdx";
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, GIT_NO_REPLACE_OBJECTS: "1" },
    });
  if (!git("ls-tree", "--name-only", baseline, "--", path).trim()) return;
  const conflicts = changedPassages(
    slug,
    git("show", baseline + ":" + path),
    source,
  );
  if (conflicts.length)
    throw new Error("Review published links: " + conflicts.join(", "));
}
