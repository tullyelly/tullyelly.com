import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile, mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import {
  checkAdvisory,
  missingSnapshots,
  selectAdvisoryTarget,
} from "../scripts/check-chronicle-advisory.mjs";
import { PRODUCTION } from "../scripts/generate-snapshots.mjs";

const payloadFor = (text, rows, date = "2026-12-10") => ({
  branch_id: PRODUCTION.branch_id,
  database: PRODUCTION.database_name,
  date,
  source_sha256: createHash("sha256").update(text).digest("hex"),
  rows,
  releaseId: "196",
});

test("pain in my heart before and after detects ten omissions and the unused photo without writing", async () => {
  const root = await mkdtemp(join(tmpdir(), "advisory-"));
  try {
    const corrected = await readFile(
      "content/chronicles/pain-in-my-heart.mdx",
      "utf8",
    );
    const entries = [
      ...corrected.matchAll(
        /<(TcdbSnapshot|SetCollector) (tag|set)="([^"]+)"\s*\/>/g,
      ),
    ];
    const rows = entries.map((m) => ({
      family: m[1] === "TcdbSnapshot" ? "homie" : "set",
      slug: m[3],
      trade_id: null,
    }));
    for (const dir of [
      "content/chronicles",
      "public/images/optimus/pain-in-my-heart",
      "lib/images",
    ])
      await mkdir(join(root, dir), { recursive: true });
    const urls = ["box", "hobbit", "donnie"].map(
      (name) => `/images/optimus/pain-in-my-heart/${name}.webp`,
    );
    for (const url of urls)
      await writeFile(join(root, "public", url), "fixture image");
    await writeFile(
      join(root, "lib/images/optimus-images-manifest.json"),
      JSON.stringify({
        urls,
        images: urls.map((src) => ({ src, width: 10, height: 10 })),
      }),
    );
    const path = join(root, "content/chronicles/pain-in-my-heart.mdx");
    const incomplete = corrected
      .replace(/^[ \t]*- <(?:TcdbSnapshot|SetCollector)[^\n]+\n/gm, "")
      .replace(/^[ \t]*!\[box\]\(box.webp\)\n/gm, "");
    await writeFile(path, incomplete);
    let target = await selectAdvisoryTarget("pain-in-my-heart", root);
    const before = await checkAdvisory(
      target,
      payloadFor(incomplete, rows),
      root,
    );
    assert.equal(before.missingSnapshots.length, 10);
    assert.equal(
      before.missingSnapshots.filter((x) => x.includes(":homie:")).length,
      4,
    );
    assert.equal(
      before.missingSnapshots.filter((x) => x.includes(":set:")).length,
      6,
    );
    assert.deepEqual(before.unusedImages, [urls[0]]);
    assert.equal(await readFile(path, "utf8"), incomplete);
    await writeFile(path, corrected);
    target = await selectAdvisoryTarget("2026-12-10", root);
    const after = await checkAdvisory(
      target,
      payloadFor(corrected, rows),
      root,
    );
    assert.deepEqual(after.missingSnapshots, []);
    assert.deepEqual(after.unusedImages, []);
    assert.deepEqual(after.unavailable, []);
    const unavailable = await checkAdvisory(target, undefined, root);
    assert.equal(unavailable.snapshotState, "unavailable");
    const empty = await checkAdvisory(target, payloadFor(corrected, []), root);
    assert.equal(empty.snapshotState, "empty-day");
    const wrong = await checkAdvisory(
      target,
      payloadFor(corrected, [], "2026-12-09"),
      root,
    );
    assert.equal(wrong.snapshotState, "unavailable");
    const text = corrected
      .replace("draft: false", "draft: true")
      .replace("![box](box.webp)", "<FolderImageCarousel />");
    await writeFile(path, text);
    target = await selectAdvisoryTarget(path, root);
    assert.deepEqual(
      (await checkAdvisory(target, payloadFor(text, []), root)).unusedImages,
      [],
    );
    const cover = text
      .replace("draft: true", "draft: true\ncover: box.webp")
      .replace("<FolderImageCarousel />", "![gone](missing.webp)");
    await writeFile(path, cover);
    target = await selectAdvisoryTarget(path, root);
    const broken = await checkAdvisory(target, payloadFor(cover, []), root);
    assert.equal(broken.brokenImages.length, 1);
    assert.deepEqual(broken.unusedImages, []);
    await writeFile(
      join(root, "lib/images/optimus-images-manifest.json"),
      JSON.stringify({
        urls: urls.slice(1),
        images: urls.slice(1).map((src) => ({ src, width: 10, height: 10 })),
      }),
    );
    const stale = await checkAdvisory(target, payloadFor(cover, []), root);
    assert.ok(
      stale.brokenImages.some((message) => message.includes("manifest")),
    );
    assert.deepEqual(stale.unusedImages, []);
    await writeFile(
      join(root, "lib/images/optimus-images-manifest.json"),
      JSON.stringify({
        urls,
        images: urls.map((src) => ({ src, width: 10, height: 10 })),
      }),
    );
    const encoded = cover.replace(
      "![gone](missing.webp)",
      '<Image src="box%2Ewebp" />',
    );
    await writeFile(path, encoded);
    target = await selectAdvisoryTarget(path, root);
    assert.deepEqual(
      (await checkAdvisory(target, payloadFor(encoded, []), root)).brokenImages,
      [],
    );
    await writeFile(join(root, "content/chronicles/duplicate.mdx"), corrected);
    await assert.rejects(
      selectAdvisoryTarget("2026-12-10", root),
      /Multiple Chronicles/,
    );
    await assert.rejects(
      selectAdvisoryTarget("../elsewhere.mdx", root),
      /Choose a Chronicle/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("comparison respects exact families and routes, ignoring examples and other personas", () => {
  const rows = [
    { family: "homie", slug: "freak", trade_id: null },
    { family: "set", slug: "cards", trade_id: "pif4" },
    { family: "clan", slug: "bucks", trade_id: null },
    { family: "category", slug: "basketball", trade_id: null },
  ];
  const body = `<ReleaseSection alterEgo="cardattack" releaseId="196">\nProse. data dump:\n- <TcdbSnapshot tag="freak" />\n- <ClanSnapshot tag="bucks" />\n- <CategorySnapshot category="basketball" />\n</ReleaseSection>\n<ReleaseSection alterEgo="cardattack" tcdbTradeId="pif4">\n- <SetCollector set="cards" />\n</ReleaseSection>`;
  assert.deepEqual(missingSnapshots(body, rows, "196"), []);
  assert.equal(
    missingSnapshots(
      body.replace('tcdbTradeId="pif4"', 'tcdbTradeId="other"'),
      rows,
      "196",
    ).length,
    1,
  );
  assert.equal(
    missingSnapshots("```mdx\n" + body + "\n```", rows, "196").length,
    4,
  );
  assert.equal(
    missingSnapshots(
      body.replaceAll('alterEgo="cardattack"', 'alterEgo="george"'),
      rows,
      "196",
    ).length,
    4,
  );
  assert.deepEqual(missingSnapshots("Unrelated prose.", [], "196"), []);
  assert.throws(
    () =>
      missingSnapshots(
        body.replace('tag="freak"', "tag={variable}"),
        rows,
        "196",
      ),
    /literal/,
  );
});

test("source references must belong to the same section and cannot hide in fenced examples", () => {
  const row = {
    family: "homie",
    slug: "giannis",
    sources: [
      {
        family: "homie",
        slug: "giannis",
        kind: "trade",
        key: "899599",
        quantity: 3,
      },
    ],
  };
  const line =
    "Sources for homie giannis include [Trade 899599](/cardattack/tcdb-trades/899599) (3).";
  const post = (body) =>
    '<ReleaseSection alterEgo="cardattack" releaseId="196">\n\n- <TcdbSnapshot tag="giannis" />\n\n' +
    body +
    "\n\n</ReleaseSection>";
  assert.deepEqual(missingSnapshots(post(line), [row], "196"), []);
  assert.deepEqual(
    missingSnapshots(post("~~~\n" + line + "\n~~~"), [row], "196"),
    ["sources:homie:giannis"],
  );
});
