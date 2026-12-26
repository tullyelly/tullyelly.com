import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  scanBricksPost,
  compareBricks,
  prepareBricksAdvisoryRequest,
  readBricksCorpus,
} from "../scripts/bricks-advisory.mjs";
import {
  checkAdvisory,
  selectAdvisoryTarget,
} from "../scripts/check-chronicle-advisory.mjs";
import { PRODUCTION } from "../scripts/generate-snapshots.mjs";
import { createHash } from "node:crypto";
const headers = [
  { lego_id: "21266", set_name: "the nether lava battle", tag: "minecraft" },
  { lego_id: "21276", set_name: "the creeper", tag: "minecraft" },
  { lego_id: "30705", set_name: "the lush cave fight", tag: "minecraft" },
  { lego_id: "30672", set_name: "steve and baby panda", tag: "minecraft" },
];
const days = headers.map((h) => ({
  lego_id: h.lego_id,
  build_date: "2025-11-03",
  bags: "1",
}));
const post = (body, date = "2025-11-03") =>
  `---\ntitle: Test\nsummary: Test\ndate: "${date}"\ndraft: true\n---\n\n${body}\n`;
const section = (id, text = "Notes.", date = "") =>
  `<ReleaseSection alterEgo="unclejimmy" bricks="${id}"${date ? ` bricksDate="${date}"` : ""}>${text}</ReleaseSection>`;
test("historical mismatch is exposed before correction and all four stories match afterward", async () => {
  const source = await readFile("content/chronicles/the-creeper.mdx", "utf8");
  const before = source.replace('bricks="21266"', 'bricks="21276"');
  const prior = compareBricks(
    [scanBricksPost(before, "the-creeper.mdx")],
    "the-creeper.mdx",
    headers,
    days,
  );
  assert.ok(
    prior.findings.some(
      (f) => f.kind === "day-without-section" && f.legoId === "21266",
    ),
  );
  assert.ok(
    prior.findings.some(
      (f) => f.kind === "likely-duplicate" && f.legoId === "21276",
    ),
  );
  const fixed = scanBricksPost(source, "the-creeper.mdx");
  const after = compareBricks([fixed], "the-creeper.mdx", headers, days);
  assert.deepEqual(after.findings, []);
  assert.equal(fixed.sections.length, 4);
  assert.match(
    fixed.sections.find((s) => s.legoId === "21266").source,
    /nether-lava-battle.webp/,
  );
  assert.match(
    fixed.sections.find((s) => s.legoId === "21276").source,
    /creeper.webp/,
  );
  assert.doesNotMatch(
    fixed.sections.find((s) => s.legoId === "21276").source,
    /nether-lava-battle.webp/,
  );
});
test("multiple posts, intentional follow-ups, cross-date association, fences and absent coverage", () => {
  const a = scanBricksPost(post(section("21266")), "a");
  const b = scanBricksPost(
    post(
      section("21276", "Notes.", "2025-11-03") +
        section("21266", "Another session.", "2025-11-03"),
      "2025-11-05",
    ),
    "b",
  );
  assert.deepEqual(
    compareBricks([a, b], "a", headers, days.slice(0, 2)).findings,
    [],
  );
  const fences = scanBricksPost(
    post(
      "```mdx\n" +
        section("99999") +
        "\n```\n~~~mdx\n" +
        section("99998") +
        "\n~~~",
    ),
    "fences",
  );
  assert.equal(fences.sections.length, 0);
  const unavailable = compareBricks([a], "a");
  assert.equal(unavailable.state, "unavailable");
  assert.deepEqual(unavailable.findings, []);
  const empty = compareBricks([a], "a", headers, []);
  assert.equal(empty.state, "empty-day");
  assert.equal(empty.findings[0].kind, "section-without-day");
  const unknown = compareBricks(
    [scanBricksPost(post(section("99999")), "unknown")],
    "unknown",
    headers,
    [],
  );
  assert.equal(unknown.findings[0].kind, "unknown-id");
  const missing = scanBricksPost(post(section("")), "missing");
  assert.equal(missing.findings[0].kind, "invalid-props");
  const tagged = scanBricksPost(
    post(section("21266", '<PersonTag tag="marvel" />')),
    "tagged",
  );
  assert.ok(
    compareBricks(
      [tagged],
      "tagged",
      [
        ...headers,
        { lego_id: "76345", set_name: "doctor DOOM bust", tag: "marvel" },
      ],
      days,
    ).findings.some((f) => f.kind === "theme-evidence"),
  );
});
test("request batches dates and responses bind the entire saved corpus without writing", async () => {
  const root = await mkdtemp(join(tmpdir(), "bricks-advisory-"));
  try {
    const dir = join(root, "content/chronicles");
    await mkdir(dir, { recursive: true });
    const path = join(dir, "later.mdx"),
      text = post(section("21266", "Notes.", "2025-11-03"), "2025-11-05");
    await writeFile(path, text);
    const target = await selectAdvisoryTarget("later", root);
    // Snapshot helper selects against cwd; its existing explicit path permits this fixture.
    const request = await prepareBricksAdvisoryRequest(target, root);
    assert.equal(request.branch_id, PRODUCTION.branch_id);
    assert.match(request.sql, /DATE '2025-11-03'/);
    assert.match(request.sql, /DATE '2025-11-05'/);
    assert.match(request.sql, /dojo.bricks_header/);
    assert.match(request.sql, /dojo.bricks_day/);
    const corpus = await readBricksCorpus(root);
    const payload = {
      branch_id: PRODUCTION.branch_id,
      database: PRODUCTION.database_name,
      date: "2025-11-05",
      source_sha256: createHash("sha256").update(text).digest("hex"),
      rows: [],
      releaseId: null,
      bricks: {
        headers,
        days: days.slice(0, 1),
        dates: ["2025-11-03", "2025-11-05"],
        corpus_sha256: corpus.sha256,
      },
    };
    let report = await checkAdvisory(target, payload, root);
    assert.equal(report.bricks.state, "compared");
    assert.deepEqual(report.bricks.findings, []);
    assert.equal(await readFile(path, "utf8"), text);
    await writeFile(join(dir, "other.mdx"), post("A second saved draft."));
    report = await checkAdvisory(target, payload, root);
    assert.equal(report.bricks.state, "unavailable");
    assert.match(report.bricks.reason, /corpus/);
    const wrong = { ...payload, branch_id: "wrong" };
    report = await checkAdvisory(target, wrong, root);
    assert.equal(report.bricks.state, "unavailable");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
