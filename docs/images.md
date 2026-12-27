# Image Guidelines

- Optimized assets live under `public/images/optimus` and are typically generated via `npm run images:optimus -- "<folder>"`.
- Source assets live under `public/images/source/`; processed source files are removed on success.
- `npm run images:optimus` always reads from `public/images/source/`.
- The optional `<folder>` is an output folder only; outputs land in `public/images/optimus/<folder>/`.
- `npm run images:optimus` uses the still-image optimizer for `.jpg`, `.jpeg`, `.png`, `.webp`, and `.tiff`, and the animated pipeline for `.gif` and `.mp4`.
- Passing `npm run images:optimus -- "<slug>"` does not require `public/images/source/<slug>/` to exist and does not create it.
- Outputs land in `public/images/optimus/<folder>`.
- Chronicle images live in `public/images/optimus/<chronicle-slug>/`. In Chronicle Markdown, use a filename such as `![fern](fern.webp)` or a path beneath that folder such as `![fern](plants/fern.webp)`; explicit root-relative paths are still supported.
- Outside Chronicles, paths passed to `<Image>` or `<img>` must start with a leading slash (e.g. `/images/optimus/cardattack.webp`).
- `FolderImageCarousel` accepts a `folder` relative to the optimus root; do not pass `/images/optimus/...`.
- In Chronicles, `FolderImageCarousel` folders are relative to the Chronicle image folder. Use `<FolderImageCarousel folder="faith" />`, or omit `folder` to use the Chronicle's root image folder. Existing slug-qualified folders such as `folder="rye/faith"` remain supported.
- `FolderImageCarousel` scans nested folders n levels deep.
- `npm run prepare:content` generates the Optimus image manifest with each image's URL and intrinsic width and height. Markdown images use this metadata to reserve the correct aspect ratio before loading.
- When a request to `/_next/image` fails, the response body describes the problem (e.g., `"url" parameter is invalid`).
- During debugging you can bypass optimization with the `unoptimized` prop on `next/image`.

## Logical paths and remote delivery

Keep authoring with filenames, root-relative paths and carousel folders. Use
the same logical paths in new galleries, Bricks, volleyball and direct Next
images. Look up dimensions via `getOptimusImageMetadata` and enumerate nested
folders via `listOptimusImages` with `naturalImageOrder`. The generated manifest
keeps its existing `urls` and `images` schema. A physical key never determines
a label, slide position or saved selection.

[Remote input](../lib/images/optimus-remote.json) is a tracked array of verified public WebPs.
Each reviewed row requires these fields.

| Field         | Meaning                                                                 |
| ------------- | ----------------------------------------------------------------------- |
| src           | Stable decoded site path under `/images/optimus/`                       |
| key           | Decoded public WebP key under `images/optimus/`, possibly versioned     |
| width, height | Positive intrinsic pixels per displayed frame after orientation         |
| bytes, sha256 | Exact length (up to 64 MiB) and lowercase SHA-256 of the optimized WebP |

Use ASCII letters, numbers, spaces inside names, dots, hyphens and underscores.
Use literal spaces here and URL encoding such as `%20` in Markdown. Keep other
filenames and formats local. Never store credentials, hosts, query strings or
private originals. Duplicate identities or keys fail. Only independently verified
public objects belong here. Optimus still produces local files only.

`npm run prepare:content` merges these rows with disk metadata offline. It
checks every mirror against the digest, size, WebP format and dimensions even
on a cache hit. Next serves matching public files first. For a missing file the
[route handler](../app/images/optimus/[...path]/route.ts) performs an exact
catalog lookup. It fetches only from `https://media.tullyelly.com` (currently
the public domain of `tullyelly-media`) without forwarding caller credentials or
following redirects. A connection timeout or reset before response headers
gets one retry within the same 15-second deadline. HTTP and integrity failures
are never retried. It verifies type, byte count and digest before returning
the same-origin image. Unknown paths return 404. Failed reads return an
uncached 502 so a fresh request can recover. This preserves original links
and the default Next optimizer, at the cost of a server hop and buffering the
object. Check hosting response limits and optimized cache freshness before a
pilot. A provider switch changes delivery configuration and keys only.

