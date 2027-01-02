// Compare aggregate reports only. Source counts are branch-local and time-sensitive.
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { pathToFileURL } from "node:url";

const baseline = JSON.parse(
  readFileSync("db/diagnostics/experiences/launch-visibility.json", "utf8"),
);
const categories = {
  trade: "tcdb_trade",
  lcs: "lcs_visit",
  usps: "usps_visit",
  bricks: "bricks_build",
};

export function assess(reports, published = false) {
  if (!Array.isArray(reports) || reports.length !== 2)
    throw Error("Require two reports");
  return baseline.map((original, index) => {
    const expected = structuredClone(original);
    if (published) {
      expected.public_subjects = ["1326", "1330"][index];
      for (const row of Object.values(expected.impact))
        row.visible = row.legacy;
    }
    const report = reports.find((row) => row?.branch === expected.branch);
    if (!report || report.db !== "tullyelly_db")
      throw Error("Missing branch or database mismatch");
    let hidden = 0;
    for (const [kind, category] of Object.entries(categories)) {
      const row = report.impact?.[kind];
      if (
        !row ||
        !Number.isSafeInteger(row.legacy) ||
        row.legacy < 0 ||
        row.legacy !== row.matching ||
        row.matching !== report.site_rows?.[category] ||
        !Number.isSafeInteger(row.visible) ||
        row.visible < 0 ||
        row.visible > row.legacy
      )
        throw Error(
          "Unreconciled activity on " + expected.branch + " for " + kind,
        );
      hidden += row.legacy - row.visible;
    }
    if (!isDeepStrictEqual(report, expected))
      throw Error("Visibility baseline changed on " + expected.branch);
    return {
      branch: report.branch,
      hiddenByDirectSwitch: hidden,
      decision: "hold",
    };
  });
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  console.log(
    JSON.stringify(
      assess(
        JSON.parse(readFileSync(0, "utf8")),
        process.argv[2] === "--public",
      ),
    ),
  );
