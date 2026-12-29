import path from "node:path";
import { existsSync } from "node:fs";
import markdown from "@eslint/markdown";
import { planChanges } from "./extra-checks.mjs";
import {
  sourceValidationStages,
  applicationBuildStages,
} from "./validation-stages.mjs";

export function parseDoc(source) {
  const parsed = markdown.languages.gfm.parse(
    { body: source },
    { languageOptions: {} },
  );
  if (!parsed.ok) throw Error("Cannot parse Markdown");
  const anchors = new Set(),
    links = [],
    refs = [],
    definitions = new Map();
  const label = (n) =>
    n.type === "html" ? "" : (n.value ?? n.children?.map(label).join("") ?? "");
  function visit(n) {
    if (n.type === "heading") {
      const base = label(n)
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}_ -]/gu, "")
        .replaceAll(" ", "-");
      let id = base,
        i = 0;
      while (anchors.has(id)) id = base + "-" + ++i;
      anchors.add(id);
    }
    if (n.type === "html")
      for (const match of n.value.matchAll(
        /<[a-z][^>]*?\s(?:id|name)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi,
      ))
        anchors.add(match[1] ?? match[2] ?? match[3]);
    if (n.type === "link" || n.type === "image") links.push(n.url);
    if (n.type === "definition") definitions.set(n.identifier, n.url);
    if (n.type === "linkReference" || n.type === "imageReference")
      refs.push(n.identifier);
    n.children?.forEach(visit);
  }
  visit(parsed.ast);
  for (const ref of refs)
    if (definitions.has(ref)) links.push(definitions.get(ref));
  return { anchors, links };
}
export function checkLinks(file, doc, read) {
  const errors = [];
  for (const target of doc.links) {
    if (/^(?:[a-z]+:|\/)/i.test(target)) continue;
    try {
      const [raw, fragment] = target.split("#");
      const local = decodeURIComponent(raw.split("?")[0]);
      const dest = local
        ? path.resolve(path.dirname(file), local)
        : path.resolve(file);
      if (!existsSync(dest))
        errors.push(file + ": missing local link " + target);
      else if (
        fragment &&
        /\.md$/i.test(dest) &&
        !read(dest).anchors.has(decodeURIComponent(fragment))
      )
        errors.push(file + ": missing anchor " + target);
    } catch {
      errors.push(file + ": invalid link " + target);
    }
  }
  return errors;
}

export function checkTable(source, scripts, projects) {
  const table = source.match(
    /<!-- checks:start -->([\s\S]*?)<!-- checks:end -->/,
  )?.[1];
  if (!table) return ["missing checks table"];
  const baseline = new Set([
    "verify:agent",
    ...[...sourceValidationStages, ...applicationBuildStages].map(
      (s) => s[2][1],
    ),
  ]);
  const plan = planChanges(
    { paths: [], scope: "unknown" },
    () => true,
    () => "fixture",
  );
  for (const stage of baseline)
    if (!Object.hasOwn(scripts, stage))
      return ["unknown baseline script " + stage];
  const roles = new Map(
    plan.checks.map((c) => [c.id, c.safety === "owner" ? "Owner" : "Extra"]),
  );
  const nodes = plan.checks.find((c) => c.id === "node").command;
  const errors = [],
    seen = new Set();
  for (const line of table.trim().split("\n").slice(2)) {
    const [, change, role, cell] = line.split("|").map((s) => s.trim());
    const commands = Array.from(
      (cell ?? "").matchAll(/`([^`]+)`/g),
      (m) => m[1],
    );
    if (!commands.length) errors.push("missing command for " + change);
    for (const command of commands) {
      const [, id, project] =
        command.match(/^npm run ([\w:-]+)(?: -- --project ([\w-]+))?$/) ?? [];
      let expected;
      if (id) {
        if (!Object.hasOwn(scripts, id)) errors.push("unknown script " + id);
        const selected = scripts[id]?.match(/--project\s+(\S+)/)?.[1];
        if (selected && !projects.includes(selected))
          errors.push("stale project " + selected + " in " + id);
        if (
          project &&
          (id !== "test:navigation" || !projects.includes(project))
        )
          errors.push("invalid project " + command);
        expected = baseline.has(id)
          ? "Baseline"
          : id === "checks:extra"
            ? "Preview"
            : ["test:navigation", "test:offline"].includes(id)
              ? "Offline"
              : roles.get(id);
        seen.add(id);
      } else if (
        command === "node --import tsx scripts/chronicle-profile.ts select"
      )
        expected = "Automatic";
      else if (
        /^node --import tsx --test \S+$/.test(command) &&
        nodes.includes(command.split(" ").at(-1)) &&
        existsSync(command.split(" ").at(-1))
      )
        expected = "Offline";
      if (!expected || expected !== role)
        errors.push(
          command +
            " expected " +
            (expected ?? "a mapped command") +
            ", found " +
            role,
        );
    }
  }
  for (const id of [
    "verify:agent",
    "checks:extra",
    "test:reading",
    "test:offline",
  ])
    if (!seen.has(id)) errors.push("missing " + id);
  return errors;
}
