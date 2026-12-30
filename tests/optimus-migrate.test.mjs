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

test("one pinned batch verifies 52 mirrors and publishes only 416 missing keys", async (t) => {
  const cwd = process.cwd();
  const root = fs.mkdtempSync(join(tmpdir(), "batch-"));
  process.chdir(root);
  t.after(() => {
    process.chdir(cwd);
    fs.rmSync(root, { recursive: true, force: true });
  });
  t.mock.method(console, "log", () => {});
  const git = (...args) => execFileSync("git", args);
  git("init", "-q");
  fs.writeFileSync(".gitignore", ".cache/\n");
  for (const folder of ["lib/images", "content/chronicles", "docs/evidence"])
    fs.mkdirSync(folder, { recursive: true });
  const body = await sharp({
    create: { width: 4, height: 5, channels: 3, background: "blue" },
  })
    .webp()
    .toBuffer();
  const rows = [],
    objects = [],
    remote = new Map();
  for (const slug of ["first", "second"]) {
    fs.mkdirSync("public/images/optimus/" + slug + "/slides/nested", {
      recursive: true,
    });
    fs.writeFileSync(
      "content/chronicles/" + slug + ".mdx",
      '---\ndraft: false\ndate: "2020-01-02"\n---\n<FolderImageCarousel folder="slides" />\n',
    );
    for (let i = 0; i < 251; i++) {
      const src = "/images/optimus/" + slug + "/slides/nested/" + i + ".webp";
      fs.writeFileSync("public" + src, body);
      const mirror = i < 26;
      objects.push({ src, action: mirror ? "verify-only" : "upload" });
      if (mirror) {
        const key = src.slice(1);
        rows.push({
          src,
          key,
          width: 4,
          height: 5,
          sha256: hash(body),
          bytes: body.length,
        });
        remote.set(key, body);
      }
    }
  }
  const original = JSON.stringify(rows);
  fs.writeFileSync(catalogPath, original);
  fs.writeFileSync(
    "docs/evidence/wu-1534-exceptions.csv",
    "relative_path,bytes\nsecond/slides/nested/250.webp,1\n",
  );
  const generate = () =>
    execFileSync(process.execPath, [
      join(cwd, "scripts/gen-optimus-images-manifest.mjs"),
    ]);
  generate();
  const manifest = "lib/images/optimus-images-manifest.json";
  const initial = fs.readFileSync(manifest);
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
  const selected = objects.filter((_, i) => i % 251 < 234);
  const file = join(root, ".git", "selection.json");
  let attempts = 0,
    interrupt = true;
  const deps = {
    fetcher: async (url) => {
      const bytes = remote.get(new URL(url).pathname.slice(1));
      return bytes
        ? new Response(bytes, { headers: { "content-type": "image/webp" } })
        : new Response(null, { status: 404 });
    },
    openStore: async () => async (key, bytes) => {
      assert.ok(!rows.some((row) => row.key === key));
      assert.ok(!remote.has(key));
      if (++attempts === 2 && interrupt) throw new Error("interrupt");
      remote.set(key, bytes);
    },
  };
  const run = (paths, digest) => {
    fs.writeFileSync(
      file,
      JSON.stringify({ story: "WU-1181", batch: 1, objects: paths }),
    );
    return migrate(
      ["--batch", file, ...(digest ? ["--approve", digest] : ["--dry-run"])],
      deps,
    );
  };
  await assert.rejects(run(objects.slice(0, 501)), /500/);
  await assert.rejects(run([objects[0], objects[0]]), /duplicate/);
  await assert.rejects(run([objects.at(-1)]), /hold/);
  for (const src of [
    "/images/optimus/first/../x.webp",
    "/images/optimus/first/*.webp",
    "/images/optimus/first/absent.webp",
  ])
    await assert.rejects(run([{ src, action: "upload" }]), /Unsafe|missing/);
  await run(objects.filter((_, i) => i % 251 < 250));
  const digest = await run(selected);
  await assert.rejects(
    run([...selected.slice(1), objects[235]], digest),
    /changed/,
  );
  await assert.rejects(
    run([{ ...objects[0], action: "upload" }], digest),
    /role mismatch/,
  );
  remote.delete(rows[0].key);
  await assert.rejects(run(selected, digest), /mirror/);
  remote.set(rows[0].key, Buffer.alloc(body.length));
  await assert.rejects(run(selected, digest), /conflict/);
  remote.set(rows[0].key, body);
  assert.equal(attempts, 0);
  await assert.rejects(run(selected, digest), /interrupt/);
  interrupt = false;
  assert.equal(await run([...selected].reverse()), digest);
  fs.writeFileSync(catalogPath + ".lock", "");
  await assert.rejects(run(selected, digest), /EEXIST/);
  assert.equal(fs.readFileSync(catalogPath, "utf8"), original);
  fs.unlinkSync(catalogPath + ".lock");
  assert.equal(await run(selected), digest);
  await run(selected, digest);
  assert.equal(attempts, 417);
  assert.equal(JSON.parse(fs.readFileSync(catalogPath)).length, 468);
  assert.deepEqual(fs.readFileSync(manifest), initial);
  fs.mkdirSync("export/lib/images", { recursive: true });
  fs.copyFileSync(catalogPath, "export/" + catalogPath);
  for (const { src } of objects.filter((item) => !selected.includes(item))) {
    fs.mkdirSync(join("export/public", src, ".."), { recursive: true });
    fs.copyFileSync("public" + src, "export/public" + src);
  }
  process.chdir("export");
  generate();
  assert.deepEqual(fs.readFileSync(manifest), initial);
});
