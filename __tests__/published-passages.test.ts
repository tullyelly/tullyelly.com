/** @jest-environment node */
import { execFileSync } from "node:child_process";
test("published trade links survive prose and append edits, and flag moved or removed evidence", () => {
  const result = execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "--input-type=module",
      "-e",
      `
import {changedPassages} from "./scripts/check-published-passages.ts";
import {readFileSync} from "node:fs";
const lost=readFileSync("content/chronicles/lost.mdx","utf8");
const section='<ReleaseSection alterEgo="cardattack">Added</ReleaseSection>';
const check=value=>changedPassages("lost",lost,value);
console.log(JSON.stringify([check(lost.replace("<ReleaseSection",section+"\\n\\n<ReleaseSection")),check(lost.replace('tcdbTradeId="880998"','')),check(lost+"\\n\\nProse"),check(lost+"\\n\\n"+section),check(lost.replace("draft: false","draft: true")),check(lost.replace("880998","999999"))]));
`,
    ],
    { encoding: "utf8" },
  );
  const [move, remove, words, append, draft, reassign] = JSON.parse(result);
  expect(move).toContain(
    "lost#release-section-4 (trade 880998) → #release-section-5",
  );
  for (const conflicts of [remove, reassign])
    expect(conflicts).toContain(
      "lost#release-section-4 (trade 880998) → removed",
    );
  expect([words, append, draft]).toEqual([[], [], []]);
});
