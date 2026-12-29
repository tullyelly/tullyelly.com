import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { remoteImages } from "../lib/images/optimus-remote.mjs";
import { hash, inventory, safeRead } from "./optimus-inventory.mjs";
import { inspect, publish, reviewDigest, save } from "./optimus-upload.mjs";

function selection(args) {
  const { positionals, values, tokens } = parseArgs({
    args,
    tokens: true,
    allowPositionals: true,
    options: {
      "dry-run": { type: "boolean" },
      approve: { type: "string" },
      file: { type: "string", multiple: true },
    },
  });
  const [slug] = positionals;
  const files = values.file;
  if (
    positionals.length !== 1 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    tokens.filter((t) => t.kind === "option" && t.name !== "file").length !==
      1 ||
    (!values["dry-run"] && !/^[a-f0-9]{64}$/.test(values.approve ?? "")) ||
    (files &&
      (new Set(files).size !== files.length ||
        files.some(
          (file) =>
            !file.endsWith(".webp") ||
            file
              .split("/")
              .some(
                (part) =>
                  !part || part === "." || part === ".." || part.includes("\\"),
              ),
        )))
  )
    throw new Error(
      "Use <slug> [--file relative.webp] --dry-run or --approve DIGEST",
    );
  return { slug, files: files?.sort(), approve: values.approve };
}

async function prepare({ slug, files }) {
  const { head, before, manifestHash, drift, entries } = await inventory(slug);
  if (drift)
    throw new Error("Catalog or manifest drift. Review a clean mapping first.");
  const prefix = "/images/optimus/" + slug + "/";
  const selected = entries.filter(
    (e) => !files || files.includes(e.src.slice(prefix.length)),
  );
  if (!selected.length || (files && selected.length !== files.length))
    throw new Error("Empty or missing selection");
  const catalog = remoteImages(JSON.parse(before));
  const plan = [];
  const blocked = [];
  for (const { src, row, reason, users } of selected) {
    if (!row) {
      blocked.push([src, reason ?? "remote-only"]);
      continue;
    }
    const previous = catalog.get(src);
    plan.push({
      name: src,
      output: "public" + src,
      sourceHash: row.sha256,
      row,
      previous,
      users,
    });
    catalog.set(src, row);
  }
  if (blocked.length)
    throw new Error("Held selection " + JSON.stringify(blocked));
  const rows = [...catalog.values()].sort((a, b) =>
    a.src < b.src ? -1 : a.src > b.src ? 1 : 0,
  );
  remoteImages(rows);
  const digest = hash(
    JSON.stringify([
      head,
      slug,
      files,
      hash(before),
      manifestHash,
      reviewDigest(plan),
      plan.map((p) => p.users),
    ]),
  );
  return { plan, digest, head, before, rows };
}

export async function migrate(args, dependencies = {}) {
  const scope = selection(args);
  const { plan, digest, head, before, rows } = await prepare(scope);
  if (scope.approve && scope.approve !== digest)
    throw new Error("Selection changed. Preview again.");
  console.log(
    "Source and recovery commit",
    head,
    "(git show COMMIT:public/...)",
  );
  for (const p of plan) {
    p.state = await inspect(p.row, dependencies.fetcher ?? fetch);
    console.log(JSON.stringify({ ...p.row, users: p.users, state: p.state }));
  }
  const conflicts = plan.filter((p) => p.state === "conflict").length;
  console.log(
    plan.length,
    "files,",
    plan.reduce((n, p) => n + p.row.bytes, 0),
    "bytes after separate removal,",
    plan.filter((p) => p.state === "identical").length,
    "skips,",
    conflicts,
    "conflicts",
  );
  if (conflicts) throw new Error("Resolve conflicts before upload.");
  if (!scope.approve) {
    console.log("Immediately public on approval. Review digest", digest);
    return digest;
  }
  const unchanged = async () => {
    if ((await prepare(scope)).digest !== digest)
      throw new Error("Migration changed during publication. Preview again.");
  };
  await unchanged();
  await publish(plan, safeRead, dependencies);
  await save(before, rows, unchanged);
  console.log("Verified mirrors saved. Local files retained.");
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  migrate(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
