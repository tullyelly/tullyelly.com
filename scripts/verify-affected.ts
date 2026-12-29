import { pathToFileURL } from "node:url";
import { checkChroniclePublication } from "./chronicle-publication-source";
import { validateCatalog, verifyRemote } from "./verify-optimus.mjs";
import {
  assertBaseline,
  productionBaseline,
  publicationGit,
  publicationImpact,
} from "./release/publication-impact";

function selection(baseline: string) {
  const target = publicationGit("rev-parse", "HEAD").trim();
  assertBaseline(baseline, target);
  if (publicationGit("status", "--porcelain", "--untracked-files=normal"))
    throw new Error("Uncommitted inputs");
  const { paths, affected, changed } = publicationImpact(baseline, target);
  for (const path of paths) {
    if (
      !/^(?:content\/chronicles\/[a-z0-9-]+\.mdx|lib\/images\/optimus-(?:remote|images-manifest)\.json|public\/images\/optimus\/.+\.(?:webp|png|jpe?g|gif)|\.jira\/active-epic\.json)$/.test(
        path,
      )
    )
      throw new Error("Unclassified application change");
  }
  const selected = new Set(affected);
  for (const path of changed) {
    const slug = path.match(/^content\/chronicles\/([a-z0-9-]+)\.mdx$/)?.[1];
    if (slug)
      for (const src of checkChroniclePublication(slug).remoteAssets)
        selected.add(src);
  }
  return selected;
}

export async function verifyAffected(fetcher = fetch) {
  const catalog = await validateCatalog();
  let selected: Set<string> | undefined;
  let baseline: string | undefined;
  try {
    baseline = await productionBaseline(fetcher);
    selected = selection(baseline);
  } catch {
    console.warn(
      "Uncertain Optimus scope. Verifying the entire public catalog.",
    );
  }
  // Never turn a failed required GET into a successful fallback.
  const images = selected
    ? new Map([...catalog].filter(([src]) => selected.has(src)))
    : catalog;
  await verifyRemote(images, fetcher);
  return {
    baseline,
    scope: selected ? "affected" : "full",
    catalog: catalog.size,
    verified: images.size,
    bytes: [...images.values()].reduce((sum, row) => sum + row.bytes, 0),
  };
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  verifyAffected()
    .then((result) => console.log(JSON.stringify(result)))
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
