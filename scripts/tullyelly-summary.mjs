import { createProcessor } from "@mdx-js/mdx";
import matter from "gray-matter";
import { chicagoDate } from "./chicago-date.mjs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import {
  requestDate,
  selectChronicle,
  PRODUCTION,
} from "./generate-snapshots.mjs";

export const words = (text) =>
  (
    text
      .replace(/https?:\/\/\S+/g, "")
      .match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) ?? []
  ).length;

// Parse only; authored MDX, expressions and imports are never evaluated.
export function writing(
  entries,
  { from = "0001-01-01", through = requestDate() } = {},
) {
  requestDate(from);
  requestDate(through);
  if (from > through) throw new Error("Reporting range is reversed.");
  const posts = new Map();
  for (const { slug, source } of entries) {
    if (posts.has(slug)) throw new Error(`Duplicate Chronicle slug: ${slug}`);
    const { data, content } = matter(source);
    const day =
      data.date instanceof Date
        ? data.date.toISOString().slice(0, 10)
        : String(data.date);
    requestDate(day);
    if (data.draft || day < from || day > through) continue;
    let prose = 0,
      cipher = 0,
      photos = 0,
      sections = 0;
    const tags = new Set(data.tags ?? []);
    function walk(node, inside = false) {
      if (node.name === "ReleaseSection") {
        sections++;
        const persona = node.attributes.find(
          (a) => a.name === "alterEgo",
        )?.value;
        if (typeof persona === "string") tags.add(persona);
        // Generated reports never contribute to subsequent writing totals.
        if (
          content
            .slice(node.position.start.offset, node.position.end.offset)
            .includes("{/* tullyelly-summary:")
        )
          return;
      }
      if (
        [
          "code",
          "inlineCode",
          "mdxjsEsm",
          "mdxFlowExpression",
          "mdxTextExpression",
        ].includes(node.type)
      )
        return;
      if (
        node.type === "image" ||
        ["Image", "FolderImageCarousel"].includes(node.name)
      )
        photos++;
      if (node.type === "text") {
        prose += words(node.value);
        if (inside) cipher += words(node.value);
      }
      node.children?.forEach((child) =>
        walk(child, inside || node.name === "CipherSays"),
      );
    }
    walk(createProcessor().parse(content));
    posts.set(slug, {
      slug,
      day,
      words: prose,
      cipherWords: cipher,
      photos,
      sections,
      tags: [...tags],
    });
  }
  const rows = [...posts.values()];
  const days = [...new Set(rows.map((p) => p.day))].sort();
  let streak = 0,
    longestStreak = 0,
    previous;
  for (const day of days) {
    streak =
      previous && Date.parse(day) - Date.parse(previous) === 86400000
        ? streak + 1
        : 1;
    longestStreak = Math.max(longestStreak, streak);
    previous = day;
  }
  const daily = days.map((day) => ({
    day,
    words: rows.filter((p) => p.day === day).reduce((n, p) => n + p.words, 0),
  }));
  return {
    from,
    through,
    chronicles: rows.length,
    words: rows.reduce((n, p) => n + p.words, 0),
    cipherWords: rows.reduce((n, p) => n + p.cipherWords, 0),
    activeDays: days.length,
    longestStreak,
    biggestDay:
      daily.sort(
        (a, b) => b.words - a.words || a.day.localeCompare(b.day),
      )[0] ?? null,
    photos: rows.reduce((n, p) => n + p.photos, 0),
    releaseSections: rows.reduce((n, p) => n + p.sections, 0),
    posts: rows,
  };
}

export function setScore(rows, through) {
  requestDate(through);
  const headers = new Map(),
    latest = new Map();
  for (const row of rows) {
    if (
      row.header_created_at &&
      chicagoDate(new Date(row.header_created_at)) > through
    )
      continue;
    const id = Number(row.set_collector_header_id);
    headers.set(id, row);
    if (!row.snapshot_date || row.snapshot_date > through) continue;
    const old = latest.get(id);
    if (
      !old ||
      row.snapshot_date > old.snapshot_date ||
      (row.snapshot_date === old.snapshot_date &&
        Number(row.set_collector_snapshot_id) >
          Number(old.set_collector_snapshot_id))
    )
      latest.set(id, row);
  }
  const measured = [...latest.values()];
  return {
    headers: headers.size,
    slugs: new Set([...headers.values()].map((r) => r.set_slug)).size,
    highestId: Math.max(0, ...headers.keys()),
    measured: latest.size,
    unmeasured: headers.size - latest.size,
    complete: measured.filter(
      (r) => Number(r.cards_owned) === Number(r.total_cards),
    ).length,
    oneShort: measured.filter(
      (r) => Number(r.total_cards) - Number(r.cards_owned) === 1,
    ).length,
    nextThousandGap:
      (Math.floor(headers.size / 1000) + 1) * 1000 - headers.size,
  };
}

export async function allPages(fetchPage) {
  const rows = [],
    seen = new Set();
  let cursor;
  do {
    const page = await fetchPage(cursor);
    if (!page || page.unavailable || page.truncated)
      return { rows, complete: false };
    rows.push(...page.rows);
    cursor = page.next;
    if (cursor && seen.has(cursor))
      throw new Error("Repeated pagination cursor.");
    seen.add(cursor);
  } while (cursor);
  return { rows, complete: true };
}

