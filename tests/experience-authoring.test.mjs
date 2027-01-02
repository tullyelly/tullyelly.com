import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  sectionFor,
  chooseSaved,
  experienceFindings,
  draftPlan,
} from "../scripts/experience-authoring.mjs";
const date = "2026-12-30";
const row = {
  id: randomUUID(),
  collection: "lcs",
  on: "2026-12-29",
  name: "Three Stars",
  key: "three-stars",
  revision: 1,
  publishable: true,
  links: [],
};
const source = `---
draft: true
date: "${date}"
---
My prose.

![keep](/images/keep.webp)
`;
const draft = { source, date, draft: true };
test("chooser excludes drafts from publication and retains exact positions", () => {
  const link = {
    slug: "agents",
    ordinal: 2,
    sourceHash: "a".repeat(64),
    verified: true,
    status: "draft",
  };
  const rows = [{ ...row, links: [link] }];
  assert.equal(
    chooseSaved(rows, {
      state: "pending",
      name: "stars",
      on: row.on,
      id: row.id,
    })[0].state,
    "prepared",
  );
  const published = { ...link, status: "published" };
  assert.deepEqual(
    chooseSaved([
      { ...row, links: [link, published, { ...published, ordinal: 4 }] },
    ])[0].stories,
    ["/shaolin/agents#release-section-2", "/shaolin/agents#release-section-4"],
  );
});
test("copy only, guarded append, interruption, edited source and private data", () => {
  const input = { rows: [row], date, drafts: [draft] };
  const preview = draftPlan(input);
  assert.equal(preview.merged, undefined);
  assert.match(preview.snippet, /lcsDate="2026-12-29"/);
  assert.equal(
    draftPlan({ ...input, drafts: [], edit: true }).merged,
    undefined,
  );
  assert.throws(() => draftPlan({ ...input, drafts: [draft, draft] }));
  const edit = { ...input, edit: true, expectedHash: preview.sourceHash };
  assert.throws(() =>
    draftPlan({ ...edit, drafts: [{ ...draft, source: source + "more" }] }),
  );
  const { merged } = draftPlan(edit);
  assert.ok(merged.startsWith(source));
  assert.equal(
    draftPlan({ ...edit, drafts: [{ ...draft, source: merged }] }).merged,
    merged,
  );
  assert.throws(() =>
    draftPlan({
      ...edit,
      drafts: [{ ...draft, source: merged.replace("Activity", "Edited") }],
    }),
  );
  assert.throws(() => sectionFor({ ...row, publishable: false }, date));
  assert.throws(() => sectionFor({ ...row, privateNote: "secret" }, date));
  assert.throws(() => sectionFor({ ...row, key: '"><Tag />' }, date));
  assert.deepEqual(experienceFindings(merged, [row]), []);
  assert.equal(experienceFindings(merged, [])[0].issue, "orphan");
  assert.equal(
    experienceFindings(merged.replace("lcs=", "bricks="), [row])[0].issue,
    "invalid-experience-source",
  );
  assert.equal(
    experienceFindings(merged.replace(/experienceId="[^"]+"/, ""), [row])[0]
      .issue,
    "missing-link",
  );
});
test("all collection routes preserve independent dates", () => {
  for (const collection of [
    "bricks",
    "sets",
    "trade",
    "usps",
    "save-point",
    "golden-age",
    "table-schema",
    "crates",
  ]) {
    const item = { ...row, collection, key: "123", measuredOn: "2026-12-15" };
    const mdx = sectionFor(item, date);
    if (collection === "bricks") assert.match(mdx, /bricksDate="2026-12-29"/);
    if (collection === "sets") assert.match(mdx, /snapshotDate="2026-12-15"/);
    assert.deepEqual(experienceFindings(source + mdx, [item]), []);
  }
});
test("absent evidence is unverified and does not suppress later findings", () => {
  const other = { ...row, id: randomUUID() };
  const text =
    source + sectionFor(row, date) + "\n\n" + sectionFor(other, date);
  assert.deepEqual(
    experienceFindings(text).map((f) => f.issue),
    ["unverified", "unverified"],
  );
  assert.deepEqual(
    experienceFindings(text, [other]).map((f) => f.issue),
    ["orphan"],
  );
  assert.deepEqual(
    experienceFindings(text.replace(" lcs=", "\n  lcs="), [row, other]),
    [],
  );
});

test("postal drafts use the original visit date and omit correspondence", () => {
  const office = {
    ...row,
    collection: "usps",
    key: "appleton-sdc",
    name: "private",
  };
  const mdx = sectionFor(office, date);
  assert.match(mdx, /usps="appleton-sdc" uspsDate="2026-12-29"/);
  assert.doesNotMatch(mdx, /private|tcdbTradeId/);
  assert.throws(() => sectionFor({ ...office, tracking: "private" }, date));
  assert.doesNotMatch(sectionFor(office, row.on), /uspsDate/);
});
test("same-day Bricks uses the public number without a date override", () => {
  const item = { ...row, collection: "bricks", key: "21266", on: date };
  const mdx = sectionFor(item, date);
  assert.match(mdx, /bricks="21266"/);
  assert.doesNotMatch(mdx, /bricksDate/);
  assert.deepEqual(experienceFindings(source + mdx, [item]), []);
});
test("a later Crates story retains the saved identity without adding a music appearance", () => {
  const item = { ...row, collection: "crates", key: "artist-album" };
  const mdx = sectionFor(item, date);
  assert.match(mdx, /alterEgo="theabbott"/);
  assert.ok(mdx.includes(item.id));
  assert.doesNotMatch(mdx, /MusicEmbed|playlist|youtube/i);
  assert.deepEqual(experienceFindings(source + mdx, [item]), []);
});
