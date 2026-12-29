import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
  unlinkSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import sharp from "sharp";
import { verifyAffected } from "../scripts/verify-affected.ts";
import { planPublicationChecks } from "../scripts/release/code-publication-plan.ts";
import {
  validateCatalog,
  verifyCatalog,
  verifyRemote,
} from "../scripts/verify-optimus.mjs";
import { catalogPath } from "../scripts/optimus-catalog.mjs";

const bytes = await sharp({
  create: { width: 16, height: 12, channels: 3, background: "green" },
})
  .webp()
  .toBuffer();
const digest = (body) => createHash("sha256").update(body).digest("hex");
function row(path) {
  const key = "images/optimus/" + path + ".webp";
  return {
    src: "/" + key,
    key,
    bytes: bytes.length,
    width: 16,
    height: 12,
    sha256: digest(bytes),
  };
}
const manifestPath = "lib/images/optimus-images-manifest.json";
function put(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}
function save(rows) {
  const images = rows
    .map(({ src, width, height }) => ({ src, width, height }))
    .sort((a, b) => (a.src < b.src ? -1 : 1));
  put(catalogPath, JSON.stringify(rows));
  put(
    manifestPath,
    JSON.stringify({ images, urls: images.map((image) => image.src) }),
  );
}
function post(slug, body) {
  put(
    "content/chronicles/" + slug + ".mdx",
    '---\ntitle: Post\nsummary: Fixture\ndate: "2026-01-02"\ndraft: false\n---\n' +
      body +
      "\n",
  );
}
function fixture(t) {
  const cwd = process.cwd();
  const root = mkdtempSync(join(tmpdir(), "verification-"));
  process.chdir(root);
  t.after(() => {
    process.chdir(cwd);
    rmSync(root, { recursive: true, force: true });
  });
  const git = (...args) =>
    execFileSync("git", args, { encoding: "utf8" }).trim();
  git("init", "-q");
  put("public/.keep", "");
  return () => {
    git("add", ".");
    git(
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=test@example.org",
      "commit",
      "-qm",
      "fixture",
    );
    return git("rev-parse", "HEAD");
  };
}
function storage(baseline, broken = []) {
  const requests = [];
  let active = 0,
    peak = 0;
  const fetcher = async (url, options) => {
    if (url.endsWith("/api/__version"))
      return Response.json({ commitSha: baseline });
    assert.ok(options.signal instanceof AbortSignal);
    const key = new URL(url).pathname.slice(1);
    requests.push(key);
    peak = Math.max(peak, ++active);
    await new Promise((resolve) => setImmediate(resolve));
    active--;
    if (broken.includes(key)) return new Response(null, { status: 404 });
    return new Response(bytes, { headers: { "content-type": "image/webp" } });
  };
  return { fetcher, requests, peak: () => peak };
}

test("replacement, new mapping, shared post, nested slides, mirror removal and unrelated release work", async (t) => {
  const commit = fixture(t);
  const shared = row("one/gallery/deep/shared"),
    slide = row("one/gallery/2"),
    other = row("two/photo"),
    unrelated = row("other/unchanged");
  const rows = [shared, slide, other, unrelated];
  save(rows);
  put("public" + shared.src, bytes);
  post("one", '<FolderImageCarousel folder="gallery" />');
  post("two", "![Shared](" + shared.src + ")\n\n![Other](photo.webp)");
  const base = commit();
  const untouched = storage(base);
  assert.equal((await verifyAffected(untouched.fetcher)).verified, 0);
  shared.key = "images/optimus/versions/replaced.webp";
  const added = row("new/asset");
  rows.push(added);
  save(rows);
  const replaced = commit();
  const check = storage(base);
  assert.equal((await verifyAffected(check.fetcher)).scope, "affected");
  assert.deepEqual(
    check.requests.sort(),
    [shared.key, slide.key, other.key, added.key].sort(),
  );
  await assert.rejects(
    verifyAffected(storage(base, [shared.key]).fetcher),
    /shared.webp/,
  );
  unlinkSync("public" + shared.src);
  commit();
  const removal = storage(replaced);
  await verifyAffected(removal.fetcher);
  assert.deepEqual(
    removal.requests.sort(),
    [shared.key, slide.key, other.key].sort(),
  );
  post("extra", "![Unrelated](" + unrelated.src + ")");
  const target = commit();
  const plan = planPublicationChecks(base, target);
  assert.deepEqual(plan.chronicles.map((p) => p.path).sort(), [
    "/shaolin/extra",
    "/shaolin/one",
    "/shaolin/two",
  ]);
  assert.deepEqual(
    plan.assets.map((a) => a.path).sort(),
    rows.map((r) => r.src).sort(),
  );
  for (const invalid of ["unknown", "e".repeat(40)]) {
    const fallback = storage(invalid, [unrelated.key, shared.key]);
    await assert.rejects(
      verifyAffected(fallback.fetcher),
      (error) =>
        error.message.includes(unrelated.src) &&
        error.message.includes(shared.src),
    );
    assert.equal(fallback.requests.length, rows.length);
  }
});

