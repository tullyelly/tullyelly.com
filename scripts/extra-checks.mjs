import { record } from "./review-evidence.mjs";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { discover } from "./change-set.cjs";
import {
  sourceValidationStages,
  applicationBuildStages,
} from "./validation-stages.mjs";

const nodeTests = [
  "bricks-advisory",
  "chronicle-advisory",
  "generate-snapshots",
  "optimus-migrate",
  "optimus-remote",
  "optimus-upload",
  "optimus-verification",
  "tullyelly-summary",
  "extra-checks",
].map((name) => "tests/" + name + ".test.mjs");
const reading = ["test:reading", "test:reading:firefox", "test:reading:webkit"];
const rules = [
  [/menu|search|vitest/i, "menu and search", ["test:components", "facelift"]],
  [/chart|recharts|traffic/i, "chart sizing", ["charts"]],
  [
    /directory|cardattack|collection|homie|clan|ranking|volleyball|set-collector/i,
    "collection and directory",
    ["facelift", "charts"],
  ],
  [/navigation|reading|return|history|scroll|link/i, "navigation", reading],
  [
    /chronicle|contentlayer|mdx|lost/i,
    "authored content",
    ["node", "lost", "facelift", ...reading, "check:emdash"],
  ],
  [/^app\/.*\.mdx$/, "static MDX", ["validate-frontmatter", "validate-seo"]],
  [
    /images?\/|optimus|carousel|photograph|\.(webp|jpe?g|png|gif|avif)$/i,
    "image references and catalog",
    ["optimus", "node"],
  ],
  [/^public\/images\//, "source image pairs", ["images:check"]],
  [
    /metadata|seo|\/(page|layout)\./,
    "route metadata",
    ["lint:metadata", "test:seo"],
  ],
  [/^app\//, "application route", ["guard:self-fetch", "test:e2e"]],
  [/^docs\/|\.md$/, "documentation", ["docs:check"]],
  [/^(app|components|content|pages)\//, "user-facing copy", ["check:emdash"]],
  [
    /^(scripts|__tests__|tests|\.github|\.husky|\.agents)\/|^\.jira\/|^playwright\./,
    "tooling and test fixtures",
    ["node"],
  ],
  [
    /^(db|prisma)\/|database|migration|^lib\/db|\.sql$/i,
    "database boundary",
    ["database", "node"],
  ],
  [
    /bricks|cardattack-membership|automation\//i,
    "protected operation mocks",
    ["test:bricks", "test:cardattack"],
  ],
  [/motion|fruity/i, "motion preferences", ["test:motion"]],
  [
    /^tests\/browser|^playwright\.|^package(-lock)?\.json$|^tsconfig|^app\/globals|^components\/(ui|app-shell)\/|^lib\/shared/,
    "shared fixture or dependency",
    [
      "test:components",
      "node",
      "charts",
      "facelift",
      "lost",
      "optimus",
      "test:motion",
      ...reading,
    ],
  ],
];
const owner = new Set(["test:e2e", "test:seo", "database"]);
const configs = {
  charts: "charts",
  facelift: "facelift",
  lost: "lost",
  optimus: "navigation",
};
const engines = {
  ...Object.fromEntries(Object.keys(configs).map((id) => [id, "chromium"])),
  "test:motion": "chromium",
  "test:reading": "chromium",
  "test:reading:firefox": "firefox",
  "test:reading:webkit": "webkit",
};
const require = createRequire(import.meta.url);
function browserPath(engine) {
  try {
    const pw = require("@playwright/test");
    const binary = pw[engine].executablePath();
    if (engine !== "chromium") return binary;
    const registry = require("playwright-core/lib/server/registry/index");
    return registry.registry
      .findExecutable("chromium-headless-shell")
      .executablePath();
  } catch {
    return null;
  }
}
export function planChanges(
  change,
  available = existsSync,
  enginePath = browserPath,
) {
  const reasons = new Map();
  function add(id, why) {
    if (!reasons.has(id)) reasons.set(id, new Set());
    reasons.get(id).add(why);
  }
  let uncertain = change.scope === "unknown";
  for (const path of change.paths) {
    let classified = false;
    for (const [pattern, reason, checks] of rules) {
      if (!pattern.test(path)) continue;
      if (
        !["user-facing copy", "application route", "route metadata"].includes(
          reason,
        )
      )
        classified = true;
      for (const id of checks) add(id, reason);
    }
    if (!classified) uncertain = true;
  }
  if (uncertain)
    for (const [, , checks] of rules)
      for (const id of checks) add(id, "unknown scope");
  if (change.scope !== "empty") add("format:check", "supported changed files");
  if (reasons.has("lost") || reasons.has("facelift"))
    add("prepare:content", "generated fixture inputs");
  const checks = [];
  for (const [id, why] of reasons) {
    const engine = engines[id];
    const command =
      id === "database"
        ? null
        : id === "node"
          ? ["node", "--import", "tsx", "--test", ...nodeTests]
          : configs[id]
            ? [
                "playwright",
                "test",
                "--config",
                "playwright." + configs[id] + ".config.ts",
                ...(id === "optimus" ? ["--project", "optimus"] : []),
              ]
            : ["npm", "run", id];
    const requires = [];
    if (owner.has(id)) requires.push("owner-operated");
    else {
      if (
        !available(
          "node_modules/.bin/" +
            (engine
              ? "playwright"
              : id === "test:components"
                ? "vitest"
                : id === "format:check"
                  ? "prettier"
                  : "tsx"),
        )
      )
        requires.push("dependencies");
      if (engine) {
        const binary = enginePath(engine);
        if (!binary || !available(binary)) requires.push(engine + " browser");
      }
      if (id === "images:check" && !available("public/images/source"))
        requires.push("image source directory");
      if (id === "format:check" && !change.base)
        requires.push("comparison base");
    }
    checks.push({
      id,
      command,
      safety: owner.has(id) ? "owner" : "offline",
      reasons: [...why],
      requires,
      dependsOn: ["lost", "facelift"].includes(id) ? ["prepare:content"] : [],
    });
  }
  checks.sort(
    (a, b) =>
      Number(b.id === "prepare:content") - Number(a.id === "prepare:content"),
  );
  return {
    ...change,
    uncertain,
    profile: "provisional",
    baseline: [...sourceValidationStages, ...applicationBuildStages].map(
      ([label, , args]) => ({ label, command: args[1] }),
    ),
    checks,
  };
}
export function currentPlan() {
  return planChanges(discover());
}
export function describe(plan) {
  return [
    `Provisional ${plan.scope} scope (${plan.paths.length} paths)${plan.uncertain ? " • conservative selection" : ""}`,
    "Application baseline includes docs:check via lint and delegates remote images to WU-1531. Stages " +
      plan.baseline.map((stage) => stage.command).join(", "),
    ...plan.checks.map(
      (c) =>
        `[${c.safety}] ${c.command?.join(" ") ?? c.id} • ${c.reasons.join(", ")}${c.dependsOn.length ? " • after " + c.dependsOn.join(", ") : ""}${c.requires.length ? " • needs " + c.requires.join(", ") : ""}`,
    ),
  ].join("\n");
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const args = process.argv.slice(2);
  if (args.some((a) => !["--json", "--run"].includes(a)))
    throw Error("Expected --run or --json");
  const json = args.includes("--json");
  if (args.includes("--run")) {
    const { runExtras } = await import("./run-extras.mjs");
    const controller = new AbortController();
    for (const name of ["SIGINT", "SIGTERM"])
      process.once(name, () => controller.abort());
    const report = await runExtras(controller.signal, undefined, currentPlan);
    record("extras", { report });
    console.log(
      json
        ? JSON.stringify(report)
        : [
            `Provisional ${report.revision ?? "unknown"} • ${report.outcome}`,
            ...report.results.map(
              (r) => `${r.id} ${r.status} (${r.durationMs}ms) • ${r.reason}`,
            ),
          ].join("\n"),
    );
    if (report.outcome !== "passed") process.exitCode = 1;
  } else {
    const plan = currentPlan();
    console.log(json ? JSON.stringify(plan) : describe(plan));
  }
}
