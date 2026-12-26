import { readFile, readdir } from "node:fs/promises";
import { resolve, relative } from "node:path";
import { createHash } from "node:crypto";
import { createProcessor } from "@mdx-js/mdx";
import { bricksDateFromAttributes } from "../lib/bricks-date.ts";
import {
  requestDate,
  prepareProductionRequest,
} from "./generate-snapshots.mjs";

const hash = (value) => createHash("sha256").update(value).digest("hex");
const dateOf = (text) =>
  text
    .match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)?.[0]
    .match(/^date:[ \t]*["']?(\d{4}-\d{2}-\d{2})["']?[ \t]*(?:#.*)?$/m)?.[1];
export function scanBricksPost(text, path) {
  const postDate = dateOf(text);
  if (!postDate) throw Error(`No literal frontmatter date: ${path}`);
  requestDate(postDate);
  const header = text.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)?.[0] ?? "";
  const tree = createProcessor().parse(text.slice(header.length));
  const sections = [],
    findings = [];
  function visit(node) {
    if (node.name === "ReleaseSection") {
      const attrs = node.attributes ?? [];
      const ids = attrs.filter((a) => a.name === "bricks");
      const dates = attrs.filter((a) => a.name === "bricksDate");
      if (ids.length || dates.length) {
        const base = {
          path,
          date: postDate,
          legoId:
            typeof ids[0]?.value === "string" ? ids[0].value.trim() : null,
        };
        try {
          const buildDate = bricksDateFromAttributes(attrs) ?? postDate;
          if (
            ids.length !== 1 ||
            typeof ids[0].value !== "string" ||
            !ids[0].value.trim() ||
            attrs.some((a) => a.type === "mdxJsxExpressionAttribute")
          )
            throw Error("Use one nonblank literal bricks set number");
          const start = header.length + node.position.start.offset,
            end = header.length + node.position.end.offset;
          const source = text.slice(start, end);
          const tags = [];
          function tagsIn(child) {
            if (["PersonTag", "TagLink", "ClanSnapshot"].includes(child.name)) {
              const tag = child.attributes?.find(
                (a) => a.name === "tag",
              )?.value;
              if (typeof tag === "string") tags.push(tag);
            }
            child.children?.forEach(tagsIn);
          }
          tagsIn(node);
          sections.push({ ...base, date: buildDate, postDate, source, tags });
        } catch (error) {
          findings.push({
            ...base,
            kind: "invalid-props",
            suggestion: error.message,
          });
        }
      }
    }
    node.children?.forEach(visit);
  }
  visit(tree);
  return { path, date: postDate, sections, findings };
}
export async function readBricksCorpus(root = process.cwd()) {
  const directory = resolve(root, "content/chronicles");
  const sources = await Promise.all(
    (await readdir(directory))
      .filter((p) => p.endsWith(".mdx"))
      .sort()
      .map(async (name) => {
        const path = resolve(directory, name),
          text = await readFile(path, "utf8");
        return { path, text };
      }),
  );
  return {
    sources,
    sha256: hash(
      JSON.stringify(
        sources.map((s) => [relative(root, s.path), hash(s.text)]),
      ),
    ),
  };
}
export function compareBricks(posts, targetPath, headers, days) {
  const target = posts.find((p) => p.path === targetPath);
  if (!target) throw Error("Selected Chronicle absent from comparison corpus");
  const dates = new Set([target.date, ...target.sections.map((s) => s.date)]);
  const all = posts.flatMap((p) => p.sections).filter((s) => dates.has(s.date));
  const findings = posts
    .flatMap((p) => p.findings)
    .filter((f) => f.path === targetPath || dates.has(f.date));
  const add = (kind, section, suggestion) =>
    findings.push({
      kind,
      path: section.path,
      date: section.date,
      legoId: section.legoId,
      suggestion,
    });
  if (!headers || !days)
    return {
      state: "unavailable",
      findings,
      reason: "No verified Bricks production coverage supplied",
    };
  const byId = new Map(headers.map((h) => [h.lego_id, h]));
  const dayKeys = new Set(days.map((d) => `${d.lego_id}:${d.build_date}`));
  const sectionKeys = new Set(all.map((s) => `${s.legoId}:${s.date}`));
  const normalized = (value) =>
    value
      .toLowerCase()
      .replace(/\b(the|and)\b/g, " ")
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .replace(/\s+/g, " ");
  const knownTags = new Set(headers.map((h) => h.tag).filter(Boolean));
  for (const section of all) {
    const header = byId.get(section.legoId);
    if (!header) {
      add(
        "unknown-id",
        section,
        "Verify the public set number against the existing header before correcting the source",
      );
      continue;
    }
    if (!dayKeys.has(`${section.legoId}:${section.date}`))
      add(
        "section-without-day",
        section,
        "Verify the intended build date or missing build-day record; checker writes nothing",
      );
    const evidence = normalized(section.source);
    for (const other of headers) {
      const name = normalized(other.set_name);
      if (
        other.lego_id !== section.legoId &&
        name.split(" ").length >= 2 &&
        evidence.includes(name)
      ) {
        add(
          "set-name-evidence",
          section,
          `Review narrative/image evidence for ${other.lego_id} (${other.set_name}); current ID is ${section.legoId}`,
        );
        if (
          all.filter(
            (s) => s.date === section.date && s.legoId === section.legoId,
          ).length > 1
        )
          add(
            "likely-duplicate",
            section,
            `Repeated ${section.legoId} may conceal ${other.lego_id}; intentional same-set follow-ups remain valid`,
          );
      }
    }
    const conflicting = section.tags.filter(
      (tag) => knownTags.has(tag) && tag !== header.tag,
    );
    if (conflicting.length)
      add(
        "theme-evidence",
        section,
        `Review explicit theme/tag ${[...new Set(conflicting)].join(", ")} against header tag ${header.tag ?? "unknown"}; a mention alone is not a correction`,
      );
  }
  for (const day of days)
    if (
      dates.has(day.build_date) &&
      !sectionKeys.has(`${day.lego_id}:${day.build_date}`)
    )
      add(
        "day-without-section",
        { path: targetPath, date: day.build_date, legoId: day.lego_id },
        "No matching section across saved Chronicles; add or identify the intended story without changing the database",
      );
  return {
    state: days.some((d) => dates.has(d.build_date)) ? "compared" : "empty-day",
    findings,
  };
}
export async function prepareBricksAdvisoryRequest(
  target,
  root = process.cwd(),
) {
  const corpus = await readBricksCorpus(root);
  if (corpus.sources.find((s) => s.path === target.path)?.text !== target.text)
    throw Error("Chronicle changed before request");
  const selected = scanBricksPost(target.text, target.path);
  const dates = [
    ...new Set([selected.date, ...selected.sections.map((s) => s.date)]),
  ].sort();
  const base = await prepareProductionRequest(selected.date, target.path);
  // Only validated calendar dates and computed hex digests enter SQL literals.
  const dateSql = dates.map((date) => `DATE '${requestDate(date)}'`).join(",");
  return {
    ...base,
    sql: `WITH snapshots AS (${base.sql})
 SELECT payload || jsonb_build_object('bricks',jsonb_build_object(
 'corpus_sha256','${corpus.sha256}', 'dates',to_jsonb(ARRAY[${dateSql}]::date[]),
 'headers',COALESCE((SELECT jsonb_agg(jsonb_build_object('lego_id',lego_id,'set_name',set_name,'tag',tag)) FROM dojo.bricks_header WHERE subset='lego'),'[]'::jsonb),
 'days',COALESCE((SELECT jsonb_agg(jsonb_build_object('lego_id',h.lego_id,'build_date',d.build_date::text,'bags',d.bags)) FROM dojo.bricks_day d JOIN dojo.bricks_header h ON h.id=d.bricks_header_id WHERE h.subset='lego' AND d.build_date IN (${dateSql})),'[]'::jsonb)
 )) AS payload FROM snapshots`,
  };
}
