/** @jest-environment node */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { scripts } from "../package.json";

test("james prepares once and stops at the first failure", () => {
  const expected = [
    "lint",
    "prepare:content",
    "typecheck:prepared",
    "test:prepared",
  ];
  for (const fail of [...expected, ""]) {
    const r = spawnSync(
      "bash",
      [
        "-c",
        `npm(){
 if [ "$2" = typecheck ]; then ${scripts.typecheck}; return; fi
 echo "$2"
 [ "$2" != "$FAIL" ]
}
${scripts.james}`,
      ],
      { env: { NODE_ENV: "test", FAIL: fail }, encoding: "utf8" },
    );
    expect(r.stdout.trim().split("\n")).toEqual(
      fail ? expected.slice(0, expected.indexOf(fail) + 1) : expected,
    );
    expect(r.status).toBe(fail ? 1 : 0);
  }
  expect(scripts.test).toContain("prepare:content");
});
test("application push runs one thresholded suite and propagates failure", () => {
  const hook = readFileSync(".husky/pre-push", "utf8");
  expect(hook).not.toContain("test:smoke");
  for (const fail of ["lint", "typecheck", "test:ci:prepared", ""]) {
    const result = spawnSync(
      "bash",
      [
        "-c",
        `node(){
 case "$1" in
 --import) return 2 ;;
 -e) [[ "$2" != *workspaces* ]] ;;
 esac
}
npm(){ echo "called $3"; [ "$3" != "$FAIL" ]; }
${hook}`,
      ],
      { env: { NODE_ENV: "test", FAIL: fail }, encoding: "utf8" },
    );
    const order = ["lint", "typecheck", "test:ci:prepared"];
    expect(
      result.stdout
        .split("\n")
        .filter((s) => s.startsWith("called "))
        .map((s) => s.slice(7)),
    ).toEqual(fail ? order.slice(0, order.indexOf(fail) + 1) : order);
    expect(result.status).toBe(fail ? 1 : 0);
  }
});
