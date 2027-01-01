import { sourceLine, sourceSQL } from "./card-sources.mjs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createProcessor } from "@mdx-js/mdx";
import { createHash } from "node:crypto";
import { chicagoDate } from "./chicago-date.mjs";

// Homie, clan and category source records have no recorded trade association.
// Never infer a snapshot link from a partner membership or a same-day trade.
export const SNAPSHOT_SQL = `
SELECT 'homie' AS family, NULLIF(btrim(h.tag_slug), '') AS slug,
       NULL::text AS trade_id, r.ranking, r.card_count,
       NULL::text AS sport, NULL::text AS set_name
FROM dojo.homie_tcdb_snapshot_rt AS r
JOIN dojo.homie AS h ON h.id = r.homie_id
WHERE r.ranking_at = $1::date
UNION ALL
SELECT 'clan', clan_slug, NULL::text, ranking, card_count, sport, NULL::text
FROM dojo.v_clan_tcdb_snapshot WHERE ranking_at = $1::date
UNION ALL
SELECT 'category', slug, NULL::text, ranking, card_count, NULL::text, NULL::text
FROM dojo.v_card_category_snapshot WHERE measured_on = $1::date
UNION ALL
SELECT 'set', set_slug, tcdb_trade_id::text, NULL::integer, cards_owned,
       NULL::text, set_name
FROM dojo.v_set_collector_header_snapshot WHERE snapshot_date = $1::date`;

export const RELEASE_SQL = `
SELECT id::text AS id FROM dojo.v_shaolin_scrolls
WHERE $1::date IS NOT NULL
ORDER BY major DESC, minor DESC, patch DESC, created_at DESC, id DESC LIMIT 1`;

const components = {
  homie: ["TcdbSnapshot", "tag"],
  clan: ["ClanSnapshot", "tag"],
  category: ["CategorySnapshot", "category"],
  set: ["SetCollector", "set"],
};
const families = Object.keys(components);
const compareText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const compareNumber = (a, b) =>
  a == null ? (b == null ? 0 : 1) : b == null ? -1 : Number(a) - Number(b);

export function compareSnapshots(a, b) {
  const family = families.indexOf(a.family) - families.indexOf(b.family);
  if (family) return family;
  let order = 0;
  if (a.family === "homie")
    order =
      compareNumber(a.ranking, b.ranking) ||
      compareNumber(b.card_count, a.card_count);
  if (a.family === "clan")
    order =
      compareText(a.sport, b.sport) || compareNumber(a.ranking, b.ranking);
  if (a.family === "category")
    order = compareNumber(b.card_count, a.card_count);
  if (a.family === "set") order = compareText(a.set_name, b.set_name);
  return order || compareText(a.slug, b.slug);
}

export function requestDate(value, now = new Date()) {
  const date = value ?? chicagoDate(now);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(`${date}T00:00:00Z`)) ||
    new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date
  )
    throw new Error("Use a valid calendar date: YYYY-MM-DD.");
  return date;
}

function frontmatterDate(text) {
  const header = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1];
  return header?.match(
    /^date:[ \t]*["']?(\d{4}-\d{2}-\d{2})["']?[ \t]*(?:#.*)?$/m,
  )?.[1];
}

export async function selectChronicle(directory, date, explicitPath) {
  const paths = explicitPath
    ? [resolve(explicitPath)]
    : (await readdir(directory))
        .filter((name) => name.endsWith(".mdx"))
        .map((name) => resolve(directory, name));
  const matches = (
    await Promise.all(
      paths.map(async (path) => {
        const text = await readFile(path, "utf8");
        return frontmatterDate(text) === date ? { path, text } : null;
      }),
    )
  ).filter(Boolean);
  if (matches.length !== 1)
    throw new Error(
      matches.length
        ? `Multiple Chronicles for ${date}: ${matches.map((m) => m.path).join(", ")}. Ask James which MDX to use.`
        : `No Chronicle for ${date}. Ask James which MDX to use or whether to create one.`,
    );
  return matches[0];
}

function literal(node, name) {
  const attrs = node.attributes.filter((a) => a.name === name);
  if (attrs.length > 1 || (attrs.length && typeof attrs[0].value !== "string"))
    throw new Error(`ReleaseSection ${name} must be one literal string.`);
  return attrs[0]?.value;
}

