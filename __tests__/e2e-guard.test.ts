/** @jest-environment node */
import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
  copyFileSync,
} from "node:fs";
import { join } from "node:path";
import { scripts } from "../package.json";

const target =
  "postgresql://tullyelly_ci:fixture@127.0.0.1:5432/tullyelly_test";
test("direct seed entry refuses before client creation and redacts client errors", () => {
  const root = mkdtempSync(join(process.cwd(), ".seed-test-"));
  try {
    copyFileSync("scripts/e2e-target.mjs", join(root, "e2e-target.mjs"));
    const source = readFileSync("scripts/seed-e2e.mjs", "utf8")
      .replace('import "../lib/dns-polyfill.js";', "")
      .replace(
        'import { Client } from "pg";',
        `class Client {
 constructor(options){ console.log("client");this.url=options.connectionString }
 connect(){console.log("connect");throw new Error(this.url)}
 }`,
      );
    expect(source).not.toContain('from "pg"');
    writeFileSync(join(root, "seed.mjs"), source);
    function run(env: Record<string, string>, file = "") {
      writeFileSync(join(root, ".env.test"), file);
      const r = spawnSync(process.execPath, ["seed.mjs"], {
        cwd: root,
        env: { NODE_ENV: "test", ...env },
        encoding: "utf8",
      });
      expect(r.stdout + r.stderr).not.toMatch(/fixture|postgres|127\.0\.0\.1/);
      return [r.status, r.stdout.trim()];
    }
    for (const CI of ["true", "false"]) {
      for (const value of [
        "",
        "bad",
        target + "?host=prod",
        target.replace("127.0.0.1", "prod"),
        target.replace("_test", "_main"),
      ]) {
        expect(run({ CI, TEST_DATABASE_URL: value })).toEqual([1, ""]);
      }
    }
    expect(run({ DATABASE_URL: target })).toEqual([1, ""]);
    expect(run({ TEST_DATABASE_URL: target, DATABASE_URL: "other" })).toEqual([
      1,
      "",
    ]);
    expect(
      run({ TEST_DATABASE_URL: target }, "TEST_DATABASE_URL=other"),
    ).toEqual([1, ""]);
    expect(
      run({ SKIP_DB: "true", TEST_DATABASE_URL: target }, "SKIP_DB=false")[0],
    ).toBe(0);
    expect(run({}, "TEST_DATABASE_URL=" + target)).toEqual([
      1,
      "client\nconnect",
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 30000);

test("cold and reused lifecycle stop on preparation failure", () => {
  for (const fail of ["yes", "no"]) {
    const r = spawnSync(
      "bash",
      [
        "-c",
        `npm(){ echo "$2"; [ "$2" != prepare:content ] || [ "$FAIL" = no ]; }
 node(){ :; }
 ${scripts["pretest:e2e"]} && npm run build:e2e:prepared`,
      ],
      { env: { NODE_ENV: "test", FAIL: fail }, encoding: "utf8" },
    );
    expect(r.status).toBe(fail === "yes" ? 1 : 0);
    expect(r.stdout.trim().split("\n")).toEqual(
      fail === "yes"
        ? ["prepare:content"]
        : ["prepare:content", "pretest:e2e:seed", "build:e2e:prepared"],
    );
  }
  expect(scripts["start:e2e:prepared"]).toMatch(
    /^npm run build:e2e:prepared &&/,
  );
  expect(scripts["build:e2e"]).toContain("prepare:content");
});
