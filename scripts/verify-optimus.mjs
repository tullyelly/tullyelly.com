import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { fetchImage } from "../lib/images/optimus-remote.mjs";
import { checkMirrors, dimensions, readCatalog } from "./optimus-catalog.mjs";

/** @param {ReturnType<typeof readCatalog>} images */
export async function verifyRemote(images, fetcher = fetch) {
  if (!images.size) return;
  const { default: sharp } = await import("sharp");
  for (const row of images.values()) {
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
      throw new Error(`Remote image verification failed: ${row.src}`, {
        cause,
      });
    }
  }
}

export async function verifyCatalog(root = process.cwd(), fetcher = fetch) {
  const catalog = readCatalog(root);
  if (!catalog.size) return;
  const manifest = JSON.parse(
    readFileSync(
      resolve(root, "lib/images/optimus-images-manifest.json"),
      "utf8",
    ),
  );
  const { default: sharp } = await import("sharp");
  const remoteOnly = checkMirrors(catalog, root);
  for (const row of catalog.values()) {
    if (!remoteOnly.has(row.src))
      await sharp(resolve(root, "public", "." + row.src), {
        animated: true,
        failOn: "warning",
      }).stats();
    const index = manifest.urls.indexOf(row.src);
    const image = manifest.images[index];
    if (
      image?.src !== row.src ||
      image.width !== row.width ||
      image.height !== row.height
    )
      throw new Error(`Stale Optimus manifest: ${row.src}`);
  }
  await verifyRemote(remoteOnly, fetcher);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  verifyCatalog().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