export function sections(text) {
  // Parse the body so frontmatter stays byte-for-byte intact, including CRLF.
  const header = text.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)?.[0] ?? "";
  const tree = createProcessor().parse(text.slice(header.length));
  const result = [];
  function visit(node) {
    if (node.name === "ReleaseSection") {
      if (literal(node, "alterEgo") !== "cardattack") return;
      if (node.attributes.some((a) => a.type === "mdxJsxExpressionAttribute"))
        throw new Error(
          "Cannot safely edit a Cardattack section with spread props.",
        );
      const trade = literal(node, "tcdbTradeId");
      const release = literal(node, "releaseId");
      if (
        literal(node, "lcs") !== undefined &&
        (trade !== undefined || release !== undefined)
      )
        throw Error("Conflicting shop and trade or release selectors");
      if (trade !== undefined && release !== undefined)
        throw new Error(
          "Cardattack trade and release props must be mutually exclusive.",
        );
      const start = header.length + node.position.start.offset;
      const end = header.length + node.position.end.offset;
      const source = text.slice(start, end);
      if (source.match(/^<ReleaseSection\b[^>]*\/\s*>$/))
        throw new Error(
          "Expand the self-closing Cardattack section before generating snapshots.",
        );
      // Attribute values can contain '>'; start after the last parsed attribute.
      const lastAttributeEnd = node.attributes.at(-1)?.position?.end.offset;
      const openingEnd =
        source.indexOf(
          ">",
          lastAttributeEnd == null
            ? 0
            : header.length + lastAttributeEnd - start,
        ) + 1;
      const closingStart = source.lastIndexOf("</ReleaseSection>");
      if (!openingEnd || closingStart < openingEnd)
        throw new Error("Cannot safely locate the Cardattack section body.");
      const codeRanges = [];
      const snapshotLists = [];
      function collectCode(child) {
        if (child.type === "list") {
          const begin =
            header.length + child.position.start.offset - start - openingEnd;
          const finish =
            header.length + child.position.end.offset - start - openingEnd;
          const containsSnapshot = (node) =>
            Object.values(components).some(([name]) => node.name === name) ||
            node.children?.some(containsSnapshot);
          if (containsSnapshot(child)) {
            if (
              child.ordered ||
              !child.children.every(
                (item) =>
                  item.children?.length === 1 &&
                  !source
                    .slice(
                      header.length + item.position.start.offset - start,
                      header.length + item.position.end.offset - start,
                    )
                    .includes("\n") &&
                  Object.keys(components).some(
                    (family) =>
                      components[family][0] === item.children[0].name &&
                      item.children[0].children.length === 0,
                  ),
              )
            )
              throw new Error(
                "Ambiguous mixed snapshot list; choose its entries before generating.",
              );
            snapshotLists.push([begin, finish]);
          }
        }
        if (child.type === "code")
          codeRanges.push([
            header.length + child.position.start.offset - start - openingEnd,
            header.length + child.position.end.offset - start - openingEnd,
          ]);
        child.children?.forEach(collectCode);
      }
      node.children.forEach(collectCode);
      result.push({
        start,
        end,
        source,
        openingEnd,
        closingStart,
        trade,
        release,
        codeRanges,
        snapshotLists,
      });
      return;
    }
    node.children?.forEach(visit);
  }
  visit(tree);
  return result;
}

