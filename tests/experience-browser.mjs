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
import {ExperienceDirectory} from "./components/experiences/ExperienceDirectory";
import {ExperienceDetail} from "./components/experiences/ExperienceDetail";
const directory="/cardattack/lcs";
const counts={visit:1,action:0,measure:0,review:0,story:1};
const rows=Array.from({length:64},(_,i)=>({id:String(i),name:"Three Stars",location:"Branch "+i,href:directory+"/"+i,counts,latest:"2026-12-29"}));
const story={id:"story",slug:"agents",href:"/shaolin/agents#release-section-2",title:"Agents",ordinal:2,on:"2026-12-30"};
const item={...rows[1],entries:[{title:"After work",id:"one",kind:"visit",on:"2026-12-29",stories:[story]}],reviews:[],historical:[],stories:[story]};
createRoot(document.querySelector("main")).render(location.pathname===directory?
 <ExperienceDirectory rows={rows} directory={directory} label="shops" metric="visit" metricLabel="Visits"/>:
 <ExperienceDetail item={item} directory={directory} backLabel="Back to shops" labels={{visit:"Visits"}}/>);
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
        body: `<!doctype html><html lang="en"><title>Experience proof</title><style>${css}</style><body><main class="p-3"><h1>Card shops</h1></main><script>${bundle.outputFiles[0].text.replaceAll("</script>", "<\\/script>")}</script></body></html>`,
      }),
    );
    await page.goto("https://fixture.invalid/cardattack/lcs?sort=name&page=2");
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
    await page.getByRole("searchbox").waitFor();
    await audit();
    const link = page.getByRole("link").first();
    const href = await link.getAttribute("href");
    assert.ok(href.includes("returnTo="));
    await link.focus();
    await page.keyboard.press("Enter");
    await page.locator("summary").waitFor();
    await page.locator("summary").focus();
    await page.keyboard.press("Space");
    assert.equal(
      await page.locator("details").evaluate((node) => node.open),
      true,
    );
    await audit();
    await page.getByRole("link", { name: "Back to shops" }).click();
    await page.waitForFunction(
      (value) => document.activeElement?.getAttribute("href") === value,
      href,
    );
    await context.close();
    console.log(width, "passed");
  }
} finally {
  await browser.close();
}