// History must contain status transitions, not merely current status/resolutiondate.
export function completedIssues(issues, from, through) {
  return {
    complete: issues.every((i) => i.historyComplete),
    keys: [
      ...new Set(
        issues
          .filter(
            (i) =>
              i.historyComplete &&
              i.transitions.some(
                (t) =>
                  t.toCategory === "done" && t.day >= from && t.day <= through,
              ),
          )
          .map((i) => i.key),
      ),
    ],
  };
}

export function recapKey(period, focus = "whole-site") {
  return createHash("sha256")
    .update(JSON.stringify([period.from, period.through, focus]))
    .digest("hex")
    .slice(0, 16);
}

export function renderSection({
  key,
  releaseId,
  narrative,
  scorecard,
  highlights = [],
}) {
  if (!/^\d+$/.test(String(releaseId)) || !/^[a-f0-9]{16}$/.test(key))
    throw new Error("Verified release and recap key required.");
  // These are already reviewed public MDX; callers must exclude private operational evidence.
  return `<ReleaseSection alterEgo="tullyelly" releaseId="${releaseId}">\n  {/* tullyelly-summary:${key} */}\n  <CipherSays>\n${[narrative, scorecard, ...highlights].map((p) => `    ${p}`).join("\n\n")}\n  </CipherSays>\n</ReleaseSection>`;
}

export function mergeRecap(source, section, key) {
  const tree = createProcessor().parse(matter(source).content);
  const body = matter(source).content;
  const offset = source.length - body.length;
  const found = tree.children.filter(
    (n) =>
      n.name === "ReleaseSection" &&
      body
        .slice(n.position.start.offset, n.position.end.offset)
        .includes(`{/* tullyelly-summary:${key} */}`),
  );
  if (found.length > 1)
    throw new Error("Multiple matching summaries; resolve before editing.");
  if (!found.length) return `${source.trimEnd()}\n\n${section}\n`;
  const node = found[0];
  const semantic = (value) => {
    if (Array.isArray(value))
      return value
        .filter((item) => item?.type !== "text" || item.value.trim())
        .map(semantic);
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value)
        .filter(([name]) => name !== "position" && name !== "data")
        .map(([name, item]) => [
          name,
          name === "value" && value.type === "text"
            ? item.replace(/\s+/g, " ").trim()
            : semantic(item),
        ]),
    );
  };
  if (
    JSON.stringify(semantic(node)) ===
    JSON.stringify(semantic(createProcessor().parse(section).children[0]))
  )
    return source;
  return (
    source.slice(0, offset + node.position.start.offset) +
    section +
    source.slice(offset + node.position.end.offset)
  );
}

export async function placeRecap({
  directory = "content/chronicles",
  day,
  section,
  key,
  expectedSource,
  releaseResponse,
}) {
  const releaseId = verifiedRelease(releaseResponse);
  const parsed = createProcessor().parse(section).children;
  if (
    parsed.length !== 1 ||
    parsed[0].name !== "ReleaseSection" ||
    !parsed[0].attributes.some(
      (a) => a.name === "releaseId" && a.value === releaseId,
    )
  )
    throw new Error("Section release does not match production lookup.");
  if (
    !parsed[0].attributes.some(
      (a) => a.name === "alterEgo" && a.value === "tullyelly",
    ) ||
    !section.includes(`{/* tullyelly-summary:${key} */}`)
  )
    throw new Error("Summary persona or key mismatch.");
  requestDate(day);
  let target;
  try {
    target = await selectChronicle(directory, day);
  } catch (error) {
    return { status: "chat", section, reason: error.message };
  }
  if (expectedSource !== undefined && target.text !== expectedSource)
    throw new Error("Chronicle changed; reconcile before saving.");
  const next = mergeRecap(target.text, section, key);
  if (next === target.text)
    return { status: "unchanged", path: target.path, section };
  if ((await readFile(target.path, "utf8")) !== target.text)
    throw new Error("Chronicle changed; reconcile before saving.");
  await writeFile(target.path, next);
  return { status: "updated", path: target.path, section };
}

export function verifiedRelease(response) {
  const { rows, truncated } = response ?? {};
  const row = rows?.[0];
  if (
    truncated ||
    rows?.length !== 1 ||
    row.branch_id !== PRODUCTION.branch_id ||
    row.database !== PRODUCTION.database_name ||
    !/^\d+$/.test(String(row.id))
  )
    throw new Error(
      "Production release lookup is unverified; leave files untouched.",
    );
  return String(row.id);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const through = requestDate(process.argv[2]);
  const from = requestDate(process.argv[3] ?? "0001-01-01");
  const entries = await Promise.all(
    (await readdir("content/chronicles"))
      .filter((p) => p.endsWith(".mdx"))
      .map(async (p) => ({
        slug: p.slice(0, -4),
        source: await readFile(`content/chronicles/${p}`, "utf8"),
      })),
  );
  console.log(JSON.stringify(writing(entries, { from, through }), null, 2));
}
