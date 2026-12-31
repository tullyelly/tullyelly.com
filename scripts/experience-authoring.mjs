import { createHash } from "node:crypto";
import { createProcessor } from "@mdx-js/mdx";
import { z } from "zod";
import { collection } from "../lib/experiences/capture.ts";
import { experienceIdFromAttributes } from "../lib/experiences/section.ts";
import { getReleaseSectionHref } from "../lib/release-section-anchor.ts";

const hash = (s) => createHash("sha256").update(s).digest("hex");
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const record = z.strictObject({
  id: z.uuid(),
  collection,
  key: slug,
  name: z.string().min(1),
  on: z.iso.date(),
  measuredOn: z.iso.date().optional(),
  revision: z.int().positive().optional(),
  publishable: z.boolean(),
  links: z.array(
    z.strictObject({
      slug,
      ordinal: z.int().positive().nullable(),
      verified: z.boolean(),
      status: z.enum(["draft", "held", "published", "withdrawn"]),
      sourceHash: z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .nullable(),
    }),
  ),
});
// Only call with independently read, authorized rows. No DB import and no public endpoint.
export function chooseSaved(rows, filter = {}) {
  const q = z
    .strictObject({
      id: z.uuid().optional(),
      collection: collection.optional(),
      on: z.iso.date().optional(),
      name: z.string().min(1).optional(),
      state: z.enum(["pending", "saved", "prepared", "published"]).optional(),
    })
    .parse(filter);
  return rows
    .map((value) => {
      const row = record.parse(value);
      const published = row.links.filter(
        (l) =>
          l.verified && l.status === "published" && l.ordinal && l.sourceHash,
      );
      const state = published.length
        ? "published"
        : row.links.some((l) => l.status !== "withdrawn")
          ? "prepared"
          : "saved";
      return {
        ...row,
        state,
        stories: published.map((l) =>
          getReleaseSectionHref("/shaolin/" + l.slug, l.ordinal),
        ),
      };
    })
    .filter(
      (r) =>
        (!q.id || q.id === r.id) &&
        (!q.collection || q.collection === r.collection) &&
        (!q.on || q.on === r.on) &&
        (!q.name || r.name.toLowerCase().includes(q.name.toLowerCase())) &&
        (!q.state ||
          (q.state === "pending"
            ? r.state !== "published"
            : r.state === q.state)),
    )
    .sort((a, b) => a.on.localeCompare(b.on) || a.id.localeCompare(b.id));
}
function props(row, date) {
  const key = row.key,
    kind = row.collection;
  const backdated = date === row.on ? "" : ` ${kind}Date="${row.on}"`;
  if (kind === "lcs" || kind === "bricks")
    return `${kind}="${key}"${backdated}`;
  if (kind === "trade") return `tcdbTradeId="${key}"`;
  if (kind === "usps") return `usps="${key}"${backdated}`;
  if (["table-schema", "save-point", "golden-age"].includes(kind))
    return `review={{ type: "${kind}", id: "${key}" }}`;
  return "";
}
export function sectionFor(value, postDate) {
  const row = record.parse(value);
  z.iso.date().parse(postDate);
  if (!row.revision) throw Error("Read the saved revision before drafting");
  if (!row.publishable)
    throw Error("Private activity requires publication review");
  const persona = ["lcs", "trade", "sets", "usps"].includes(row.collection)
    ? "cardattack"
    : row.collection === "crates"
      ? "theabbott"
      : "unclejimmy";
  const opening = [
    `alterEgo="${persona}"`,
    `experienceId="${row.id}"`,
    props(row, postDate),
  ]
    .filter(Boolean)
    .join(" ");
  if (row.collection === "sets" && !row.measuredOn)
    throw Error("Select a measurement date");
  const body =
    row.collection === "sets"
      ? `<SetCollector set="${row.key}" snapshotDate="${row.measuredOn}" />`
      : `{/* Activity on ${row.on} */}`;
  return `<ReleaseSection ${opening}>\n  ${body}\n</ReleaseSection>`;
}
function inspect(source) {
  const body = source.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, "");
  const sections = [];
  function walk(node) {
    if (node.name === "ReleaseSection") {
      const id = experienceIdFromAttributes(node.attributes);
      sections.push({
        id,
        ordinal: sections.length + 1,
        source: body.slice(
          node.position.start.offset,
          node.position.end.offset,
        ),
        attrs: node.attributes,
      });
    }
    node.children?.forEach(walk);
  }
  walk(createProcessor().parse(body));
  return sections;
}
function matchesSelection(section, row, source) {
  const date = source.match(/^date:\s*["']?(\d{4}-\d{2}-\d{2})/m)?.[1];
  const expected = inspect(sectionFor(row, date))[0];
  const routing = (attrs) =>
    attrs
      .filter((a) =>
        [
          "alterEgo",
          "review",
          "tcdbTradeId",
          "lcs",
          "lcsDate",
          "bricks",
          "bricksDate",
          "usps",
          "uspsDate",
          "releaseId",
        ].includes(a.name),
      )
      .map((a) => [
        a.name,
        typeof a.value === "string" ? a.value : a.value?.value,
      ])
      .sort(([a], [b]) => a.localeCompare(b));
  if (
    JSON.stringify(routing(section.attrs)) !==
    JSON.stringify(routing(expected.attrs))
  )
    return false;
  if (
    row.collection === "sets" &&
    !section.source.includes(
      `<SetCollector set="${row.key}" snapshotDate="${row.measuredOn}" />`,
    )
  )
    return false;
  return true;
}
export function experienceFindings(source, registry) {
  const findings = [];
  try {
    const seen = new Set();
    const sections = inspect(source);
    for (const section of sections) {
      const id = section.id;
      if (!id) {
        if (
          source.includes("experience-v1 ") &&
          source.includes("*/}\n" + section.source)
        )
          findings.push({ ordinal: section.ordinal, issue: "missing-link" });
        continue;
      }
      if (seen.has(id))
        findings.push({
          ordinal: section.ordinal,
          issue: "repeated-link-review",
        });
      seen.add(id);
      const row = registry?.find((item) => item.id === id);
      if (!row) {
        findings.push({
          ordinal: section.ordinal,
          issue: registry ? "orphan" : "unverified",
        });
        continue;
      }
      if (!row.publishable)
        findings.push({ ordinal: section.ordinal, issue: "private" });
      else if (!row.revision)
        findings.push({ ordinal: section.ordinal, issue: "unverified" });
      else if (!matchesSelection(section, row, source))
        findings.push({ ordinal: section.ordinal, issue: "selector-conflict" });
    }
    for (const row of registry ?? [])
      if (
        row.links.some(
          (l) => l.sourceHash === hash(source) && l.status !== "withdrawn",
        ) &&
        !seen.has(row.id)
      )
        findings.push({ issue: "missing-link" });
  } catch {
    findings.push({ issue: "invalid-experience-source" });
  }
  return findings;
}
export function draftPlan({ rows, date, drafts, edit = false, expectedHash }) {
  z.iso.date().parse(date);
  const targets = drafts.filter((d) => d.date === date && d.draft === true);
  if (targets.length > 1) throw Error("Which Chronicle draft?");
  const target = targets[0],
    source = target?.source ?? "";
  if (target) {
    const header = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1];
    const fields = [...(header ?? "").matchAll(/^(date|draft):[ \t]*(.*)$/gm)];
    if (
      fields.length !== 2 ||
      !fields.some((m) => m[1] === "draft" && m[2].trim() === "true") ||
      !fields.some(
        (m) =>
          m[1] === "date" &&
          [date, JSON.stringify(date), "'" + date + "'"].includes(m[2].trim()),
      )
    )
      throw Error("Draft identity changed");
  }
  const selected = rows
    .map((r) => record.parse(r))
    .sort((a, b) => a.on.localeCompare(b.on) || a.id.localeCompare(b.id));
  if (
    !selected.length ||
    new Set(selected.map((r) => r.id)).size !== selected.length
  )
    throw Error("Select distinct saved IDs");
  const sections = inspect(source);
  const snippets = [];
  for (const row of selected) {
    const section = sectionFor(row, date);
    const marker = `{/* experience-v1 ${row.id} ${row.revision} ${hash(section)} */}`;
    const matches = sections.filter((s) => s.id === row.id);
    if (matches.length) {
      if (
        matches.length === 1 &&
        matches[0].source === section &&
        source.includes(marker + "\n" + section)
      )
        continue;
      throw Error("Existing passage needs review");
    }
    const legacy = {
      bricks: "bricks",
      lcs: "lcs",
      trade: "tcdbTradeId",
      usps: "usps",
    }[row.collection];
    if (
      legacy &&
      sections.some(
        (s) =>
          !s.id &&
          s.attrs.some((a) => a.name === legacy && a.value === row.key),
      )
    )
      throw Error("Resolve existing legacy section before adding another");
    if (source.includes("experience-v1 " + row.id))
      throw Error("Orphaned marker");
    snippets.push(marker + "\n" + section);
  }
  const snippet = snippets.join("\n\n");
  if (!edit || !target) return { snippet, sourceHash: hash(source) };
  if (snippet && expectedHash !== hash(source)) throw Error("Stale draft");
  return {
    snippet,
    sourceHash: hash(source),
    merged: snippet ? source + "\n\n" + snippet + "\n" : source,
  };
}
