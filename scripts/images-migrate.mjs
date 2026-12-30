import { verifyRemote } from "./verify-optimus.mjs";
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
      batch: { type: "string" },
      approve: { type: "string" },
      file: { type: "string", multiple: true },
    },
  });
  const [slug] = positionals;
  const files = values.file;
  if (
    tokens.filter(
      (t) => t.kind === "option" && ["dry-run", "approve"].includes(t.name),
    ).length !== 1 ||
    (!values["dry-run"] && !/^[a-f0-9]{64}$/.test(values.approve ?? "")) ||
    (values.batch !== undefined
      ? !values.batch || positionals.length || files
      : positionals.length !== 1 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) ||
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
      "Use (<slug> [--file relative.webp] | --batch selection.json) (--dry-run | --approve DIGEST)",
    );
  return {
    batch: values.batch,
    slug,
    files: files?.sort(),
    approve: values.approve,
  };
}

const ledger = "docs/evidence/wu-1534-exceptions.csv";

function readBatch(file) {
  const { story, batch, objects } = JSON.parse(safeRead(file));
  if (
    !/^WU-[1-9]\d*$/.test(story) ||
    typeof story !== "string" ||
    !Number.isSafeInteger(batch) ||
    batch < 1 ||
    !Array.isArray(objects) ||
    !objects.length ||
    objects.length > 500
  )
    throw new Error("Expected story, batch number and 1 to 500 objects");
  const actions = new Map();
  for (const { src, action } of objects) {
    if (
      typeof src !== "string" ||
      !/^\/images\/optimus\/[a-z0-9-]+\/.+\.webp$/.test(src) ||
      /[\\*?\[\]{}]/.test(src) ||
      src
        .slice(1)
        .split("/")
        .some((part) => !part || part === "." || part === "..") ||
      actions.has(src) ||
      !["upload", "verify-only"].includes(action)
    )
      throw new Error("Unsafe, duplicate or invalid selection: " + src);
    actions.set(src, action);
  }
  return { story, batch, actions };
}

async function prepare({ slug, files, batch }) {
  const selection = batch && readBatch(batch);
  const { head, before, manifestHash, drift, entries, ledgerDirty } =
    await inventory(slug, ledger);
  if (drift || (selection && ledgerDirty))
    throw new Error(
      "Catalog, manifest or ledger drift. Review a clean mapping first.",
    );
  const prefix = "/images/optimus/" + slug + "/";
  const selected = entries.filter((e) =>
    selection
      ? selection.actions.has(e.src)
      : !files || files.includes(e.src.slice(prefix.length)),
  );
  const expected = selection
    ? [...selection.actions.keys()]
    : files?.map((file) => prefix + file);
  if (!selected.length || (expected && selected.length !== expected.length))
    throw new Error(
      "Empty or missing selection " +
        JSON.stringify(
          expected?.filter((src) => !selected.some((e) => e.src === src)),
        ),
    );
  const holds = new Set();
  if (selection) {
    const lines = safeRead(ledger).toString().trim().split(/\r?\n/);
    if (!lines.shift()?.startsWith("relative_path,"))
      throw new Error("Invalid hold ledger");
    for (const line of lines) {
      const path = line.split(",")[0];
      if (!path || path.startsWith('"')) throw new Error("Invalid hold path");
      holds.add("/images/optimus/" + path);
    }
  }
  const catalog = remoteImages(JSON.parse(before));
  const plan = [];
  const blocked = [];
  for (const { src, row, reason, users } of selected) {
    const previous = catalog.get(src);
    const action = previous ? "verify-only" : "upload";
    if (holds.has(src)) blocked.push([src, "WU-1534 hold"]);
    else if (!row) blocked.push([src, reason ?? "remote-only"]);
    else if (selection && selection.actions.get(src) !== action)
      blocked.push([src, "role mismatch"]);
    else {
      plan.push({
        action,
        name: src,
        output: "public" + src,
        sourceHash: row.sha256,
        row,
        previous,
        users: users.sort(),
      });
      catalog.set(src, row);
    }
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
      selection ? [selection.story, selection.batch] : slug,
      files,
      hash(before),
      manifestHash,
      reviewDigest(plan),
      plan.map((p) => [p.action, p.users]),
    ]),
  );
  return {
    identity: selection && [selection.story, selection.batch],
    plan,
    digest,
    head,
    before,
    rows,
  };
}

export async function migrate(args, dependencies = {}) {
  const scope = selection(args);
  const { identity, plan, digest, head, before, rows } = await prepare(scope);
  if (scope.approve && scope.approve !== digest)
    throw new Error("Selection changed. Preview again.");
  console.log(
    "Source and recovery commit",
    head,
    "(git show COMMIT:public/...)",
  );
  if (identity) console.log("Story and batch", ...identity);
  const pending = plan.values();
  async function probe() {
    for (const p of pending)
      p.state = await inspect(p.row, dependencies.fetcher ?? fetch);
  }
  await Promise.all(Array.from({ length: scope.batch ? 4 : 1 }, probe));
  for (const { row, users, state, action, previous } of plan)
    console.log(
      JSON.stringify({
        ...row,
        users,
        state,
        action,
        previous: previous ?? null,
      }),
    );
  const mirrors = plan.filter((p) => p.action === "verify-only");
  const uploads = plan.filter((p) => p.action === "upload");
  for (const group of [uploads, mirrors]) {
    if (group.length)
      console.log(
        group[0].action,
        group.length,
        "paths in",
        new Set(group.map((p) => p.name.split("/")[3])).size,
        "folders,",
        group.reduce((n, p) => n + p.row.bytes, 0),
        "bytes",
      );
  }
  console.log(
    uploads.filter((p) => p.state === "unverified (404)").length,
    "new uploads, 0 selected exclusions",
  );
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
  if (plan.some((p) => p.state === "unverified (unavailable)"))
    throw new Error("Unavailable public probes. Preview again.");
  if (mirrors.some((p) => p.state !== "identical"))
    throw new Error("Missing verify-only mirror. Publication blocked.");
  if (!scope.approve) {
    console.log("Immediately public on approval. Review digest", digest);
    return digest;
  }
  const unchanged = async () => {
    if ((await prepare(scope)).digest !== digest)
      throw new Error("Migration changed during publication. Preview again.");
  };
  // Never hand mirrors to the writer.
  for (const { row } of mirrors) {
    await verifyRemote(
      new Map([[row.src, row]]),
      dependencies.fetcher ?? fetch,
    );
    console.log("Verified mirror", row.key);
  }
  await unchanged();
  await publish(uploads, safeRead, dependencies);
  await save(before, rows, unchanged);
  console.log("Verified mirrors saved. Local files retained.");
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  migrate(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
