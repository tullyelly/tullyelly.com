import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { resolve } from "node:path";
import matter from "gray-matter";
import sharp from "sharp";
import { tsImport } from "tsx/esm/api";
import { catalogPath, dimensions } from "./optimus-catalog.mjs";
import { remoteImages } from "../lib/images/optimus-remote.mjs";

const { references } = await tsImport(
  "./release/content-profile.ts",
  import.meta.url,
);
const prefix = "/images/optimus/";
const manifestPath = "lib/images/optimus-images-manifest.json";
const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
export const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
export function safeRead(file) {
  if (fs.realpathSync(file) !== resolve(file) || !fs.lstatSync(file).isFile())
    throw new Error("Unsafe path " + file);
  return fs.readFileSync(file);
}

function consumers(tree, paths, dirty) {
  const owners = new Map();
  const published = new Set();
  const confirmed = new Set();
  const add = (src, file) => {
    if (
      !src.startsWith(prefix) ||
      src.includes("${") ||
      (!paths.includes(src) &&
        /(?:__tests__|^tests\/|^scripts\/|\.test\.)/.test(file))
    )
      return;
    if (!owners.has(src)) owners.set(src, new Set());
    owners.get(src).add(file);
  };
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "America/Chicago",
  });
  for (const [file, entry] of tree) {
    if (
      !/\.(?:[cm]?[jt]sx?|mdx|css|json|html)$/.test(file) ||
      file === manifestPath ||
      file === catalogPath ||
      entry.mode === "120000" ||
      !fs.existsSync(file)
    )
      continue;
    const post = /^content\/chronicles\/([a-z0-9-]+)\.mdx$/.exec(file);
    const source = safeRead(file).toString();
    if (post) {
      const slug = post[1];
      const { data } = matter(source);
      if (
        !dirty.has(file) &&
        data.draft === false &&
        (data.private === undefined || data.private === false) &&
        (!data.visibility || data.visibility === "public") &&
        data.published !== false &&
        /^\d{4}-\d\d-\d\d$/.test(data.date) &&
        data.date <= today
      )
        published.add(slug);
      try {
        for (const src of references(source, slug, paths)) {
          add(src, file);
          confirmed.add(file + "#" + src);
        }
      } catch {
        published.delete(slug);
      }
    }
    if (
      !source.includes("optimus/") &&
      !/folder\s*=|<FruityLoops\b/.test(source)
    )
      continue;
    // Resolve literal filename constants before treating a directory as shared.
    const names = new Map(
      [
        ...source.matchAll(/\bconst\s+(\w+)\s*=\s*["']([\w. -]+\.webp)["']/g),
      ].map(([, name, value]) => [name, value]),
    );
    const decoded = source
      .replace(
        /(\/images\/optimus\/[\w./-]+\/)(["'])\s*\+\s*(\w+)/g,
        (match, dir, quote, name) =>
          names.has(name) ? dir + names.get(name) + quote : match,
      )
      .replace(/```[\s\S]*?```/g, "")
      .replaceAll("%20", " ");
    // FruityLoops accepts a root-relative WebP or a shared loop name.
    // Keep component-only references held outside the publication parser.
    for (const [, loop] of decoded.matchAll(
      /<FruityLoops\b[^>]*?\bloop=["']([^"']+)["']/g,
    )) {
      add(
        prefix + (loop.includes("/") ? loop : "fruity-loops/" + loop + ".webp"),
        file,
      );
    }
    for (const [, src] of decoded.matchAll(
      /(\/images\/optimus\/[^"'`<>\n]*?\.webp)/gi,
    ))
      add(src, file);
    if (!post) {
      for (const [, folder] of decoded.matchAll(
        /(?:folder\s*=\s*["']|\/images\/optimus\/)([\w./-]+?)\/?["']/g,
      )) {
        if (folder.endsWith(".webp")) continue;
        for (const src of paths)
          if (src.startsWith(prefix + folder + "/")) add(src, file);
      }
    }
  }
  return { owners, published, confirmed };
}

export async function inventory(scope, ledger) {
  const head = git("rev-parse", "HEAD").trim();
  const tree = new Map();
  for (const line of git("ls-tree", "-rlz", head).split("\0").filter(Boolean)) {
    const [mode, , oid, size] = line.slice(0, line.indexOf("\t")).split(/\s+/);
    tree.set(line.slice(line.indexOf("\t") + 1), {
      mode,
      oid,
      bytes: Number(size) || 0,
    });
  }
  const dirty = new Set([
    ...git("diff", "--name-only", "-z", head).split("\0"),
    ...git("diff", "--cached", "--name-only", "-z", head).split("\0"),
  ]);
  const before = safeRead(catalogPath).toString();
  const catalog = remoteImages(JSON.parse(before));
  const manifest = safeRead(manifestPath);
  const { urls, images } = JSON.parse(manifest);
  const meta = new Map(images.map((image) => [image.src, image]));
  const drift =
    [catalogPath, manifestPath].some(
      (file) => dirty.has(file) || !tree.has(file),
    ) ||
    urls.length !== images.length ||
    meta.size !== images.length ||
    urls.some(
      (src, i) => images[i]?.src !== src || (i > 0 && src <= urls[i - 1]),
    );
  const tracked = [...tree.keys()]
    .filter((file) => file.startsWith("public" + prefix))
    .map((file) => file.slice(6));
  const working = new Set();
  function walk(dir) {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = dir + "/" + item.name;
      if (item.isDirectory()) walk(file);
      else working.add(file.slice(6));
    }
  }
  if (fs.existsSync("public/images/optimus")) {
    if (
      fs.realpathSync("public/images/optimus") !==
      resolve("public/images/optimus")
    )
      throw new Error("Unsafe Optimus root");
    walk("public/images/optimus");
  }
  const paths = [
    ...new Set([
      ...tracked,
      ...working,
      ...urls,
      ...meta.keys(),
      ...catalog.keys(),
    ]),
  ];
  const { owners, published, confirmed } = consumers(tree, paths, dirty);
  const keys = new Map([...catalog.values()].map((row) => [row.key, row.src]));
  const entries = [];
  for (const src of [...new Set([...paths, ...owners.keys()])].sort()) {
    if (scope && !src.startsWith(prefix + scope + "/")) continue;
    const file = "public" + src;
    const entry = tree.get(file);
    const previous = catalog.get(src);
    const image = meta.get(src);
    const users = [...(owners.get(src) ?? [])];
    const slug = src.slice(prefix.length).split("/")[0];
    const local = working.has(src);
    const item = {
      src,
      users,
      tracked: !!entry,
      local,
      bytes: entry?.bytes ?? previous?.bytes ?? 0,
      storage: local
        ? previous
          ? "mirror"
          : "local-only"
        : previous
          ? "remote-only"
          : "missing",
    };
    entries.push(item);
    const hold = (reason) => {
      item.reason = reason;
    };
    const conflict = (reason) => {
      hold(reason);
      item.conflict = true;
    };
    if (!local && entry) {
      conflict("missing tracked file");
      continue;
    }
    if (!local && !previous) {
      conflict("missing asset");
      continue;
    }
    if (local && !entry) {
      hold("untracked output");
      if (fs.lstatSync(file).isFile()) item.bytes = fs.statSync(file).size;
      if (previous) item.conflict = true;
      continue;
    }
    if (!image) {
      conflict("missing manifest entry");
      continue;
    }
    if (local) {
      if (
        entry.mode !== "100644" ||
        fs.realpathSync(file) !== resolve(file) ||
        !fs.lstatSync(file).isFile()
      ) {
        conflict("unsafe file");
        continue;
      }
      const body = safeRead(file);
      const oid = createHash(entry.oid.length === 40 ? "sha1" : "sha256")
        .update("blob " + body.length + "\0")
        .update(body)
        .digest("hex");
      if (dirty.has(file) || entry.oid !== oid) {
        conflict("dirty candidate");
        continue;
      }
      const metadata = await sharp(body)
        .metadata()
        .catch(() => null);
      if (!metadata || metadata.format !== "webp") {
        hold("unsupported format");
        continue;
      }
      const { width, height } = dimensions(metadata);
      item.frames = metadata.pages ?? 1;
      item.sha256 = hash(body);
      if (
        image.width !== width ||
        image.height !== height ||
        (previous &&
          (previous.sha256 !== item.sha256 || previous.bytes !== body.length))
      ) {
        conflict("mirror or dimension mismatch");
        continue;
      }
    }
    if (
      previous &&
      (previous.width !== image.width || previous.height !== image.height)
    ) {
      conflict("catalog dimension mismatch");
      continue;
    }
    if (!local) continue;
    if (!src.endsWith(".webp") || src.includes("&") || slug === "texas-forever")
      hold("unsupported name or legacy folder");
    else if (item.bytes > 4500000) hold("over 4.5 MB");
    else if (!src.slice(prefix.length).includes("/")) hold("root asset");
    else if (!published.has(slug)) hold("no clean published Chronicle");
    else if (!confirmed.has("content/chronicles/" + slug + ".mdx#" + src))
      hold(users.length ? "outside publication parser" : "unknown owner");
    else if (
      users.some((user) => user !== "content/chronicles/" + slug + ".mdx")
    )
      hold("shared, static or code reference");
    else {
      const key =
        previous?.key ?? src.slice(1, -5) + "." + item.sha256 + ".webp";
      const row = {
        src,
        key,
        width: image.width,
        height: image.height,
        bytes: item.bytes,
        sha256: item.sha256,
      };
      try {
        remoteImages([row]);
        if (keys.has(key) && keys.get(key) !== src) {
          conflict("object key collision");
          continue;
        }
        item.row = row;
      } catch {
        hold("unsupported path");
      }
    }
  }
  return {
    ledgerDirty: ledger && (!tree.has(ledger) || dirty.has(ledger)),
    head,
    before,
    manifestHash: hash(manifest),
    drift,
    entries,
    tree,
  };
}

export function printInventory({ head, tree, entries, drift }, details) {
  console.log(
    "\nOptimus migration inventory",
    head,
    "(catalog claims, offline)",
  );
  function total(label, rows) {
    const bytes = rows.reduce((sum, row) => sum + row.bytes, 0);
    console.log(
      label,
      rows.length,
      bytes,
      "bytes",
      (bytes / 1048576).toFixed(2),
      "MiB",
    );
  }
  total("HEAD files", [...tree.values()]);
  const ignored = git(
    "ls-files",
    "--others",
    "--ignored",
    "--exclude-standard",
    "-z",
    "--",
    ".next",
    ".cache",
    ".contentlayer",
    "coverage",
    "public/images/optimus",
  )
    .split("\0")
    .filter(Boolean);
  total(
    "Ignored build/cache and image outputs",
    ignored.map((file) => ({ bytes: fs.lstatSync(file).size })),
  );
  for (const dir of ["public/images/source/", "public/videos/"])
    total(
      "HEAD " + dir,
      [...tree]
        .filter(([file]) => file.startsWith(dir))
        .map(([, entry]) => entry),
    );
  total(
    "Tracked Optimus",
    entries.filter((e) => e.tracked),
  );
  for (const storage of ["local-only", "mirror", "remote-only"])
    total(
      storage,
      entries.filter(
        (e) => e.storage === storage && !e.conflict && (e.tracked || !e.local),
      ),
    );
  total(
    "Eligible after separate removal",
    entries.filter((e) => e.row),
  );
  total(
    "Held tracked",
    entries.filter((e) => e.tracked && e.reason),
  );
  total(
    "Missing/conflicting",
    entries.filter((e) => e.conflict),
  );
  total(
    "Animated",
    entries.filter((e) => e.frames > 1),
  );
  for (const reason of new Set(entries.map((e) => e.reason).filter(Boolean)))
    total(
      reason,
      entries.filter((e) => e.reason === reason),
    );
  console.log(
    "Git object database (all refs, KiB, unaffected by removal)",
    git("count-objects", "-v")
      .match(/^size(?:-pack)?: .+$/gm)
      .join(", "),
  );
  if (drift) console.log("Catalog or manifest drift");
  for (const e of entries)
    if (details || e.conflict) console.log(JSON.stringify(e));
}
