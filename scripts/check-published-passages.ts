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
    return destinations(
      inferPassages(createProcessor().parse(content) as unknown as MdxNode),
    );
  }
  const before = parse(base),
    after = parse(candidate);
  if (!before || !after) return [];
  const conflicts: string[] = [];
  for (const [key, old] of before) {
    const next = after.get(key) ?? [];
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