test("offline union rejects stale dimensions, duplicates, missing paths and corrupt mirrors before GET", async (t) => {
  fixture(t);
  const image = row("post/one");
  save([image]);
  const local = "public" + image.src;
  put(local, bytes);
  await validateCatalog();
  put(local, Buffer.alloc(bytes.length));
  await assert.rejects(validateCatalog(), /bytes differ/);
  put(local, bytes);
  save([{ ...image, width: 17 }]);
  await assert.rejects(validateCatalog(), /stale manifest/);
  save([image]);
  for (const urls of [
    [],
    [image.src, image.src],
    ["/images/optimus/../bad.webp"],
  ]) {
    put(
      manifestPath,
      JSON.stringify({
        urls,
        images: urls.map((src) => ({ src, width: 16, height: 12 })),
      }),
    );
    await assert.rejects(
      verifyCatalog(process.cwd(), () => assert.fail("Unexpected GET")),
      /manifest/,
    );
  }
  const invalid = Buffer.from("no WebP");
  const bad = { ...image, bytes: invalid.length, sha256: digest(invalid) };
  await assert.rejects(
    verifyRemote(
      new Map([[bad.src, bad]]),
      async () =>
        new Response(invalid, { headers: { "content-type": "image/webp" } }),
    ),
    /one.webp/,
  );
});

test("production-to-target caps include every intermediate commit", (t) => {
  const commit = fixture(t);
  save([]);
  post("base", "Base");
  const base = commit();
  const rows = Array.from({ length: 550 }, (_, i) => row("group/gallery/" + i));
  save(rows);
  post("group", '<FolderImageCarousel folder="gallery" />');
  commit();
  for (let i = 0; i < 99; i++) post("post-" + i, "Additional release changes");
  const limit = commit();
  const plan = planPublicationChecks(base, limit);
  assert.equal(plan.chronicles.length, 100);
  assert.equal(plan.assets.length, 550);
  post("overflow", "Extra Chronicle");
  assert.throws(
    () => planPublicationChecks(base, commit()),
    /code.publication-plan/,
  );
  unlinkSync("content/chronicles/overflow.mdx");
  save([...rows, row("group/gallery/extra")]);
  const over = commit();
  assert.throws(
    () => planPublicationChecks(base, over),
    /code.publication-plan/,
  );
});

test("small release versus a 2,484-object mock archive", async (t) => {
  const commit = fixture(t);
  const rows = Array.from({ length: 2484 }, (_, i) => row("archive/" + i));
  save(rows);
  const baseline = commit();
  rows[0].key = "images/optimus/version/0.webp";
  save(rows);
  commit();
  async function measure(name, run, count) {
    const mock = storage(baseline);
    const start = performance.now();
    await run(mock.fetcher);
    const elapsed = Math.round(performance.now() - start);
    assert.equal(mock.requests.length, count);
    assert.ok(mock.peak() <= 4);
    t.diagnostic(
      JSON.stringify({
        name,
        requests: count,
        bytes: count * bytes.length,
        ms: elapsed,
        peak: mock.peak(),
      }),
    );
  }
  await measure(
    "serial",
    async (fetcher) => {
      for (const item of rows)
        await verifyRemote(new Map([[item.src, item]]), fetcher);
    },
    rows.length,
  );
  await measure("affected", verifyAffected, 1);
  await measure(
    "full",
    (fetcher) => verifyCatalog(process.cwd(), fetcher),
    rows.length,
  );
  const broken = storage(baseline, [rows.at(-1).key]);
  await assert.rejects(
    verifyCatalog(process.cwd(), broken.fetcher),
    /2483.webp/,
  );
  assert.equal(broken.requests.length, rows.length);
});
