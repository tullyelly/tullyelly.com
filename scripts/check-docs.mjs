#!/usr/bin/env node
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { globSync } from "glob";
import matter from "gray-matter";

import { parseDoc, checkLinks, checkTable } from "./docs-validation.mjs";
import { navigationProjects } from "./browser-projects.ts";
const cache = new Map();
function read(file) {
  const key = path.resolve(file);
  if (!cache.has(key))
    cache.set(key, parseDoc(matter(readFileSync(key, "utf8")).content));
  return cache.get(key);
}
const scripts = JSON.parse(readFileSync("package.json", "utf8")).scripts;
const files = [
  "AGENTS.md",
  "README.md",
  "CONTRIBUTING.md",
  ".github/pull_request_template.md",
  ...globSync("docs/**/*.md", {
    ignore: ["docs/archive/**", "docs/share/**", "docs/schema-notes.md"],
  }),
  ...globSync(".agents/skills/*/SKILL.md"),
];
const errors = [];
for (const file of files) {
  const source = readFileSync(file, "utf8");
  for (const match of source.matchAll(/\bnpm run ([a-z][a-z0-9:-]*)/g)) {
    if (!Object.hasOwn(scripts, match[1])) {
      errors.push(`${file}: unknown npm script ${match[1]}`);
    }
  }
  errors.push(...checkLinks(file, read(file), read));
  if (file === "docs/validation.md")
    errors.push(
      ...checkTable(
        source,
        scripts,
        navigationProjects.map((p) => p.name),
      ).map((e) => file + ": " + e),
    );
  if (file.startsWith(".agents/skills/")) {
    const { data } = matter(source);
    if (
      typeof data.name !== "string" ||
      !/^[a-z0-9-]{1,64}$/.test(data.name) ||
      data.name !== path.basename(path.dirname(file)) ||
      typeof data.description !== "string" ||
      !data.description.trim()
    ) {
      errors.push(`${file}: invalid skill name/description metadata`);
    }
  }
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Documentation context checks passed (${files.length} files).`);
}
