/** @jest-environment node */
import { globSync, readFileSync } from "node:fs";
import { matchesGlob } from "node:path";
import {
  connectedSpecs,
  navigationProjects,
} from "../scripts/browser-projects";
import { scripts } from "../package.json";

test("connected discovery retains every integration spec and no offline spec", () => {
  const paths = globSync(["e2e/**/*.spec.ts", "tests/**/*.spec.ts"]);
  const offline = [
    ...navigationProjects.map((p) => p.testMatch),
    "fruity-motion.spec.ts",
  ].map((p) => "tests/browser/" + p);
  expect(
    paths.filter((file) => file.startsWith("tests/browser/")).sort(),
  ).toEqual(offline.sort());
  const connected = paths.filter(
    (file) =>
      connectedSpecs.testMatch.some((p) => matchesGlob(file, p)) &&
      !connectedSpecs.testIgnore.some((p) => matchesGlob(file, p)),
  );
  expect(connected.sort()).toEqual(
    paths.filter((file) => !offline.includes(file)).sort(),
  );
  expect(connected).toContain("tests/breadcrumb.spec.ts");
  expect(readFileSync("playwright.config.ts", "utf8")).toContain(
    "...connectedSpecs",
  );
});
test("offline commands select only fixture configs, focused runs pin the engine", () => {
  for (const [engine, cmd] of [
    ["chromium", scripts["test:reading"]],
    ["firefox", scripts["test:reading:firefox"]],
    ["webkit", scripts["test:reading:webkit"]],
  ]) {
    expect(cmd).toContain("ENGINE=" + engine + " ");
    expect(cmd).toContain(
      "playwright.navigation.config.ts --project reading-return",
    );
  }
  expect(scripts["test:offline"]).toBe(
    "npm run test:navigation && npm run test:motion",
  );
  for (const config of ["navigation", "motion", "charts", "lost", "facelift"]) {
    const source = readFileSync("playwright." + config + ".config.ts", "utf8");
    expect(source).toMatch(/offline:\s*true/);
    expect(source).not.toMatch(/dotenv|seed-e2e|start:e2e/);
  }
});