### Verification and recovery

Regenerate twice and inspect the tracked diff. Never edit generated output.
Run `npm run chronicle:ready -- <slug>` and the [profile checks](validation.md#chronicle-content-profile-wu-1117).
Offline checks establish membership and sizing only. Verify the public object
before relying on a new mapping, even when a local mirror masks delivery.
To roll back, restore the last reviewed catalog and any required matching
local file together, regenerate and revalidate, then use normal review and
release approvals. Keep the previous object available. Never remove a mapping
while it is the only source of referenced bytes.

### Same filename, different artwork

Both stories can use `![Dependabots](dependabots.webp)`. Match on the full
logical path, including the Chronicle folder. The two 1536 × 1024 WebPs have
different bytes even though their names and dimensions match.

| Logical path                                  | Delivery                                                                                   |  Bytes | SHA-256                                                            |
| --------------------------------------------- | ------------------------------------------------------------------------------------------ | -----: | ------------------------------------------------------------------ |
| `/images/optimus/bonnie/dependabots.webp`     | Local public file                                                                          | 156640 | `51a959997c763853b997c3ce459d7141c6df33ead29a960408aa3fefc3c352a7` |
| `/images/optimus/i-got-next/dependabots.webp` | [Public R2 object](https://media.tullyelly.com/images/optimus/i-got-next/dependabots.webp) | 168434 | `5bdb6e01a9b265e321435d886f5f6cfd277b3bf13b51e0844a5801d4bf65a72c` |

To repeat the read-only host check, run the following from the checkout.
Each pass requires HTTP 200, WebP, the registered length, SHA-256 and decoded
dimensions. Record the cache header separately. A cold MISS can precede a HIT.

```sh
node --input-type=module <<'JS'
import { readCatalog } from "./scripts/optimus-catalog.mjs";
import { verifyRemote } from "./scripts/verify-optimus.mjs";
const src = "/images/optimus/i-got-next/dependabots.webp";
const row = readCatalog().get(src);
if (!row) throw Error("Missing remote mapping");
for (let pass = 1; pass <= 2; pass++) {
  await verifyRemote(new Map([[src, row]]), async (url, options) => {
    const response = await fetch(url, options);
    console.log(pass, response.status, response.headers.get("cf-cache-status"));
    return response;
  });
  console.log("Verified", row);
}
JS
```

Use `npm run images:verify-remote` for the publication check. For offline
development, use `npm run prepare:content` and the [fixture tests](validation.md#chronicle-content-profile-wu-1117).
With both stories present locally, check `/shaolin/bonnie` and
`/shaolin/i-got-next`, open each image and compare with its logical path.
Do not copy the remote binary into the second folder to make the check pass.

## Asset Size Reporting

Run the read-only asset report when you want a quick view of repo image and media growth:

```bash
npm run assets:report
```

The report scans:

- `public/images/optimus`
- `public/images/source`
- `public/videos`

It shows total size by folder, the largest 20 files, source or raw files that may not belong in the repo, and large animated WebP or media files. It never deletes files.

Use the optional check when you want the report to fail after thresholds are exceeded:

```bash
npm run assets:check
```

Default thresholds:

| Limit              | Default |
| ------------------ | ------- |
| Total scanned      | 750 MiB |
| Optimized images   | 650 MiB |
| Source images      | 25 MiB  |
| Media folder       | 100 MiB |
| Single file        | 15 MiB  |
| Animated WebP file | 8 MiB   |
| Media file         | 25 MiB  |

Override thresholds with environment variables when a branch needs a temporary or stricter budget:

- `ASSETS_MAX_TOTAL_MB`
- `ASSETS_MAX_OPTIMUS_MB`
- `ASSETS_MAX_SOURCE_MB`
- `ASSETS_MAX_MEDIA_MB`
- `ASSETS_MAX_FILE_MB`
- `ASSETS_MAX_ANIMATED_WEBP_MB`
- `ASSETS_MAX_MEDIA_FILE_MB`
