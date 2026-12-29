import { execFileSync } from "node:child_process";
import { extname } from "node:path";
import { z } from "zod";
import { remoteImages } from "../lib/images/optimus-remote.mjs";
import { catalogPath } from "./optimus-catalog.mjs";
import { baseInDir, optimusOutDir } from "./image-optimizer-utils.mjs";

const exceptionsPath = "lib/images/optimus-local-exceptions.json";
const exceptionsSchema = z.array(
  z
    .object({
      path: z.string().min(1),
      blob: z.string().regex(/^[a-f0-9]{40}$/),
      reason: z.string().trim().min(1),
    })
    .strict(),
);
const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });

function snapshotJson(ref, file) {
  const present = ref
    ? git("ls-tree", ref, "--", file)
    : git("ls-files", "--cached", "--", file);
  return present ? JSON.parse(git("show", ref + ":" + file)) : [];
}

// Use only the index and base tree, including for approvals and catalog edits.
export function checkAssetDiff(base, sourceExtensions) {
  if (base !== "HEAD" && !/^[a-f0-9]{40}$/.test(base))
    throw new Error("Expected a full base commit SHA.");
  const changes = git(
    "diff",
    "--cached",
    "--no-renames",
    "--diff-filter=AMT",
    "--name-only",
    "-z",
    base,
    "--",
    baseInDir,
    optimusOutDir,
  )
    .split("\0")
    .filter(Boolean);
  const exceptions = exceptionsSchema.parse(snapshotJson("", exceptionsPath));
  const before = remoteImages(snapshotJson(base, catalogPath));
  const after = remoteImages(snapshotJson("", catalogPath));
  const failures = [];
  for (const file of changes) {
    const src = file.slice("public".length);
    const intake =
      file.startsWith(baseInDir + "/") ||
      sourceExtensions.has(extname(file).toLowerCase());
    const migrated = before.has(src) || after.has(src);
    if (!intake && !migrated) continue;
    const blob = git("rev-parse", ":" + file).trim();
    const approved = exceptions.find(
      (row) => row.path === file && row.blob === blob,
    );
    if (approved) {
      console.log("Local exception:", JSON.stringify(file), approved.reason);
      continue;
    }
    failures.push(
      `${JSON.stringify(file)} (${blob}): ${migrated ? "remote Optimus path, keep the catalog and generated metadata only" : "raw intake, preview with npm run images:optimus -- SLUG --upload --dry-run"}`,
    );
  }
  if (failures.length)
    throw new Error(
      failures.join("\n") +
        "\nUnstage with git restore --staged -- PATH. For an approved local exception see docs/images.md.",
    );
  console.log("Staged asset check passed.");
}
