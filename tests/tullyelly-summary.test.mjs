import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  writing,
  words,
  setScore,
  allPages,
  completedIssues,
  recapKey,
  renderSection,
  mergeRecap,
  placeRecap,
  verifiedRelease,
} from "../scripts/tullyelly-summary.mjs";
import { PRODUCTION, requestDate } from "../scripts/generate-snapshots.mjs";
const source = (body, day = "2026-12-12", draft = false) =>
  `---\ntitle: test\ndate: "${day}"\ndraft: ${draft}\n---\n\n${body}\n`;
const releaseResponse = {
  rows: [
    {
      branch_id: PRODUCTION.branch_id,
      database: PRODUCTION.database_name,
      id: "196",
    },
  ],
  truncated: false,
};
const period = { from: "0001-01-01", through: "2026-12-12" };
const key = recapKey(period);
const section = renderSection({
  key,
  releaseId: "196",
  narrative: "A verified milestone.",
  scorecard: "Three published Chronicles.",
  highlights: ["One discovery."],
});

test("mixed MDX counts visible prose, separates Cipher Says and excludes generated/code/props", () => {
  const body =
    '<ReleaseSection alterEgo="cardattack" releaseId="999">\nHello **bright world**. [Two words](https://example.org)\n\n<CipherSays>Three more words.</CipherSays>\n\n<SetCollector set="not-words" />\n\n`not counted`\n\n```js\nconst omitted = true;\n```\n</ReleaseSection>';
  const result = writing(
    [
      { slug: "a", source: source(body + "\n\n" + section) },
      { slug: "draft", source: source("skip", "2026-12-12", true) },
    ],
    period,
  );
  assert.equal(result.chronicles, 1);
  assert.equal(result.words, 8);
  assert.equal(result.cipherWords, 3);
  assert.equal(words("don't café 2026 https://example.org"), 3);
});
test("date boundaries, unique days, duplicate slugs and streaks", () => {
  const rows = ["2026-12-09", "2026-12-10", "2026-12-12", "2026-12-13"].map(
    (day, i) => ({ slug: String(i), source: source("one two", day) }),
  );
  const result = writing(rows, { from: "2026-12-09", through: "2026-12-12" });
  assert.equal(result.chronicles, 3);
  assert.equal(result.activeDays, 3);
  assert.equal(result.longestStreak, 2);
  assert.throws(() => writing([rows[0], rows[0]], period));
  assert.equal(
    requestDate(undefined, new Date("2026-12-13T05:30:00Z")),
    "2026-12-12",
  );
});
test("December 12 fixture distinguishes header count, IDs and shared TCDb identity", () => {
  const rows = Array.from({ length: 978 }, (_, i) => ({
    set_collector_header_id: i === 977 ? 1000 : i + 1,
    set_slug: `set-${i}`,
    tcdb_set_url: "shared",
    snapshot_date: i < 974 ? "2026-12-12" : null,
    set_collector_snapshot_id: i + 1,
    total_cards: 10,
    cards_owned: i < 59 ? 10 : i < 71 ? 9 : 6,
  }));
  rows.push({ ...rows[0], snapshot_date: "2026-01-01", cards_owned: 1 });
  assert.deepEqual(setScore(rows, "2026-12-12"), {
    headers: 978,
    slugs: 978,
    highestId: 1000,
    measured: 974,
    unmeasured: 4,
    complete: 59,
    oneShort: 12,
    nextThousandGap: 22,
  });
});
test("snapshot cutoff and latest ID tie-break", () => {
  const row = {
    set_collector_header_id: 1,
    set_slug: "courtside",
    total_cards: 147,
  };
  const rows = [
    {
      ...row,
      snapshot_date: "2026-03-29",
      set_collector_snapshot_id: 1,
      cards_owned: 133,
    },
    {
      ...row,
      snapshot_date: "2026-04-29",
      set_collector_snapshot_id: 2,
      cards_owned: 146,
    },
    {
      ...row,
      snapshot_date: "2026-04-29",
      set_collector_snapshot_id: 3,
      cards_owned: 147,
    },
  ];
  assert.equal(setScore(rows, "2026-03-29").complete, 0);
  assert.equal(setScore(rows, "2026-04-29").complete, 1);
});
test("pagination exhaustion, caps, missing access and repeated cursors", async () => {
  assert.deepEqual(
    await allPages(async (c) =>
      c ? { rows: [2], next: null } : { rows: [1], next: "two" },
    ),
    { rows: [1, 2], complete: true },
  );
  assert.equal(
    (await allPages(async () => ({ rows: [], truncated: true }))).complete,
    false,
  );
  assert.equal(
    (await allPages(async () => ({ unavailable: true }))).complete,
    false,
  );
  await assert.rejects(allPages(async () => ({ rows: [], next: "same" })));
});
test("reopened/reclosed issues counted once and missing histories labeled", () => {
  const issue = {
    key: "WU-1",
    historyComplete: true,
    transitions: [
      { day: "2026-04-01", toCategory: "done" },
      { day: "2026-04-02", toCategory: "new" },
      { day: "2026-04-03", toCategory: "done" },
    ],
  };
  assert.deepEqual(
    completedIssues([issue, issue], "2026-01-01", "2026-12-12"),
    { complete: true, keys: ["WU-1"] },
  );
  assert.equal(
    completedIssues(
      [{ ...issue, historyComplete: false }],
      "2026-01-01",
      "2026-12-12",
    ).complete,
    false,
  );
});
test("append preserves unrelated same-release section; refresh and identical reruns", () => {
  const original = source(
    '<ReleaseSection alterEgo="tullyelly" releaseId="196">Original notes.</ReleaseSection>',
  );
  const added = mergeRecap(original, section, key);
  assert.ok(added.startsWith(original.trimEnd()));
  assert.equal(mergeRecap(added, section, key), added);
  const updated = section.replace("verified milestone", "new milestone");
  assert.equal(
    mergeRecap(added, updated, key).split("Original notes.").length,
    2,
  );
  assert.notEqual(recapKey({ from: "2026-01-01", through: "2026-12-12" }), key);
});
test("release identity/empty/truncated failure before placement", () => {
  const row = {
    branch_id: PRODUCTION.branch_id,
    database: PRODUCTION.database_name,
    id: "196",
  };
  assert.equal(verifiedRelease({ rows: [row], truncated: false }), "196");
  for (const response of [
    { rows: [] },
    { rows: [{ ...row, id: "" }] },
    { rows: [{ ...row, branch_id: "dev" }] },
    { rows: [row], truncated: true },
  ])
    assert.throws(() => verifiedRelease(response));
});
test("today's draft, historical period, missing/unavailable/ambiguous checkout and source conflict", async () => {
  const dir = await mkdtemp(join(tmpdir(), "wu1398-"));
  try {
    const options = {
      directory: dir,
      day: "2026-12-12",
      section,
      key,
      releaseResponse,
    };
    assert.equal((await placeRecap(options)).section, section);
    const path = join(dir, "today.mdx");
    await writeFile(path, source("Authored draft.", "2026-12-12", true));
    assert.equal((await placeRecap(options)).status, "updated");
    const before = await readFile(path, "utf8");
    assert.equal((await placeRecap(options)).status, "unchanged");
    assert.equal(await readFile(path, "utf8"), before);
    await assert.rejects(
      placeRecap({ ...options, expectedSource: "outdated" }),
    );
    await writeFile(join(dir, "other.mdx"), source("other"));
    assert.equal((await placeRecap(options)).status, "chat");
    assert.equal(
      (await placeRecap({ ...options, directory: join(dir, "unavailable") }))
        .section,
      section,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("placement rejects missing production lookup and mismatched release before any filesystem access", async () => {
  await assert.rejects(
    placeRecap({ day: "2026-12-12", section, key, directory: "/unavailable" }),
  );
  await assert.rejects(
    placeRecap({
      day: "2026-12-12",
      section: section.replace('releaseId="196"', 'releaseId="195"'),
      key,
      releaseResponse,
      directory: "/unavailable",
    }),
  );
});

test("all-time, date-range and focus reports use the same valid literal-prop renderer", () => {
  for (const [from, focus] of [
    ["0001-01-01", "whole-site"],
    ["2026-03-29", "whole-site"],
    ["0001-01-01", "1000-sets"],
  ]) {
    const reportKey = recapKey({ from, through: "2026-12-12" }, focus);
    const mdx = renderSection({
      key: reportKey,
      releaseId: "196",
      narrative: "Verified story.",
      scorecard: "Fixture counts.",
    });
    assert.ok(mdx.includes('alterEgo="tullyelly" releaseId="196"'));
    assert.equal(
      writing([{ slug: "summary", source: source(mdx) }], period).words,
      0,
    );
  }
});

test("editor formatting does not cause an unchanged recap to be rewritten", async () => {
  const { format } = await import("prettier");
  const formatted = await format(source(section), {
    parser: "mdx",
    printWidth: 45,
  });
  assert.equal(mergeRecap(formatted, section, key), formatted);
});
