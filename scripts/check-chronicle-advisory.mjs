import { sourceLine } from "./card-sources.mjs";
import { experienceFindings } from "./experience-authoring.mjs";
import { readCatalog, checkMirrors } from "./optimus-catalog.mjs";
import { readFile, readdir } from "node:fs/promises";
import { resolve, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { createProcessor } from "@mdx-js/mdx";
import {
  requestDate,
  selectChronicle,
  verifyProductionPayload,
} from "./generate-snapshots.mjs";
import { checkChroniclePublication } from "./chronicle-publication-source.ts";

import {
  readBricksCorpus,
  scanBricksPost,
  compareBricks,
  prepareBricksAdvisoryRequest,
} from "./bricks-advisory.mjs";

const names = {
  homie: ["TcdbSnapshot", "tag"],
  clan: ["ClanSnapshot", "tag"],
  category: ["CategorySnapshot", "category"],
  set: ["SetCollector", "set"],
};

// Parse components, never evaluate authored MDX or count fenced code examples.
export function missingSnapshots(source, rows, releaseId) {
  const body = source.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, "");
  const tree = createProcessor().parse(body);
  const found = new Set();
  const sources = new Set();
  const attr = (node, name) => {
    const attrs = node.attributes.filter((a) => a.name === name);
    if (
      attrs.length > 1 ||
      attrs.some((a) => typeof a.value !== "string") ||
      node.attributes.some((a) => a.type === "mdxJsxExpressionAttribute")
    )
      throw new Error("Snapshot comparison requires unambiguous literal props");
    return attrs[0]?.value;
  };
  function visit(node, route) {
    if (node.name === "ReleaseSection") {
      route = undefined;
      if (attr(node, "alterEgo") === "cardattack") {
        const trade = attr(node, "tcdbTradeId");
        const release = attr(node, "releaseId");
        if ((trade && release) || ((trade || release) && attr(node, "lcs")))
          throw new Error("Ambiguous CardAttack route");
        route = trade
          ? `trade:${trade}`
          : release
            ? `release:${release}`
            : undefined;
      }
    }
    if (route && node.type === "paragraph") {
      const paragraph = body
        .slice(node.position.start.offset, node.position.end.offset)
        .replace(/\s+/g, " ")
        .trim();
      sources.add(route + " " + paragraph);
    }
    for (const [family, [component, prop]] of Object.entries(names)) {
      if (route && node.name === component)
        found.add(`${route}:${family}:${attr(node, prop)}`);
    }
    node.children?.forEach((child) => visit(child, route));
  }
  visit(tree);
  return [
    ...new Set(
      rows.map((row) => {
        if (
          !names[row.family] ||
          typeof row.slug !== "string" ||
          !row.slug.trim()
        )
          throw new Error("Invalid snapshot identity");
        const route =
          row.trade_id == null
            ? `release:${releaseId}`
            : `trade:${row.trade_id}`;
        return `${route}:${row.family}:${row.slug}`;
      }),
    ),
  ]
    .filter((key) => !found.has(key))
    .concat(
      rows
        .filter(
          (row) =>
            row.sources?.length &&
            !sources.has(
              (row.trade_id == null
                ? "release:" + releaseId
                : "trade:" + row.trade_id) +
                " " +
                sourceLine(row),
            ),
        )
        .map((row) => "sources:" + row.family + ":" + row.slug),
    )
    .sort();
}

