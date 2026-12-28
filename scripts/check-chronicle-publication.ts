import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import matter from "gray-matter";
import { createHash } from "node:crypto";
import releaseProbe from "./release/publication-probe.json";
import { readCatalog } from "./optimus-catalog.mjs";
import { verifyRemote } from "./verify-optimus.mjs";
import { checkChroniclePublication } from "./chronicle-publication-source";
export { checkChroniclePublication };

async function main() {
  try {
    const slug = process.argv[2];
    const release = process.argv[3] === "--release";
    if (!slug || process.argv.length !== (release ? 4 : 3))
      throw new Error("Usage: npm run chronicle:ready -- <slug> [--release]");
    const report = checkChroniclePublication(slug);
    const catalog = readCatalog();
    await verifyRemote(
      new Map(report.remoteAssets.map((src) => [src, catalog.get(src)!])),
    );
    if (release) {
      const source = matter(
        readFileSync(resolve("content/chronicles", `${slug}.mdx`), "utf8"),
      );
      if (
        slug !== releaseProbe.slug ||
        report.date !== releaseProbe.date ||
        source.data.title !== releaseProbe.title ||
        JSON.stringify(report.assets) !== JSON.stringify(releaseProbe.assets) ||
        JSON.stringify(report.folders) !==
          JSON.stringify(releaseProbe.folders) ||
        releaseProbe.text.some((text) => !source.content.includes(text))
      )
        throw new Error(
          "Released Chronicle no longer matches acceptance probe",
        );
      for (const [asset, hash] of Object.entries(releaseProbe.assetSha256))
        if (
          (catalog.get(asset)?.sha256 ??
            createHash("sha256")
              .update(readFileSync(resolve("public", `.${asset}`)))
              .digest("hex")) !== hash
        )
          throw new Error("Released Chronicle image changed");
    }
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    const reason =
      error instanceof Error && !("code" in error)
        ? error.message
        : "unable to validate source, assets or manifest";
    console.error(`${process.argv[2] ?? "Chronicle"}: ${reason}`);
    process.exitCode = 1;
  }
}

if (/check-chronicle-publication\.(?:ts|cjs)$/.test(process.argv[1] ?? ""))
  main();
