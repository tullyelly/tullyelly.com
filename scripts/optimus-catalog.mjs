import { existsSync, readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { remoteImages, matchBytes } from "../lib/images/optimus-remote.mjs";

export const catalogPath = "lib/images/optimus-remote.json";
export function readCatalog(root = process.cwd()) {
  const path = resolve(root, catalogPath);
  return remoteImages(
    existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : [],
  );
}

/** @param {ReturnType<typeof readCatalog>} catalog */
export function checkMirrors(catalog, root = process.cwd()) {
  const remoteOnly = new Map(catalog);
  for (const [src, row] of catalog) {
    const file = resolve(root, "public", "." + src);
    if (existsSync(file)) {
      if (realpathSync(file) !== file)
        throw new Error(`Unsafe Optimus mirror: ${src}`);
      matchBytes(row, readFileSync(file));
      remoteOnly.delete(src);
    }
  }
  return remoteOnly;
}

/** @param {import("sharp").Metadata} metadata */
export function dimensions(metadata) {
  const width = metadata.width;
  const height = metadata.pageHeight ?? metadata.height;
  return metadata.orientation &&
    metadata.orientation >= 5 &&
    metadata.orientation <= 8
    ? { width: height, height: width }
    : { width, height };
}
