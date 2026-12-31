import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { productionShareUrl } from "@/lib/share/production";
import { oneLiners } from "@/lib/share/oneLiners";

function slugFromUrl(url: string): string {
  const { pathname } = new URL(url);
  return pathname.replace(/^\/+/, "").replace(/\/+$/g, "");
}

function toTitle(slug: string): string {
  if (!slug) {
    return "Home";
  }

  return slug
    .split(/[-/]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function generateShareDocs(): void {
  const outputDir = resolve(process.cwd(), "docs/share");
  mkdirSync(outputDir, { recursive: true });

  const entries = Object.entries(oneLiners).sort(([a], [b]) =>
    a.localeCompare(b),
  );

  entries.forEach(([slug, oneLiner]) => {
    const canonical = productionShareUrl("/" + slug);
    if (!canonical) throw new Error("Invalid share kit path");
    const normalizedSlug = slugFromUrl(canonical);
    const title = toTitle(normalizedSlug.split("/").at(-1) || slug);
    const content = `### ${title}\n\nURL: ${canonical}\nOne-liner: ${oneLiner}\n`;
    const fileName = `${normalizedSlug || "index"}.md`;
    const filePath = join(outputDir, fileName);
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, content, "utf8");
  });

  console.log(
    `Generated ${entries.length} share kit snippet${
      entries.length === 1 ? "" : "s"
    } in ${outputDir}`,
  );
}

generateShareDocs();
