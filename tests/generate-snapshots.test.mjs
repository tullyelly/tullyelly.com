import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createProcessor } from "@mdx-js/mdx";
import {
  generateMdx,
  PRODUCTION,
  prepareProductionRequest,
  verifyProductionPayload,
  applyProductionPayload,
  requestDate,
  run,
  selectChronicle,
} from "../scripts/generate-snapshots.mjs";

const header =
  '---\ntitle: "Fixture"\ndate: "2026-12-05"\nsummary: "Fixture"\ndraft: true\n---\n';
const row = (family, slug, extra = {}) => ({
  family,
  slug,
  trade_id: null,
  ranking: 2,
  card_count: 10,
  sport: "basketball",
  set_name: slug,
  ...extra,
});
const fixtures = [
  row("set", "z-name-first", { trade_id: "pif4", set_name: "A" }),
  row("homie", "lower-count", { card_count: 11 }),
  row("clan", "football-first", { sport: "football", ranking: 1 }),
  row("category", "small", { card_count: 1 }),
  row("set", "a-name-last", { trade_id: "pif4", set_name: "Z" }),
  row("clan", "basketball-second", { ranking: 3 }),
  row("homie", "high-count", { card_count: 99 }),
  row("set", "another-trade", { trade_id: "1053291" }),
  row("category", "big", { card_count: 1000 }),
  row("clan", "basketball-first", { ranking: 1 }),
  row("homie", "first", { ranking: 1 }),
  row("set", "unlinked"),
  row("homie", "tie-z", { ranking: 3 }),
  row("homie", "tie-a", { ranking: 3 }),
];
const source =
  header +
  `
<ReleaseSection alterEgo="george">
  Authored prose and ![photo](photo.webp).
</ReleaseSection>

<ReleaseSection alterEgo="cardattack" tcdbTradeId="pif4">
    Keep this trade prose.

    ![cards](cards.webp)

    Data dump:
    - <SetCollector set="a-name-last" />

</ReleaseSection>

<ReleaseSection releaseId="200" alterEgo="cardattack">
  Keep this release prose.

  Data dump:
  - <CategorySnapshot category="small" />
  - <TcdbSnapshot tag="lower-count" />
</ReleaseSection>
`;

function bullets(text, prop, id) {
  const section = text
    .split("<ReleaseSection")
    .find((part) => part.includes(`${prop}="${id}"`));
  return [
    ...section.split("</ReleaseSection>")[0].matchAll(/^\s*- (<[^\n]+>)/gm),
  ].map((m) => m[1]);
}

test("two public trades and unlinked families merge in exact order and parse as Chronicle MDX", async () => {
  const output = generateMdx(source, fixtures, "200");
  assert.deepEqual(bullets(output, "tcdbTradeId", "pif4"), [
    '<SetCollector set="z-name-first" />',
    '<SetCollector set="a-name-last" />',
  ]);
  assert.deepEqual(bullets(output, "tcdbTradeId", "1053291"), [
    '<SetCollector set="another-trade" />',
  ]);
  assert.deepEqual(bullets(output, "releaseId", "200"), [
    '<TcdbSnapshot tag="first" />',
    '<TcdbSnapshot tag="high-count" />',
    '<TcdbSnapshot tag="lower-count" />',
    '<TcdbSnapshot tag="tie-a" />',
    '<TcdbSnapshot tag="tie-z" />',
    '<ClanSnapshot tag="basketball-first" />',
    '<ClanSnapshot tag="basketball-second" />',
    '<ClanSnapshot tag="football-first" />',
    '<CategorySnapshot category="big" />',
    '<CategorySnapshot category="small" />',
    '<SetCollector set="unlinked" />',
  ]);
  for (const entry of fixtures)
    assert.equal(output.split(`="${entry.slug}"`).length - 1, 1);
  assert.ok(output.startsWith(header));
  assert.ok(output.includes("  Authored prose and ![photo](photo.webp)."));
  assert.ok(output.includes("    ![cards](cards.webp)"));
  assert.ok(output.includes("    Data dump:\n\n    - <SetCollector"));
  assert.equal(generateMdx(output, [...fixtures].reverse(), "200"), output);
  // Same parser used by check-chronicle-publication; compile without evaluating MDX.
  await createProcessor().process(output.slice(header.length));
  assert.equal(generateMdx(source, [], undefined), source);
});

