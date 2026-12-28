import assert from "node:assert/strict";
import { test } from "node:test";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  writeFileSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { remoteImages, fetchImage } from "../lib/images/optimus-remote.mjs";
import { naturalImageOrder } from "../lib/images/natural-image-order.ts";
import { checkChroniclePublication } from "../scripts/chronicle-publication-source.ts";
import { checkAdvisory } from "../scripts/check-chronicle-advisory.mjs";
import { verifyCatalog, verifyRemote } from "../scripts/verify-optimus.mjs";
import { validateChangedContent } from "../scripts/release/validate-content.ts";

const bytes = await sharp({
  create: { width: 19, height: 13, channels: 3, background: "blue" },
})
  .webp()
  .toBuffer();
const row = {
  src: "/images/optimus/post/nested/photo 2.webp",
  key: "images/optimus/version/photo 2.webp",
  bytes: bytes.length,
  width: 19,
  height: 13,
  sha256: createHash("sha256").update(bytes).digest("hex"),
};
const ok = async (url, opts) => {
  assert.equal(
    url,
    "https://media.tullyelly.com/images/optimus/version/photo%202.webp",
  );
  assert.equal(opts.redirect, "error");
  return new Response(bytes, { headers: { "content-type": "image/webp" } });
};
test("rejects ambiguous or unsafe mappings", () => {
  for (const key of [
    "https://evil.invalid/x.webp",
    "images/optimus/../photo.webp",
    "images/optimus/%2e%2e/photo.webp",
    "images/other/a.webp",
    "images/optimus/a.webp?x",
    "images/optimus/\\x.webp",
  ]) {
    assert.throws(() => remoteImages([{ ...row, key }]));
    assert.throws(() => remoteImages([{ ...row, src: "/" + key }]));
  }
  assert.throws(() =>
    remoteImages([row, { ...row, key: "images/optimus/a.webp" }]),
  );
  assert.throws(() =>
    remoteImages([row, { ...row, src: "/images/optimus/a.webp" }]),
  );
});
test("fails closed on remote errors and recovers on the next GET", async () => {
  for (const response of [
    new Response(null, { status: 404 }),
    new Response(bytes),
    ...[
      Buffer.alloc(bytes.length),
      bytes.subarray(1),
      Buffer.concat([bytes, bytes]),
    ].map(
      (body) =>
        new Response(body, { headers: { "content-type": "image/webp" } }),
    ),
  ])
    await assert.rejects(fetchImage(row, async () => response));
  await assert.rejects(verifyRemote(remoteImages([{ ...row, width: 20 }]), ok));
  assert.deepEqual(Buffer.from(await fetchImage(row, ok)), bytes);
});
test("offline regeneration, nested mixed slides, advisory and both publication checks", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "optimus-mixed-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (path, body) => {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), body);
  };
  const generate = () =>
    execFileSync(
      process.execPath,
      [resolve("scripts/gen-optimus-images-manifest.mjs")],
      { cwd: root, stdio: "pipe" },
    );
  const manifest = () =>
    readFileSync(join(root, "lib/images/optimus-images-manifest.json"), "utf8");
  const local = "/images/optimus/post/photo 10.webp";
  const text =
    '---\ntitle: Post\nsummary: Post\ndate: "2026-12-27"\ndraft: false\n---\n![Photo](nested/photo%202.webp)\n\n<ChronicleImage src="/images/optimus/post/nested/photo%202.webp" />\n\n<FolderImageCarousel folder="nested" />\n\n<FolderImageCarousel />';
  const path = join(root, "content/chronicles/post.mdx");
  put("content/chronicles/post.mdx", text);
  put("public" + local, bytes);
  put("lib/images/optimus-remote.json", JSON.stringify([row]));
  generate();
  const first = manifest();
  generate();
  assert.equal(first, manifest());
  assert.deepEqual(JSON.parse(first).urls.sort(naturalImageOrder), [
    row.src,
    local,
  ]);
  assert.deepEqual(checkChroniclePublication("post", root).remoteAssets, [
    row.src,
  ]);
  const advisory = await checkAdvisory({ text, path }, undefined, root);
  assert.deepEqual(advisory.brokenImages, []);
  assert.ok(
    advisory.unavailable.some((reason) =>
      reason.includes("remote availability"),
    ),
  );
  const profile = { profile: "content", chronicles: ["post"], assets: [] };
  for (const check of [
    (fetcher) => verifyCatalog(root, fetcher),
    (fetcher) => validateChangedContent(profile, root, fetcher),
  ]) {
    await check(ok);
    await assert.rejects(
      check(async () => new Response(null, { status: 404 })),
      /Remote image/,
    );
  }
  put("public" + row.src, bytes);
  generate();
  assert.equal(first, manifest());
  await verifyCatalog(root, ok);
  await assert.rejects(
    validateChangedContent(
      profile,
      root,
      async () => new Response(null, { status: 404 }),
    ),
    /Remote image/,
  );
  assert.deepEqual(checkChroniclePublication("post", root).remoteAssets, [
    row.src,
  ]);
  put("public" + row.src, Buffer.alloc(bytes.length));
  assert.throws(generate, /bytes differ/);
  assert.equal(first, manifest());
});
