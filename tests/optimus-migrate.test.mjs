import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import sharp from "sharp";
import { migrate } from "../scripts/images-migrate.mjs";
import { catalogPath } from "../scripts/optimus-catalog.mjs";
import { hash, inventory } from "../scripts/optimus-inventory.mjs";

test("archive scope is explicit and cannot replace or traverse", async () => {
  for (const args of [
    [],
    ["post"],
    ["../post", "--dry-run"],
    ["post", "--dry-run", "--replace"],
    ["post", "--dry-run", "--file", "../x.webp"],
    ["post", "--dry-run", "--approve", "0".repeat(64)],
    ["post", "--dry-run", "--file", "x.webp", "--file", "x.webp"],
  ])
    await assert.rejects(migrate(args));
});

test("tracked originals survive interrupted publication, retry, mirroring and a clean export", async (t) => {
  const cwd = process.cwd();
  const root = fs.mkdtempSync(join(tmpdir(), "archive-"));
  process.chdir(root);
  t.after(() => {
    process.chdir(cwd);
    fs.rmSync(root, { recursive: true, force: true });
  });
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
  git("init", "-q");
  fs.writeFileSync(".gitignore", ".cache/\n");
  const commit = () => {
    git("add", ".");
    git(
      "-c",
      "user.name=fixture",
      "-c",
      "user.email=test@example.org",
      "commit",
      "-qm",
      "fixture",
    );
  };
  for (const dir of [
    "lib/images",
    "content/chronicles",
    "public/images/optimus/post/slides/nested",
  ])
    fs.mkdirSync(dir, { recursive: true });
  const post = "content/chronicles/post.mdx";
  const source =
    '---\ndraft: false\ndate: "2020-01-02"\n---\n![hero](same.webp)\n\n<FolderImageCarousel folder="slides" />\n';
  fs.writeFileSync(post, source);
  const a = "public/images/optimus/post/same.webp",
    b = "public/images/optimus/post/slides/nested/2.webp";
  const still = await sharp({
    create: { width: 4, height: 5, channels: 3, background: "red" },
  })
    .webp()
    .toBuffer();
  const animated = await sharp(
    Buffer.concat([Buffer.alloc(300, 8), Buffer.alloc(300, 190)]),
    { raw: { width: 10, height: 20, channels: 3, pageHeight: 10 } },
  )
    .webp({ delay: [100, 200], loop: 0 })
    .toBuffer();
  fs.writeFileSync(a, still);
  fs.writeFileSync(b, animated);
  const other = {
    src: "/images/optimus/other/same.webp",
    key: "images/optimus/other/same.webp",
    width: 4,
    height: 5,
    bytes: still.length,
    sha256: hash(still),
  };
  const original = JSON.stringify([other]);
  fs.writeFileSync(catalogPath, original);
  const writeManifest = () =>
    execFileSync(process.execPath, [
      join(cwd, "scripts/gen-optimus-images-manifest.mjs"),
    ]);
  await writeManifest();
  const manifest = "lib/images/optimus-images-manifest.json";
  const initial = fs.readFileSync(manifest);
  commit();
  const objects = new Map();
  let attempts = 0,
    fail = true,
    corrupt = false;
  const deps = {
    fetcher: async (url) => {
      const key = new URL(url).pathname.slice(1);
      if (!objects.has(key)) return new Response(null, { status: 404 });
      return new Response(objects.get(key), {
        headers: { "content-type": corrupt ? "image/jpeg" : "image/webp" },
      });
    },
    openStore: async () => async (key, bytes) => {
      attempts++;
      assert.ok(!objects.has(key));
      if (fail && objects.size) throw new Error("interrupt");
      objects.set(key, bytes);
    },
  };
  const preview = () => migrate(["post", "--dry-run"], deps);
  const apply = (digest) => migrate(["post", "--approve", digest], deps);
  for (const flag of [
    "private: true",
    "published: false",
    "visibility: private",
    "draft: true",
  ]) {
    fs.writeFileSync(
      post,
      source.replace(
        "draft: false",
        flag.startsWith("draft") ? flag : "draft: false\n" + flag,
      ),
    );
    commit();
    await assert.rejects(preview(), /no clean published Chronicle/);
  }
  fs.writeFileSync(
    post,
    source.replace(
      "![hero](same.webp)",
      '<FruityLoops loop="post/same.webp" />',
    ),
  );
  commit();
  const loop = (await inventory()).entries.find((e) => e.src === a.slice(6));
  assert.deepEqual(loop.users, [post]);
  assert.equal(loop.reason, "outside publication parser");
  fs.writeFileSync(post, source);
  fs.writeFileSync(
    "metadata.ts",
    'import cover from "./public/images/optimus/post/same.webp";',
  );
  commit();
  await assert.rejects(preview(), /code reference/);
  fs.unlinkSync("metadata.ts");
  commit();
  const digest = await preview();
  assert.equal(attempts, 0);
  await assert.rejects(
    migrate(["post", "--file", "same.webp", "--approve", digest], deps),
    /changed/,
  );
  fs.writeFileSync(a, animated);
  await assert.rejects(apply(digest), /dirty/);
  fs.unlinkSync(a);
  fs.symlinkSync("slides/nested/2.webp", a);
  await assert.rejects(preview(), /unsafe/);
  fs.unlinkSync(a);
  fs.writeFileSync(a, still);
  fs.writeFileSync(catalogPath, "[]");
  await assert.rejects(apply(digest), /drift/);
  fs.writeFileSync(catalogPath, original);
  await assert.rejects(apply(digest), /interrupt/);
  assert.equal(objects.size, 1);
  assert.equal(fs.readFileSync(catalogPath, "utf8"), original);
  fail = false;
  corrupt = true;
  await assert.rejects(apply(digest), /conflict/);
  corrupt = false;
  assert.equal(await preview(), digest);
  fs.writeFileSync(catalogPath + ".lock", "fixture");
  await assert.rejects(apply(digest), /EEXIST/);
  fs.unlinkSync(catalogPath + ".lock");
  await apply(digest);
  assert.equal(attempts, 3);
  assert.deepEqual([...objects.values()], [still, animated]);
  assert.deepEqual(fs.readFileSync(b), animated);
  assert.deepEqual(fs.readFileSync(a), still);
  assert.deepEqual(fs.readFileSync(manifest), initial);
  assert.deepEqual(JSON.parse(fs.readFileSync(catalogPath))[0], other);
  await assert.rejects(apply(digest), /drift/);
  commit();
  const mirrors = await inventory();
  assert.equal(mirrors.entries.filter((e) => e.storage === "mirror").length, 2);
  assert.equal(mirrors.entries.find((e) => e.src === b.slice(6)).frames, 2);
  // Even with local mirrors, a public object with the wrong size or hash must fail.
  const firstKey = [...objects.keys()][0];
  for (const invalid of [still.subarray(1), Buffer.alloc(still.length)]) {
    objects.set(firstKey, invalid);
    await assert.rejects(preview(), /conflict/);
  }
  objects.set(firstKey, still);
  await apply(await preview());
  assert.equal(attempts, 3);
  fs.mkdirSync("export");
  git("checkout-index", "--prefix=export/", "--", catalogPath, post);
  process.chdir("export");
  await writeManifest();
  assert.deepEqual(fs.readFileSync(manifest), initial);
  await writeManifest();
  assert.deepEqual(fs.readFileSync(manifest), initial);
  process.chdir(root);
  fs.rmSync("export", { recursive: true });
  const collision = {
    ...other,
    key: JSON.parse(fs.readFileSync(catalogPath))[1].key,
  };
  fs.writeFileSync(catalogPath, JSON.stringify([collision]));
  commit();
  await assert.rejects(preview(), /collision/);
});
