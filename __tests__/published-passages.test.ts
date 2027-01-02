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

test("repeated release and persona cannot silently replace a memory", () => {
  const output = execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "--input-type=module",
      "-e",
      `
 import {changedPassages} from "./scripts/check-published-passages.ts";
 import {readFileSync} from "node:fs";
 const part=(text,key="")=>'<ReleaseSection alterEgo="cardattack" releaseId="198" '+key+'>'+text+'</ReleaseSection>';
 const a=part("first"),b=part("BOX-17-HEISMAN",'sectionKey="box-17-heisman"'),c=part("third");
 const join=(...parts)=>parts.join("\\n\\n");
 const compare=(...parts)=>changedPassages("the-lazer",join(a,b),join(...parts));
 const mad=readFileSync("content/chronicles/madvillainy.mdx","utf8");
 console.log(JSON.stringify([compare(c,a,b),compare(a,c),compare(b,a),compare(a,b.replace("BOX","OTHER")),compare(a,b,c),changedPassages("legacy",join(a,c),join(c,a)),changedPassages("madvillainy",mad,mad.replace('tcdbTradeId="859536"',''))]));
 `,
    ],
    { encoding: "utf8" },
  );
  const [prepend, remove, move, reuse, append, legacy, mad] =
    JSON.parse(output);
  for (const [result, reason] of [
    [prepend, "moved to the-lazer#release-section-3"],
    [remove, "removed"],
    [move, "moved to the-lazer#release-section-1"],
    [reuse, "changed or ambiguous"],
  ])
    expect(result.join(" ")).toContain(
      "the-lazer#release-section-2 (box-17-heisman) " + reason,
    );
  expect(append).toEqual([]);
  expect(legacy.join(" ")).toContain(
    "legacy#release-section-2 (legacy section) moved",
  );
  expect(mad).toContain(
    "madvillainy#release-section-2 (trade 859536) → removed",
  );
});
