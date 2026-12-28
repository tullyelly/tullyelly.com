import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import { createReadStream } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { parseArgs } from "node:util";
import sharp from "sharp";
import { remoteImages, matchBytes } from "../lib/images/optimus-remote.mjs";
import {
  assertUniqueOutputs,
  collectFiles,
  baseInDir,
} from "./image-optimizer-utils.mjs";
import { catalogPath, checkMirrors, dimensions } from "./optimus-catalog.mjs";
import { verifyRemote } from "./verify-optimus.mjs";
import {
  writeJsonAtomic,
  writeManifest,
} from "./gen-optimus-images-manifest.mjs";

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const order = new Intl.Collator("en", { numeric: true });
const connect = async () => (await import("./optimus-r2.mjs")).openStore();

async function sourceDigest(file) {
  const digest = createHash("sha256");
  for await (const chunk of createReadStream(file)) digest.update(chunk);
  return digest.digest("hex");
}

export async function inspect(row, fetcher) {
  let status;
  try {
    await verifyRemote(new Map([[row.src, row]]), async (url, options) => {
      // Keep a missing-key probe out of the canonical public URL cache.
      const response = await fetcher(url + "?optimus=preview", options);
      status = response.status;
      return response;
    });
    return "identical";
  } catch {
    if (status === 404) return "unverified (404)";
    return status === 200 ? "conflict" : "unverified (unavailable)";
  }
}

export async function save(before, rows, validateMirrors) {
  const lock = catalogPath + ".lock";
  const handle = await fs.open(lock, "wx");
  try {
    if ((await fs.readFile(catalogPath, "utf8")) !== before)
      throw new Error("Catalog changed. Preview again.");
    checkMirrors(remoteImages(rows));
    // Existing mirrors already have manifest entries. Keep that exact manifest.
    if (validateMirrors) {
      await validateMirrors();
      await writeJsonAtomic(catalogPath, rows);
      return;
    }
    await writeJsonAtomic(catalogPath, rows);
    try {
      await writeManifest();
    } catch (error) {
      await writeJsonAtomic(catalogPath, JSON.parse(before));
      throw error;
    }
  } finally {
    await handle.close();
    await fs.unlink(lock);
  }
}