export async function selectAdvisoryTarget(value, root = process.cwd()) {
  const directory = resolve(root, "content/chronicles");
  if (!value || /^\d{4}-\d{2}-\d{2}$/.test(value))
    return selectChronicle(directory, requestDate(value));
  const path = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
    ? resolve(directory, `${value}.mdx`)
    : resolve(root, value);
  if (!path.startsWith(directory + sep) || !path.endsWith(".mdx"))
    throw new Error("Choose a Chronicle path, slug or calendar date");
  const text = await readFile(path, "utf8");
  const date = text.match(/^date:\s*["']?(\d{4}-\d{2}-\d{2})["']?\s*$/m)?.[1];
  return selectChronicle(directory, requestDate(date ?? "invalid"), path);
}

export async function checkAdvisory(target, payload, root = process.cwd()) {
  const slug = relative(
    resolve(root, "content/chronicles"),
    target.path,
  ).replace(/\.mdx$/, "");
  const date = target.text.match(
    /^date:\s*["']?(\d{4}-\d{2}-\d{2})["']?\s*$/m,
  )?.[1];
  const report = {
    slug,
    date,
    experiences: experienceFindings(target.text, payload?.experiences),
    unusedImages: [],
    brokenImages: [],
    missingSnapshots: [],
    unavailable: [],
    snapshotState: "unavailable",
  };
  try {
    const checked = checkChroniclePublication(slug, root, { advisory: true });
    report.brokenImages = checked.imageErrors;
    const folder = resolve(root, "public/images/optimus", slug);
    let files;
    try {
      files = await readdir(folder, { recursive: true, withFileTypes: true });
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      files = [];
    }
    const remote = [...checkMirrors(readCatalog(root), root).keys()].filter(
      (src) => src.startsWith(`/images/optimus/${slug}/`),
    );
    if (remote.length || checked.remoteAssets.length)
      report.unavailable.push("Images: remote availability unverified offline");
    report.unusedImages = files
      .filter(
        (entry) =>
          entry.isFile() && /\.(webp|png|jpe?g|gif)$/i.test(entry.name),
      )
      .map(
        (entry) =>
          "/" +
          relative(
            resolve(root, "public"),
            resolve(entry.parentPath, entry.name),
          )
            .split(sep)
            .join("/"),
      )
      .concat(remote)
      .filter((url) => !checked.assets.includes(url))
      .sort();
  } catch (error) {
    report.unavailable.push(`Images: ${error.message}`);
  }
  try {
    if (!payload)
      throw new Error(
        "No verified production response supplied; use --request and the read-only production connector",
      );
    verifyProductionPayload(payload);
    if (
      payload.date !== date ||
      payload.source_sha256 !==
        createHash("sha256").update(target.text).digest("hex")
    )
      throw new Error(
        "Production response does not match the selected Chronicle date/source",
      );
    report.missingSnapshots = missingSnapshots(
      target.text,
      payload.rows,
      payload.releaseId,
    );
    report.snapshotState = payload.rows.length ? "compared" : "empty-day";
  } catch (error) {
    report.unavailable.push(`Snapshots: ${error.message}`);
  }
  const corpus = await readBricksCorpus(root);
  try {
    const posts = corpus.sources.map((source) =>
      scanBricksPost(source.text, source.path),
    );
    const bricks = payload?.bricks;
    if (bricks) {
      verifyProductionPayload(payload);
      if (
        payload.date !== date ||
        payload.source_sha256 !==
          createHash("sha256").update(target.text).digest("hex") ||
        bricks.corpus_sha256 !== corpus.sha256
      )
        throw new Error(
          "Bricks response does not match selected date/source and saved Chronicle corpus",
        );
      const selected = posts.find((post) => post.path === target.path);
      const expectedDates = [
        ...new Set([date, ...selected.sections.map((section) => section.date)]),
      ].sort();
      if (
        JSON.stringify(bricks.dates) !== JSON.stringify(expectedDates) ||
        !Array.isArray(bricks.headers) ||
        !Array.isArray(bricks.days) ||
        bricks.headers.some(
          (header) =>
            typeof header.lego_id !== "string" ||
            typeof header.set_name !== "string",
        ) ||
        bricks.days.some(
          (day) =>
            typeof day.lego_id !== "string" ||
            !expectedDates.includes(day.build_date),
        )
      )
        throw new Error(
          "Incomplete Bricks coverage; request a fresh production response",
        );
    }
    report.bricks = compareBricks(
      posts,
      target.path,
      bricks?.headers,
      bricks?.days,
    );
  } catch (error) {
    report.bricks = {
      state: "unavailable",
      findings: [],
      reason: error.message,
    };
  }
  const after = await readBricksCorpus(root);
  if (after.sha256 !== corpus.sha256)
    throw new Error(
      "Chronicles changed during Bricks comparison; rerun against saved files",
    );
  if ((await readFile(target.path, "utf8")) !== target.text)
    throw new Error(
      "Chronicle changed during comparison; rerun against the saved file",
    );
  return report;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    const args = process.argv.slice(2);
    const value = args[0]?.startsWith("--") ? undefined : args.shift();
    const [mode, file, ...extra] = args;
    if (
      extra.length ||
      (mode && !["--request", "--response"].includes(mode)) ||
      (mode === "--response" && !file) ||
      (mode !== "--response" && file)
    )
      throw new Error(
        "Usage: npm run chronicle:check -- [slug|path|date] [--request | --response payload.json]",
      );
    const target = await selectAdvisoryTarget(value);
    if (mode === "--request") {
      console.log(
        JSON.stringify(await prepareBricksAdvisoryRequest(target), null, 2),
      );
    } else {
      const response = file
        ? JSON.parse(await readFile(file, "utf8"))
        : undefined;
      console.log(
        JSON.stringify(await checkAdvisory(target, response?.payload), null, 2),
      );
    }
  } catch (error) {
    console.error(
      error.code ? "Unable to inspect Chronicle inputs" : error.message,
    );
    process.exitCode = 1;
  }
}
