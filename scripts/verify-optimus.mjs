import { readFileSync, readdirSync, realpathSync, existsSync } from "node:fs";
import { resolve, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { fetchImage } from "../lib/images/optimus-remote.mjs";
import {
  checkMirrors,
  dimensions,
  readCatalog,
  catalogPath,
} from "./optimus-catalog.mjs";

// Bound both in-flight bodies and simultaneous animation decoders.
async function each(items, work) {
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(4, items.length) }, async () => {
      while (cursor < items.length) await work(items[cursor++]);
    }),
  );
}

/** @param {ReturnType<typeof readCatalog>} images */
export async function verifyRemote(images, fetcher = fetch) {
  if (!images.size) return;
  const { default: sharp } = await import("sharp");
  const failures = [];
  await each([...images.values()], async (row) => {
    try {
      const bytes = await fetchImage(row, fetcher);
      const image = sharp(bytes, { animated: true, failOn: "warning" });
      const metadata = await image.metadata();
      const { width, height } = dimensions(metadata);
      if (
        metadata.format !== "webp" ||
        row.width !== width ||
        row.height !== height
      )
        throw new Error("Invalid dimensions or image type");
      await image.stats();
    } catch (cause) {
      failures.push(
        new Error("Remote image verification failed: " + row.src, { cause }),
      );
    }
  });
  if (failures.length)
    throw new AggregateError(
      failures,
      failures
        .map((e) => e.message)
        .sort()
        .join("\n"),
    );
}

// Compare the complete logical union before generation can repair stale evidence.
export async function validateCatalog(root = process.cwd()) {
  const safe = (file) => {
    const absolute = resolve(root, file);
    if (realpathSync(absolute) !== absolute)
      throw new Error("Unsafe Optimus path: " + file);
    return absolute;
  };
  safe(catalogPath);
  const catalog = readCatalog(root);
  const remoteOnly = checkMirrors(catalog, root);
  const { urls, images } = JSON.parse(
    readFileSync(safe("lib/images/optimus-images-manifest.json"), "utf8"),
  );
  if (
    !Array.isArray(urls) ||
    !Array.isArray(images) ||
    urls.length !== images.length
  )
    throw new Error("Invalid Optimus manifest");
  const manifest = new Map();
  for (const [i, src] of urls.entries()) {
    const row = images[i];
    if (
      typeof src !== "string" ||
      !src.startsWith("/images/optimus/") ||
      src.includes("\\") ||
      src
        .split("/")
        .slice(1)
        .some((part) => !part || part === "." || part === "..") ||
      row?.src !== src ||
      !Number.isSafeInteger(row.width) ||
      row.width < 1 ||
      !Number.isSafeInteger(row.height) ||
      row.height < 1 ||
      (i && src <= urls[i - 1])
    )
      throw new Error("Invalid Optimus manifest: " + src);
    manifest.set(src, row);
  }
  function compare(src, { width, height }) {
    const image = manifest.get(src);
    if (image?.width !== width || image?.height !== height || !width || !height)
      throw new Error("Stale Optimus manifest: " + src);
  }
  for (const [src, row] of catalog) compare(src, row);
  const base = resolve(root, "public/images/optimus");
  const local = [];
  if (existsSync(base)) {
    safe(base);
    for (const entry of readdirSync(base, {
      recursive: true,
      withFileTypes: true,
    })) {
      const file = resolve(entry.parentPath, entry.name);
      if (entry.isSymbolicLink())
        throw new Error("Unsafe Optimus path: " + file);
      if (entry.isFile() && /\.(webp|png|jpe?g|gif)$/i.test(entry.name))
        local.push(file);
    }
  }
  const { default: sharp } = await import("sharp");
  await each(local, async (file) => {
    const src = "/images/optimus/" + relative(base, file).split(sep).join("/");
    try {
      const image = sharp(file, { animated: true, failOn: "warning" });
      const meta = await image.metadata();
      if (src.toLowerCase().endsWith(".webp") && meta.format !== "webp")
        throw new Error("Invalid WebP");
      compare(src, dimensions(meta));
      if (catalog.has(src)) await image.stats();
    } catch (cause) {
      throw new Error("Invalid local Optimus image or stale manifest: " + src, {
        cause,
      });
    }
  });
  if (local.length + remoteOnly.size !== manifest.size)
    throw new Error("Unexpected Optimus manifest entries");
  return catalog;
}

export async function verifyCatalog(root = process.cwd(), fetcher = fetch) {
  const catalog = await validateCatalog(root);
  await verifyRemote(catalog, fetcher);
  return catalog.size;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  (process.argv.length === 3 && process.argv[2] === "--offline"
    ? validateCatalog().then((catalog) =>
        console.log("Offline Optimus mappings:", catalog.size),
      )
    : verifyCatalog().then((count) =>
        console.log("Verified all public Optimus mappings:", count),
      )
  ).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
