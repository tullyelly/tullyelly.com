import type { Browser } from "@playwright/test";
import path from "node:path";

export async function renderFamProfiles(
  browser: Browser,
): Promise<Record<string, string>> {
  const { build } = await import("vite");
  const result = await build({
    configFile: false,
    css: { postcss: { plugins: [] } },
    envDir: false,
    logLevel: "error",
    resolve: {
      alias: [
        {
          find: /^next\/image$/,
          replacement: path.resolve("tests/browser/fixtures/next-image.ts"),
        },
        {
          find: /^(?:server-only|\.\/ClientAppShell|@\/lib\/breadcrumb-disable.server|@\/components\/(?:e2e\/E2EOnlyNav|breadcrumbs\/Breadcrumbs|PersistentBannerHost)|@\/app\/_components\/Footer)$/,
          replacement: path.resolve("tests/browser/fixtures/lost-shell.tsx"),
        },
        {
          find: /^@\/lib\/(?:identity-server|identity-chronicles|collection-relationship-data|volleyball-tournament-db)$/,
          replacement: path.resolve("tests/browser/fixtures/lost-fam-data.ts"),
        },
        { find: "@/lib/cn", replacement: path.resolve("app/lib/cn") },
        { find: "@ui", replacement: path.resolve("components/ui") },
        { find: "@", replacement: process.cwd() },
      ],
    },
    esbuild: { jsx: "automatic" },
    define: {
      "process.env.NODE_ENV": JSON.stringify("production"),
      "process.env": "{}",
    },
    build: {
      write: false,
      lib: {
        entry: path.resolve("tests/browser/fixtures/lost-fam.tsx"),
        formats: ["iife"],
        name: "LostFam",
      },
    },
  });
  const bundle = Array.isArray(result) ? result[0] : result;
  const script =
    "output" in bundle && bundle.output.find((item) => item.type === "chunk");
  if (!script) throw new Error("Missing Fam fixture bundle");
  const renderer = await browser.newPage();
  try {
    await renderer.route("**/*", (route) => route.abort());
    await renderer.addScriptTag({ content: script.code });
    return await renderer.evaluate("LostFam.profiles");
  } finally {
    await renderer.close();
  }
}
