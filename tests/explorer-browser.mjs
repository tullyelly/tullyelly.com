/** Offline component proof. Intercept all navigation, never start the app or access a database. */
import { build } from "esbuild";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import assert from "node:assert/strict";
const css = (
  await postcss([tailwind()]).process(
    await readFile("app/globals.css", "utf8"),
    { from: "app/globals.css" },
  )
).css;
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: "tsx",
    contents: `
import {createRoot} from "react-dom/client";
import {Explorer} from "./components/experiences/Explorer";
Explorer({params:Object.fromEntries(new URLSearchParams(location.search))}).then(element=>createRoot(document.querySelector("main")).render(element));
`,
  },
  write: false,
  bundle: true,
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [
    {
      name: "anchor",
      setup(builder) {
        builder.onResolve(
          {
            filter:
              /^@\/(lib\/search\/site-search|components\/layout\/(FullBleedPage|PageIntro))$/,
          },
          (args) => ({ path: args.path, namespace: "fixture" }),
        );
        builder.onLoad({ filter: /.*/, namespace: "fixture" }, (args) => ({
          resolveDir: process.cwd(),
          loader: "tsx",
          contents: args.path.endsWith("site-search")
            ? `
import {directories} from "./lib/experiences/explore";
export async function experienceCatalog(){
 const records=Array.from({length:1320},(_,i)=>({category:Object.keys(directories)[i%9],title:"Album "+i,href:"/item/"+i,keywords:[],description:"Madison"}));
 return {visible:new Set(Object.values(directories)),records,links:new Map(),partial:false};
}`
            : "export default function Layout({children,title}){return children??<h1>{title}</h1>}",
        }));
        builder.onResolve({ filter: /^next\/link$/ }, () => ({
          path: "anchor",
          namespace: "mock",
        }));
        builder.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
          resolveDir: process.cwd(),
          contents:
            "export default function Link(props){return <a {...props}/>}",
          loader: "jsx",
        }));
      },
    },
  ],
});
const browser = await chromium.launch({
  executablePath: process.env.EXPERIENCE_CHROMIUM || undefined,
});
try {
  for (const width of [320, 390, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    await page.route("**/*", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><html lang="en"><title>Experience proof</title><style>${css}</style><body><main class="p-3"></main><script>${bundle.outputFiles[0].text.replaceAll("</script>", "<\\/script>")}</script></body></html>`,
      }),
    );
    await page.goto("https://fixture.invalid/search?view=experiences");
    const audit = async () => {
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        violations.map((x) => [x.id, x.nodes[0].target]),
        [],
      );
    };
    await page.getByText("1320 matches").waitFor();
    await audit();
    const picker = page.getByLabel("Subject type");
    for (const category of await picker.locator("option").allTextContents()) {
      if (category === "All") continue;
      await picker.selectOption({ label: category });
      await page.getByRole("button", { name: "Apply filters" }).focus();
      await page.keyboard.press("Enter");
      await page.waitForURL(
        (url) => url.searchParams.get("category") === category,
      );
      await page.getByText(/^14[67] matches$/).waitFor();
      assert.equal(await picker.inputValue(), category);
    }
    await page.reload();
    await page.getByText(/^14[67] matches$/).waitFor();
    await audit();
    console.log(
      "Fixture load ms",
      await page.evaluate(
        () => performance.getEntriesByType("navigation")[0].duration,
      ),
    );
    await context.close();
    console.log(width, "passed");
  }
} finally {
  await browser.close();
}