test("preserves CRLF, absent authored bullets and unrelated old releases", () => {
  const input = source.replaceAll("\n", "\r\n");
  const output = generateMdx(input, [fixtures[0]], undefined);
  assert.ok(!/(?<!\r)\n/.test(output));
  assert.ok(output.includes('<SetCollector set="a-name-last" />'));
  assert.ok(output.includes('  - <CategorySnapshot category="small" />'));
  assert.equal(generateMdx(output, [fixtures[0]], undefined), output);
});

test("target selection precedes reading; zero, multiple, failed and unchanged reads never write", async () => {
  const directory = await mkdtemp(join(tmpdir(), "snapshots-"));
  const path = join(directory, "draft.mdx");
  let reads = 0;
  let writes = 0;
  const read = async () => {
    reads++;
    return { rows: fixtures, releaseId: "200" };
  };
  const write = async (...args) => {
    writes++;
    await writeFile(...args);
  };
  try {
    await assert.rejects(
      run({ date: "2026-12-05", directory, read, write }),
      /No Chronicle/,
    );
    assert.equal(reads, 0);
    await writeFile(path, source);
    await writeFile(join(directory, "duplicate.mdx"), source);
    await assert.rejects(
      run({ date: "2026-12-05", directory, read, write }),
      /Multiple Chronicles/,
    );
    assert.equal(reads, 0);
    await assert.rejects(
      selectChronicle(directory, "2026-12-04", path),
      /No Chronicle/,
    );
    assert.match(
      await run({ date: "2026-12-05", directory, path, read, write }),
      /placed 14 snapshots/,
    );
    assert.match(
      await run({ date: "2026-12-05", directory, path, read, write }),
      /already up to date/,
    );
    assert.equal(writes, 1);
    const before = await readFile(path, "utf8");
    assert.match(
      await run({
        date: "2026-12-05",
        path,
        read: async () => ({ rows: [] }),
        write,
      }),
      /no snapshots/,
    );
    await assert.rejects(
      run({
        date: "2026-12-05",
        path,
        read: async () => {
          throw new Error("failed read");
        },
        write,
      }),
      /failed read/,
    );
    assert.equal(await readFile(path, "utf8"), before);
    assert.equal(writes, 1);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("refuses missing slugs, conflicting routes, ambiguous sections and changed files", async () => {
  assert.throws(
    () => generateMdx(source, [row("homie", null)], "200"),
    /canonical slug/,
  );
  assert.throws(() => generateMdx(source, [row("homie", "ok")]), /release ID/);
  assert.throws(
    () =>
      generateMdx(
        source,
        [row("set", "same", { trade_id: "pif4" }), row("set", "same")],
        "200",
      ),
    /Conflicting/,
  );
  assert.throws(
    () => generateMdx(source + source.slice(header.length), fixtures, "200"),
    /Multiple Cardattack/,
  );
  const directory = await mkdtemp(join(tmpdir(), "snapshots-race-"));
  const path = join(directory, "draft.mdx");
  try {
    await writeFile(path, source);
    await assert.rejects(
      run({
        date: "2026-12-05",
        path,
        read: async () => {
          await writeFile(path, source + "\nSaved editor change.\n");
          return { rows: fixtures, releaseId: "200" };
        },
      }),
      /changed during/,
    );
    assert.ok(
      (await readFile(path, "utf8")).endsWith("Saved editor change.\n"),
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("calendar default follows Chicago and rejects invalid explicit dates", () => {
  assert.equal(
    requestDate(undefined, new Date("2026-12-06T02:00:00Z")),
    "2026-12-05",
  );
  assert.throws(() => requestDate("2026-02-30"), /valid calendar/);
});

test("production responses reject development, missing identity and missing release", () => {
  const payload = {
    branch_id: PRODUCTION.branch_id,
    database: PRODUCTION.database_name,
    date: "2026-12-05",
    source_sha256: "a".repeat(64),
    rows: [],
    releaseId: null,
  };
  assert.equal(verifyProductionPayload(payload), payload);
  for (const altered of [
    { branch_id: "br-crimson-fog-ae22ws22" },
    { database: "other" },
    { branch_id: null },
    { date: undefined },
    { rows: undefined },
    { source_sha256: undefined },
    { rows: fixtures },
  ]) {
    assert.throws(() => verifyProductionPayload({ ...payload, ...altered }));
  }
});

test("production request ignores local DATABASE_URL and applies only a matching source response", async () => {
  const directory = await mkdtemp(join(tmpdir(), "snapshots-production-"));
  const path = join(directory, "draft.mdx");
  const inherited = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "postgresql://invalid.example/development";
  try {
    await writeFile(path, source);
    const request = await prepareProductionRequest("2026-12-05", path);
    assert.equal(request.branch_id, PRODUCTION.branch_id);
    assert.equal(request.database_name, "tullyelly_db");
    assert.equal(request.project_id, PRODUCTION.project_id);
    const hash = request.sql.match(/'source_sha256', '([a-f0-9]+)'/)[1];
    const payload = {
      branch_id: PRODUCTION.branch_id,
      database: "tullyelly_db",
      date: "2026-12-05",
      source_sha256: hash,
      rows: fixtures,
      releaseId: "200",
    };
    await assert.rejects(
      applyProductionPayload({
        targetPath: path,
        payload: { ...payload, branch_id: "development" },
      }),
      /production/,
    );
    assert.equal(await readFile(path, "utf8"), source);
    assert.match(
      await applyProductionPayload({ targetPath: path, payload }),
      /placed 14/,
    );
    await assert.rejects(
      applyProductionPayload({ targetPath: path, payload }),
      /changed since/,
    );
    const refreshed = await prepareProductionRequest("2026-12-05", path);
    payload.source_sha256 = refreshed.sql.match(
      /'source_sha256', '([a-f0-9]+)'/,
    )[1];
    assert.match(
      await applyProductionPayload({ targetPath: path, payload }),
      /already up to date/,
    );
    payload.rows = [];
    assert.match(
      await applyProductionPayload({ targetPath: path, payload }),
      /no snapshots/,
    );
  } finally {
    if (inherited === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = inherited;
    await rm(directory, { recursive: true, force: true });
  }
});

test("quoted bullets merge once and fenced MDX examples stay untouched", () => {
  const example = '```mdx\nData dump:\n- <SetCollector set="example" />\n```';
  const input =
    header +
    `<ReleaseSection alterEgo="cardattack" tcdbTradeId="pif4" title="A > B">\n${example}\n\n  Data dump:\n  - <SetCollector set='z-name-first'/>\n</ReleaseSection>\n`;
  const output = generateMdx(input, [fixtures[0]]);
  assert.ok(output.includes(example));
  assert.equal(output.split('set="z-name-first"').length - 1, 1);
  assert.ok(!output.includes("set='z-name-first'"));
  assert.equal(generateMdx(output, [fixtures[0]]), output);
  const spaced = input.replace("  Data dump:\n", "  Data dump:\n\n");
  const merged = generateMdx(spaced, [fixtures[0]]);
  assert.ok(merged.includes("  Data dump:\n\n- <SetCollector"));
  assert.equal(merged.split('set="z-name-first"').length - 1, 1);
  assert.equal(generateMdx(merged, [fixtures[0]]), merged);
});

test("new dumps keep their first bullet after the repository MDX formatter", async () => {
  const { format } = await import("prettier");
  const output = generateMdx(header, fixtures, "200");
  const formatted = await format(output, { parser: "mdx" });
  assert.equal(formatted, output);
  assert.equal(generateMdx(formatted, fixtures, "200"), formatted);
  const tree = createProcessor().parse(output.slice(header.length));
  let items = 0;
  function visit(node) {
    if (node.type === "listItem") items++;
    node.children?.forEach(visit);
  }
  visit(tree);
  assert.equal(items, fixtures.length);
});

test("authored inline introductions and heading-free lists stay unique and byte-stable", async () => {
  for (const slug of ["shaolin", "breakfast-chili", "interviews"]) {
    const input = await readFile(`content/chronicles/${slug}.mdx`, "utf8");
    const { sections } = await import("../scripts/generate-snapshots.mjs");
    for (const section of sections(input)) {
      const entries = [
        ...section.source.matchAll(
          /<(TcdbSnapshot|ClanSnapshot|CategorySnapshot|SetCollector) (tag|category|set)="([^"]+)"\s*\/>/g,
        ),
      ];
      if (!entries.length) continue;
      const names = {
        TcdbSnapshot: "homie",
        ClanSnapshot: "clan",
        CategorySnapshot: "category",
        SetCollector: "set",
      };
      const rows = entries.map((m) =>
        row(names[m[1]], m[3], { trade_id: section.trade ?? null }),
      );
      if (section.snapshotLists.length > 1) {
        assert.throws(
          () => generateMdx(input, rows, section.release),
          /Multiple snapshot lists/,
        );
        continue;
      }
      const output = generateMdx(input, rows, section.release);
      for (const entry of entries)
        assert.equal(
          output.split(entry[0]).length,
          input.split(entry[0]).length,
        );
      assert.equal(generateMdx(output, rows, section.release), output);
    }
  }
  for (const introduction of [
    "A prose introduction. data dump:",
    "DATA DUMP:",
    "Just prose.",
  ]) {
    const input =
      header +
      `<ReleaseSection alterEgo="cardattack" releaseId="200">\n  ${introduction}\n\n- <TcdbSnapshot tag="first" />\n</ReleaseSection>\n`;
    const output = generateMdx(input, [row("homie", "first")], "200");
    assert.ok(output.includes(introduction));
    assert.equal(output.match(/tag="first"/g).length, 1);
    assert.equal(generateMdx(output, [row("homie", "first")], "200"), output);
  }
});

test("separate or mixed snapshot lists require a choice", () => {
  const input =
    header +
    `<ReleaseSection alterEgo="cardattack" releaseId="200">\n- <TcdbSnapshot tag="first" />\n\nProse.\n\n- <TcdbSnapshot tag="second" />\n</ReleaseSection>`;
  assert.throws(
    () => generateMdx(input, [row("homie", "first")], "200"),
    /Multiple snapshot lists/,
  );
  assert.throws(
    () =>
      generateMdx(
        input.replace("\n\nProse.\n\n", "\n- Authored prose\n"),
        [row("homie", "first")],
        "200",
      ),
    /Ambiguous mixed/,
  );
});

test("a prose-first list cannot hide an ambiguous snapshot merge", () => {
  const input =
    header +
    '<ReleaseSection alterEgo="cardattack" releaseId="200">\n- Authored prose\n- <TcdbSnapshot tag="first" />\n</ReleaseSection>';
  assert.throws(
    () => generateMdx(input, [row("homie", "first")], "200"),
    /Ambiguous mixed/,
  );
});

test("historical query selects dated measurements rather than latest rankings", async () => {
  const { SNAPSHOT_SQL } = await import("../scripts/generate-snapshots.mjs");
  assert.match(SNAPSHOT_SQL, /FROM dojo\.homie_tcdb_snapshot_rt AS r/);
  assert.match(SNAPSHOT_SQL, /WHERE r\.ranking_at = \$1::date/);
  assert.doesNotMatch(SNAPSHOT_SQL, /homie_tcdb_ranking_rt/);
});

test("mixed acquisitions reference one daily Giannis measurement without moving trade traffic", () => {
  const item = row("homie", "giannis", {
    card_count: 108,
    sources: [
      {
        family: "homie",
        slug: "giannis",
        kind: "lcs",
        key: "great-lakes",
        quantity: 5,
      },
      {
        family: "homie",
        slug: "giannis",
        kind: "trade",
        key: "899599",
        quantity: 3,
      },
    ],
  });
  const result = generateMdx(header, [item], "7");
  assert.equal(result.match(/<TcdbSnapshot/g)?.length, 1);
  assert.match(result, /great-lakes\) \(5\)/);
  assert.match(result, /899599\) \(3\)/);
  assert.doesNotMatch(result, /tcdbTradeId=| lcs=/);
  assert.equal(generateMdx(result, [item], "7"), result);
  assert.throws(
    () =>
      generateMdx(result, [{ ...item, sources: item.sources.slice(1) }], "7"),
    /Conflicting source/,
  );
});
