import { execFileSync, spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { openStore } from "../scripts/optimus-r2.mjs";
import { S3Client } from "@aws-sdk/client-s3";

test("only the isolated profile and conditional WebP writes are used", async (t) => {
  const home = await fs.mkdtemp(join(tmpdir(), "profile-"));
  t.after(() => fs.rm(home, { recursive: true, force: true }));
  await assert.rejects(openStore(home), /private WSL/);
  await fs.mkdir(join(home, ".aws"));
  const file = join(home, ".aws/tullyelly-media");
  await fs.writeFile(
    file,
    "[tullyelly-media]\naws_account_id = " +
      "a".repeat(32) +
      "\naws_access_key_id = fixture\naws_secret_access_key = example\n",
    { mode: 0o600 },
  );
  const put = await openStore(home);
  let status = 412;
  const send = t.mock.method(S3Client.prototype, "send", async () => {
    throw Object.assign(new Error("sensitive detail"), {
      $metadata: { httpStatusCode: status },
    });
  });
  await put("images/optimus/post/test.webp", Buffer.from("fixture"));
  const input = send.mock.calls[0].arguments[0].input;
  assert.equal(input.Bucket, "tullyelly-media");
  assert.equal(input.IfNoneMatch, "*");
  assert.equal(input.ContentType, "image/webp");
  status = 403;
  await assert.rejects(
    put(input.Key, input.Body),
    (error) =>
      /Conditional/.test(error.message) && !error.message.includes("sensitive"),
  );
  await fs.chmod(file, 0o644);
  await assert.rejects(openStore(home), /private WSL/);
});

test("reviewed nested derivatives, failure recovery, immutable replacement and rollback", async (t) => {
  const cwd = process.cwd();
  const root = await fs.mkdtemp(join(tmpdir(), "upload-"));
  const old = process.env.TMPDIR;
  process.env.TMPDIR = root;
  process.chdir(root);
  t.after(async () => {
    process.chdir(cwd);
    if (old === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = old;
    await fs.rm(root, { recursive: true, force: true });
  });
  const { upload } = await import("../scripts/optimus-upload.mjs");
  const { optimize, supportedExts } =
    await import("../scripts/images-optimus.mjs");
  const { catalogPath } = await import("../scripts/optimus-catalog.mjs");
  const { writeManifest } =
    await import("../scripts/gen-optimus-images-manifest.mjs");
  const { verifyCatalog } = await import("../scripts/verify-optimus.mjs");
  const source = "public/images/source/";
  await fs.mkdir(source + "nested", { recursive: true });
  await fs.mkdir("lib/images", { recursive: true });
  await fs.writeFile(catalogPath, "[]");
  const git = (...args) =>
    execFileSync("git", args, { encoding: "utf8" }).trim();
  git("init", "-q");
  await fs.writeFile(".gitignore", ".cache/\npublic/images/source/\n");
  const commit = () => {
    git("add", "--", ".gitignore", "lib/images", "public");
    git(
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=fixture@example.invalid",
      "commit",
      "-qm",
      "Fixture",
    );
  };
  commit();
  const check = (...refs) =>
    spawnSync(
      process.execPath,
      [join(cwd, "scripts/assets-report.mjs"), "--check", "--staged", ...refs],
      { encoding: "utf8", env: { ...process.env, ASSETS_MAX_TOTAL_MB: "0" } },
    );
  const jpeg = async (background) =>
    sharp({ create: { width: 20, height: 10, channels: 3, background } })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
  const original = await jpeg("red");
  const first = source + "nested/2.jpg";
  const last = source + "nested/10.jpg";
  for (const file of [
    first,
    last,
    source + "private.jpg",
    first + ":Zone.Identifier",
  ])
    await fs.writeFile(file, original);
  const bucket = new Map();
  const writes = [];
  let denied = true,
    corrupt = false,
    offline = false;
  const fetcher = async (url) => {
    if (offline) throw new Error("timeout");
    const bytes = bucket.get(new URL(url).pathname.slice(1));
    return bytes
      ? new Response(corrupt ? Buffer.alloc(bytes.length) : bytes, {
          headers: { "Content-Type": "image/webp" },
        })
      : new Response(null, { status: 404 });
  };
  const store = async () => async (key, body) => {
    assert.ok(!bucket.has(key));
    assert.notDeepEqual(body, original);
    assert.equal((await sharp(body).metadata()).format, "webp");
    if (denied && writes.length) throw new Error("denied");
    writes.push(key);
    bucket.set(key, body);
  };
  const args = [
    "post",
    "--upload",
    "--file",
    "nested/10.jpg",
    "--file",
    "nested/2.jpg",
  ];
  const run = (flags, openStore = store) =>
    upload([...args, ...flags], supportedExts, optimize, {
      fetcher,
      openStore,
    });
  const preview = () =>
    run(["--dry-run"], () => assert.fail("credential access"));
  const approve = (digest) => run(["--approve", digest]);
  await assert.rejects(run([]), /approval/);
  const digest = await preview();
  assert.equal(bucket.size, 0);
  assert.equal(git("status", "--porcelain"), "");
  assert.deepEqual(await fs.readFile(first), original);
  assert.deepEqual(await fs.readdir("lib/images"), ["optimus-remote.json"]);
  await fs.writeFile(first, await jpeg("blue"));
  await assert.rejects(approve(digest), /Selection changed/);
  await fs.writeFile(first, original);
  offline = true;
  await assert.rejects(approve(digest), /Unable to verify/);
  offline = false;
  await assert.rejects(
    run(["--approve", digest], () => openStore(root)),
    /private WSL/,
  );
  await assert.rejects(approve(digest), /denied/);
  assert.match(writes[0], /^images\/optimus\/post\/nested\/2\./);
  assert.equal(await fs.readFile(catalogPath, "utf8"), "[]");
  assert.deepEqual(await fs.readFile(first), original);
  const recovery = (await fs.readdir(root)).find((name) =>
    name.startsWith("optimus-"),
  );
  assert.deepEqual(
    await fs.readFile(join(recovery, "nested/2.webp")),
    bucket.get(writes[0]),
  );
  denied = false;
  corrupt = true;
  await assert.rejects(approve(digest), /conflicts/);
  corrupt = false;
  await approve(digest);
  assert.equal(bucket.size, 2);
  await assert.rejects(fs.access(first));
  await assert.rejects(fs.access("public/images/optimus"));
  await fs.access(source + "private.jpg");
  await fs.access(first + ":Zone.Identifier");
  const baseline = git("rev-parse", "HEAD");
  commit();
  assert.deepEqual(git("diff", "--name-only", baseline, "HEAD").split("\n"), [
    "lib/images/optimus-images-manifest.json",
    catalogPath,
  ]);
  assert.equal(check(baseline).status, 0);
  const prior = await fs.readFile(catalogPath, "utf8");
  assert.equal(JSON.parse(prior)[0].width, 10);
  await verifyCatalog(root, fetcher);
  for (const file of [first, last]) await fs.writeFile(file, original);
  await approve(await preview());
  assert.equal(writes.length, 2);
  await fs.writeFile(first, await jpeg("green"));
  await fs.writeFile(last, original);
  await assert.rejects(preview(), /conflicts/);
  args.push("--replace");
  const replacement = await preview();
  const write = await store();
  await assert.rejects(
    run(["--approve", replacement], async () => async (...params) => {
      await write(...params);
      corrupt = true;
    }),
    /verification failed/,
  );
  assert.equal(await fs.readFile(catalogPath, "utf8"), prior);
  corrupt = false;
  await approve(replacement);
  assert.equal(writes.length, 3);
  assert.notEqual(writes[2], writes[0]);
  assert.equal(
    JSON.parse(await fs.readFile(catalogPath, "utf8"))[1].src,
    "/images/optimus/post/nested/2.webp",
  );
  await fs.writeFile(catalogPath, prior);
  await writeManifest();
  await verifyCatalog(root, fetcher);
  assert.equal(bucket.size, 3);

  // A different batch can publish an animation while leaving private inputs alone.
  args.splice(2, args.length, "--file", "nested/loop.webp");
  const animated = await sharp(
    Buffer.concat([Buffer.alloc(300, 8), Buffer.alloc(300, 190)]),
    { raw: { width: 10, height: 20, channels: 3, pageHeight: 10 } },
  )
    .webp({ delay: [100, 200], loop: 0 })
    .toBuffer();
  await fs.writeFile(source + "nested/loop.webp", animated);
  const animation = await preview();
  await fs.writeFile(catalogPath + ".lock", "fixture");
  await assert.rejects(approve(animation), /EEXIST/);
  assert.equal(await fs.readFile(catalogPath, "utf8"), prior);
  await fs.unlink(catalogPath + ".lock");
  await approve(animation);
  assert.equal(bucket.size, 4);
  const meta = await sharp(bucket.get(writes[3])).metadata();
  assert.equal(meta.pages, 2);
  assert.deepEqual(meta.delay, [100, 200]);
  await verifyCatalog(root, fetcher);
  await fs.access(source + "private.jpg");

  // Compare the Git index with both catalogs, independent of working files.
  const remote = "public/images/optimus/post/nested/2.webp";
  const intake = source + "private.jpg";
  const exceptions = "lib/images/optimus-local-exceptions.json";
  await fs.mkdir("public/images/optimus/post/nested", { recursive: true });
  await fs.writeFile(remote, bucket.get(writes[0]));
  await fs.writeFile(catalogPath, "[]");
  git("add", "-f", "--", intake, remote, catalogPath);
  const rejected = check();
  assert.equal(rejected.status, 1);
  assert.ok(rejected.stderr.includes(intake));
  assert.ok(rejected.stderr.includes(remote));
  assert.match(rejected.stderr, /git restore --staged/);
  git("restore", "--staged", "--", intake, catalogPath);
  // The earlier base has no mapping. The index alone still protects this path.
  assert.equal(check(baseline).status, 1);
  await fs.writeFile(
    exceptions,
    JSON.stringify([
      {
        path: remote,
        blob: git("rev-parse", ":" + remote),
        reason: "Reviewed offline fixture",
      },
    ]),
  );
  assert.equal(check().status, 1);
  git("add", exceptions);
  assert.equal(check().status, 0);
  await fs.writeFile(remote, "changed");
  assert.equal(check().status, 0);
  git("add", remote);
  assert.equal(check().status, 1);
  assert.equal(check("bad-ref").status, 1);
});

test("bare Optimus command keeps local processing and cleanup", async (t) => {
  const root = await fs.mkdtemp(join(tmpdir(), "local-optimus-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const source = join(root, "public/images/source/photo.jpg");
  await fs.mkdir(join(root, "public/images/source"), { recursive: true });
  await fs.mkdir(join(root, "lib/images"), { recursive: true });
  await sharp({
    create: { width: 10, height: 20, channels: 3, background: "red" },
  })
    .jpeg()
    .toFile(source);
  execFileSync(
    process.execPath,
    [join(process.cwd(), "scripts/images-optimus.mjs"), "local-post"],
    { cwd: root },
  );
  await fs.access(join(root, "public/images/optimus/local-post/photo.webp"));
  await assert.rejects(fs.access(source));
  await assert.rejects(fs.access(join(root, "lib/images/optimus-remote.json")));
});