export async function upload(
  args,
  extensions,
  optimize,
  { fetcher = fetch, openStore = connect } = {},
) {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      upload: { type: "boolean" },
      "dry-run": { type: "boolean" },
      approve: { type: "string" },
      replace: { type: "boolean" },
      file: { type: "string", multiple: true },
    },
  });
  const [slug] = positionals;
  const preview = values["dry-run"];
  if (
    !values.upload ||
    positionals.length !== 1 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    (preview
      ? values.approve !== undefined
      : !/^[a-f0-9]{64}$/.test(values.approve ?? ""))
  )
    throw new Error(
      "Use <slug> --upload --dry-run first, then --upload --approve DIGEST only after public approval.",
    );
  const input = path.resolve(baseInDir);
  console.log("Chronicle", slug, "source", input);
  const actual = await fs.realpath(input).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
  if (!actual && preview && !values.file) {
    console.log("0 files, 0 bytes, 0 skips, 0 conflicts");
    return;
  }
  if (actual !== input) throw new Error("Unsafe source folder");
  const { sources, sidecars, nonTarget } = await collectFiles(
    input,
    extensions,
  );
  const relative = (file) => path.relative(input, file);
  const selected = sources
    .filter((file) => !values.file || values.file.includes(relative(file)))
    .sort(order.compare);
  for (const file of [
    ...sidecars,
    ...nonTarget,
    ...sources.filter((file) => !selected.includes(file)),
  ])
    console.log("Excluded", relative(file));
  if (values.file && values.file.length !== selected.length)
    throw new Error("Missing, unsupported or duplicate selection");
  if (!selected.length) {
    if (!preview) throw new Error("Empty upload selection");
    console.log("0 files, 0 bytes, 0 skips, 0 conflicts");
    return;
  }
  assertUniqueOutputs(selected, input, slug);
  const before = await fs.readFile(catalogPath, "utf8");
  const catalog = remoteImages(JSON.parse(before));
  const work = await fs.mkdtemp(path.join(tmpdir(), "optimus-"));
  let retain = false;
  try {
    const plan = [];
    for (const file of selected) {
      if (
        (await fs.realpath(file)) !== file ||
        !(await fs.lstat(file)).isFile()
      )
        throw new Error("Unsafe source: " + relative(file));
      const sourceHash = await sourceDigest(file);
      const name = relative(file);
      const output = name.slice(0, -path.extname(name).length) + ".webp";
      const src = "/images/optimus/" + slug + "/" + output;
      await optimize(file, input, work);
      const body = await fs.readFile(path.join(work, output));
      const sha256 = hash(body);
      const previous = catalog.get(src);
      const changed = previous && previous.sha256 !== sha256;
      const key =
        previous && !changed
          ? previous.key
          : src.slice(1, -5) + "." + sha256 + ".webp";
      const row = {
        src,
        key,
        ...dimensions(await sharp(body).metadata()),
        bytes: body.length,
        sha256,
      };
      remoteImages([row]);
      let state;
      if (changed && !values.replace) state = "conflict (requires --replace)";
      else if (
        await fs.lstat("public" + src).catch((error) => {
          if (error.code !== "ENOENT") throw error;
        })
      )
        state = "conflict (local image)";
      else state = await inspect(row, fetcher);
      console.log(
        name,
        "=>",
        key,
        row.width + "x" + row.height,
        row.bytes,
        "bytes",
        sha256,
        state,
      );
      plan.push({ name, sourceHash, output, row, previous, state });
      catalog.set(src, row);
    }
    const rows = [...catalog.values()].sort((a, b) =>
      a.src < b.src ? -1 : a.src > b.src ? 1 : 0,
    );
    remoteImages(rows);
    const conflicts = plan.filter((p) => p.state.startsWith("conflict")).length;
    console.log(
      plan.length,
      "files,",
      plan.reduce((n, p) => n + p.row.bytes, 0),
      "bytes,",
      plan.filter((p) => p.state === "identical").length,
      "skips,",
      conflicts,
      "conflicts",
    );
    if (conflicts) throw new Error("Resolve conflicts before upload.");
    const digest = reviewDigest(plan);
    if (preview) {
      console.log("Public upload review digest", digest);
      return digest;
    }
    if (values.approve !== digest)
      throw new Error("Selection changed. Preview again.");
    retain = true;
    await publish(plan, (output) => fs.readFile(path.join(work, output)), {
      fetcher,
      openStore,
    });
    await save(before, rows);
    for (const { name, sourceHash } of plan) {
      const file = path.join(input, name);
      if (
        (await fs.realpath(file)) === file &&
        (await sourceDigest(file)) === sourceHash
      )
        await fs.unlink(file);
      else console.log("Changed source retained", name);
    }
    retain = false;
  } finally {
    if (retain) console.error("Recovery derivatives retained in", work);
    else await fs.rm(work, { recursive: true, force: true });
  }
}

export function reviewDigest(plan) {
  return hash(
    JSON.stringify(
      plan.map(({ name, sourceHash, row, previous }) => [
        name,
        sourceHash,
        row,
        previous,
      ]),
    ),
  );
}

export async function publish(
  plan,
  readBody,
  { fetcher = fetch, openStore = connect } = {},
) {
  const unavailable = plan.find((p) => p.state === "unverified (unavailable)");
  if (unavailable) throw new Error("Unable to verify " + unavailable.row.key);
  let put;
  for (const { output, row, state } of plan) {
    if (state === "identical") {
      await verifyRemote(new Map([[row.src, row]]), fetcher);
      continue;
    }
    put ??= await openStore();
    const bytes = await readBody(output);
    matchBytes(row, bytes);
    console.log("Publishing", row.key);
    await put(row.key, bytes);
    await verifyRemote(new Map([[row.src, row]]), fetcher);
    console.log("Verified", row.key);
  }
}
