import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assess } from "../scripts/experience-visibility.mjs";
const baseline = JSON.parse(
  readFileSync("db/diagnostics/experiences/launch-visibility.json", "utf8"),
);
test("matching historical events do not establish public parity", () => {
  const result = assess([...baseline].reverse());
  assert.deepEqual(
    result.map((x) => x.hiddenByDirectSwitch),
    [336, 337],
  );
  assert.ok(result.every((x) => x.decision === "hold"));
});
test("missing environments, reclassified facts and unexpected publication stop the comparison", () => {
  assert.throws(() => assess([baseline[0], baseline[0]]));
  for (const change of [
    (r) => r.impact.lcs.visible++,
    (r) => r.impact.trade.matching--,
    (r) => r.site_rows.usps_visit++,
    (r) => (r.set_changes = "1"),
    (r) => (r.public_revision_rows = "1"),
    (r) => (r.db = "other"),
  ]) {
    const copy = structuredClone(baseline);
    change(copy[1]);
    assert.throws(() => assess(copy));
  }
});
test("146 requires complete visible imports and still holds activation", () => {
  const reports = structuredClone(baseline);
  for (const [i, row] of reports.entries()) {
    row.public_subjects = String(i ? 1330 : 1326);
    for (const value of Object.values(row.impact)) value.visible = value.legacy;
  }
  assert.throws(() => assess(baseline, true));
  assert.throws(() => assess(reports));
  assert.ok(
    assess(reports.reverse(), true).every(
      (x) => !x.hiddenByDirectSwitch && x.decision === "hold",
    ),
  );
  reports[0].impact.trade.visible--;
  assert.throws(() => assess(reports, true));
});