function safeValue(value, label) {
  if (typeof value !== "string" || !value || /[\s"'<>={}\\&]/.test(value))
    throw new Error(`Invalid ${label}; no Chronicle written.`);
  return value;
}

function bullet(row) {
  const [component, prop] = components[row.family];
  return `- <${component} ${prop}="${row.slug}" />`;
}

function mergeDump(body, rows, newline, codeRanges, snapshotLists) {
  if (snapshotLists.length > 1)
    throw new Error(
      "Multiple snapshot lists in one Cardattack section; choose one before generating.",
    );
  const headings = [
    ...body.matchAll(/^([ \t]*)Data dump:[ \t]*\r?$/gim),
  ].filter(
    (match) =>
      !codeRanges.some(
        ([start, end]) => match.index >= start && match.index < end,
      ),
  );
  if (headings.length > 1)
    throw new Error("Multiple Data dump headings in one Cardattack section.");
  const heading = headings[0];
  const indent = heading?.[1] ?? body.match(/\n([ \t]+)\S/)?.[1] ?? "  ";
  const bulletIndent = indent.length < 4 ? "" : indent;
  const generated = rows
    .map((row) => `${bulletIndent}${bullet(row)}`)
    .join(newline);
  if (!heading && !snapshotLists.length)
    return (
      body.replace(/\s*$/, "") +
      `${newline}${newline}${indent}Data dump:${newline}${newline}${generated}${newline}`
    );
  const start = snapshotLists.length
    ? body.lastIndexOf("\n", snapshotLists[0][0]) + 1
    : heading.index + heading[0].length;
  const tail = body.slice(start);
  const block = snapshotLists.length
    ? body.slice(start, snapshotLists[0][1])
    : tail.match(
        /^(?:(?:\r?\n[ \t]*)+-[ \t]+<(?:TcdbSnapshot|ClanSnapshot|CategorySnapshot|SetCollector)\b[^\r\n]*\/>[ \t]*)*/,
      )[0];
  const existingGap =
    block.match(/^(?:\r?\n[ \t]*)+/)?.[0].replace(/[ \t]/g, "") ?? newline;
  // Keep the first bullet separate from the heading through MDX formatting.
  const gap = snapshotLists.length
    ? ""
    : existingGap === newline
      ? newline + newline
      : existingGap;
  const existing = block.split(/\r?\n/).filter((line) => line.trim());
  const known = new Set(rows.map(bullet));
  // Preserve authored entries absent from today's query; never silently delete them.
  const retained = [...new Set(existing.map((line) => line.trim()))].filter(
    (line) => {
      // Equivalent literal props can use either quote style and authored spacing.
      const match = line.match(
        /^-\s+<(TcdbSnapshot|ClanSnapshot|CategorySnapshot|SetCollector)\s+(tag|category|set)\s*=\s*(["'])([^"']+)\3\s*\/>$/,
      );
      const canonical = match
        ? `- <${match[1]} ${match[2]}="${match[4]}" />`
        : line;
      return !known.has(canonical);
    },
  );
  return (
    body.slice(0, start) +
    gap +
    generated +
    (retained.length
      ? newline + retained.map((line) => indent + line).join(newline)
      : "") +
    tail.slice(block.length)
  );
}

export function generateMdx(text, snapshots, releaseId) {
  if (!snapshots.length) return text;
  const newline = text.includes("\r\n") ? "\r\n" : "\n";
  const groups = new Map();
  const seen = new Map();
  for (const row of [...snapshots].sort(compareSnapshots)) {
    if (!components[row.family]) throw new Error("Unknown snapshot family.");
    safeValue(row.slug, "canonical slug");
    const trade =
      row.trade_id == null
        ? null
        : safeValue(String(row.trade_id), "public trade ID");
    const key =
      trade == null
        ? `release:${safeValue(String(releaseId ?? ""), "release ID")}`
        : `trade:${trade}`;
    const identity = `${row.family}:${row.slug}`;
    if (seen.has(identity)) {
      if (seen.get(identity) !== key)
        throw new Error(`Conflicting snapshot associations for ${identity}.`);
      continue;
    }
    seen.set(identity, key);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const existing = sections(text);
  const surroundingBody = existing[0]?.source.slice(
    existing[0].openingEnd,
    existing[0].closingStart,
  );
  const indent =
    surroundingBody?.match(/\r?\n(?:[ \t]*\r?\n)*([ \t]*)\S/)?.[1] ?? "";
  const bulletIndent = indent.length < 4 ? "" : indent;
  const edits = [];
  const additions = [];
  for (const [key, rows] of groups) {
    const trade = key.startsWith("trade:");
    const id = key.slice(key.indexOf(":") + 1);
    const matches = existing.filter((s) =>
      trade ? s.trade === id : s.trade === undefined && s.release === id,
    );
    if (matches.length > 1)
      throw new Error(
        `Multiple Cardattack sections for ${key}; choose one before generating.`,
      );
    const references = rows.map(sourceLine).filter(Boolean);
    const existingText = matches[0]?.source ?? "";
    for (const row of rows) {
      const prefix = "Sources for " + row.family + " " + row.slug + " include ";
      if (
        existingText.includes(prefix) &&
        (!sourceLine(row) || !existingText.includes(sourceLine(row)))
      )
        throw Error(
          "Conflicting source references. Review the authored section.",
        );
    }
    const sourceAppend = references
      .filter((line) => !existingText.includes(line))
      .map((line) => newline + newline + indent + line)
      .join("");
    if (matches.length) {
      const section = matches[0];
      const body = section.source.slice(
        section.openingEnd,
        section.closingStart,
      );
      edits.push({
        start: section.start,
        end: section.end,
        value:
          section.source.slice(0, section.openingEnd) +
          mergeDump(
            body,
            rows,
            newline,
            section.codeRanges,
            section.snapshotLists,
          ) +
          (sourceAppend ? sourceAppend + newline : "") +
          section.source.slice(section.closingStart),
      });
    } else {
      additions.push(
        `<ReleaseSection alterEgo="cardattack" ${trade ? "tcdbTradeId" : "releaseId"}="${id}">${newline}${indent}Data dump:${newline}${newline}${rows.map((row) => bulletIndent + bullet(row)).join(newline)}${sourceAppend}${newline}${indent.length >= 4 ? newline : ""}</ReleaseSection>`,
      );
    }
  }
  for (const edit of edits.sort((a, b) => b.start - a.start))
    text = text.slice(0, edit.start) + edit.value + text.slice(edit.end);
  if (additions.length)
    text =
      text.replace(/\s*$/, "") +
      newline +
      newline +
      additions.join(newline + newline) +
      newline;
  return text;
}

// Fixed public metadata, never a credential or an environment-derived target.
export const PRODUCTION = Object.freeze({
  project_id: "rough-bush-94516855",
  branch_id: "br-withered-snow-aea0yck6",
  database_name: "tullyelly_db",
});
const sourceHash = (text) => createHash("sha256").update(text).digest("hex");

export async function prepareProductionRequest(
  date = requestDate(),
  path,
  linked = false,
) {
  date = requestDate(date);
  const target = await selectChronicle("content/chronicles", date, path);
  // MCP run_sql has no parameter array. Only validated calendar dates and a
  // computed hex digest enter this SELECT; all snapshot values stay in results.
  const bindDay = (sql) => sql.replaceAll("$1", "(SELECT day FROM input)");
  const sql = `WITH input AS (SELECT DATE '${date}' AS day),
    snapshots AS MATERIALIZED (${bindDay(SNAPSHOT_SQL)})
    ${linked ? ", refs AS MATERIALIZED (" + bindDay(sourceSQL) + ")" : ""}
    SELECT jsonb_build_object(
      'branch_id', current_setting('neon.branch_id', true),
      'database', current_database(),
      'date', (SELECT day::text FROM input),
      'source_sha256', '${sourceHash(target.text)}',
      'rows', COALESCE((SELECT jsonb_agg(${linked ? "to_jsonb(s)||jsonb_build_object('sources',(SELECT jsonb_agg(r ORDER BY r.event) FROM refs r WHERE r.family=s.family AND r.slug=s.slug))" : "s"}) FROM snapshots s), '[]'::jsonb),
      'releaseId', CASE WHEN EXISTS (SELECT 1 FROM snapshots WHERE trade_id IS NULL)
        THEN (${bindDay(RELEASE_SQL)}) ELSE NULL END
    ) AS payload`;
  return { ...PRODUCTION, targetPath: target.path, sql };
}

export function verifyProductionPayload(payload) {
  if (
    payload?.branch_id !== PRODUCTION.branch_id ||
    payload?.database !== PRODUCTION.database_name
  )
    throw new Error(
      "Expected the verified production branch/database; no Chronicle written.",
    );
  if (typeof payload.date !== "string")
    throw new Error(
      "Production response has no selected date; no Chronicle written.",
    );
  requestDate(payload.date);
  if (
    !Array.isArray(payload.rows) ||
    !/^[a-f0-9]{64}$/.test(payload.source_sha256 ?? "")
  )
    throw new Error("Incomplete production response; no Chronicle written.");
  if (payload.rows.some((row) => row.trade_id == null) && !payload.releaseId)
    throw new Error(
      "Production response has no current release; no Chronicle written.",
    );
  return payload;
}

export async function applyProductionPayload({ targetPath, payload }) {
  verifyProductionPayload(payload);
  return run({
    date: payload.date,
    path: targetPath,
    read: async () => {
      const current = await readFile(targetPath, "utf8");
      if (sourceHash(current) !== payload.source_sha256)
        throw new Error(
          "Chronicle changed since the production request; fetch snapshots again.",
        );
      return payload;
    },
  });
}

export async function run({
  date = requestDate(),
  directory = "content/chronicles",
  path,
  read = async () => {
    throw new Error(
      "Fetch a verified production response through the snapshot skill first.",
    );
  },
  write = writeFile,
} = {}) {
  date = requestDate(date);
  const target = await selectChronicle(directory, date, path);
  const { rows, releaseId } = await read(date);
  if (!rows.length) return `${target.path}: no snapshots for ${date}.`;
  const output = generateMdx(target.text, rows, releaseId);
  const count = new Set(rows.map((row) => `${row.family}:${row.slug}`)).size;
  if (output === target.text)
    return `${target.path}: already up to date (${count} snapshots).`;
  if ((await readFile(target.path, "utf8")) !== target.text)
    throw new Error(
      "Chronicle changed during the read; rerun against the saved file.",
    );
  await write(target.path, output, "utf8");
  return `${target.path}: placed ${count} snapshots.`;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    const [mode, arg, path] = process.argv.slice(2);
    if (["--request", "--linked"].includes(mode) && process.argv.length <= 5) {
      console.log(
        JSON.stringify(
          await prepareProductionRequest(
            requestDate(arg),
            path,
            mode === "--linked",
          ),
        ),
      );
    } else if (mode === "--apply" && arg && process.argv.length === 4) {
      console.log(
        await applyProductionPayload(JSON.parse(await readFile(arg, "utf8"))),
      );
    } else {
      throw new Error(
        "Use --request [YYYY-MM-DD] [chosen-mdx-path], then --apply <production-response.json> through the snapshot skill. Local DATABASE_URL is never used.",
      );
    }
  } catch (error) {
    // Database errors can contain connection details; report no driver payload.
    console.error(
      error.code
        ? "Snapshot read failed; no Chronicle written."
        : error.message,
    );
    process.exitCode = 1;
  }
}
