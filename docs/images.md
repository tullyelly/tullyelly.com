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
public objects belong here. The bare npm command defaults to local output. See [public uploads](#public-uploads).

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

Run these read-only checks from the repository root.

| Command                                     | Scope                                                                                                                                                                                  |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run images:verify-remote -- --offline` | All catalog entries, manifest ordering and dimensions, working files and exact mirrors. No network calls.                                                                              |
| `npm run images:verify-affected`            | Offline validation plus public checks for changed mappings, replacements, mirror changes and every mapped asset of changed or affected Chronicles, including shared and nested slides. |
| `npm run images:verify-remote`              | Independent full public audit, including unchanged objects and local mirrors.                                                                                                          |
| `npm run images:preflight`                  | Full committed publication plan from the current public production revision to HEAD. Lists other release changes, unchanged consumers, affected mappings, Chronicles and assets.       |

The affected check uses the production revision from `/api/__version`. Unknown
or non-ancestor baselines, dirty inputs, unclassified application changes and
uncertain dependency analysis fall back to the full public audit. A required
public failure always fails verification. Each audit uses at most four concurrent
reads with the existing 15-second deadline per object. Inspect each failed
logical path, confirm the reviewed key and hash, and check public availability.
Keep all local recovery copies. Retry the audit after recovery.

Preflight requires verified history and excludes uncommitted edits. A missing
baseline stops preflight even if all public bytes passed. Refresh the checkout
and production identity and rerun against the exact intended commit. Above 100
Chronicles or 550 distinct assets, choose a smaller release target. Splitting
commits inside the same release leaves the aggregate unchanged. The protected
workflow still reconstructs the plan from the verified provider baseline and
checks staging and production. A successful preflight grants no authorization.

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

## Tracked image guard

Run `npm run assets:check -- --staged` to compare the index with HEAD.
For a complete branch diff supply a full base commit SHA after `--staged`.
The pre-commit hook runs the first form. CI uses the PR base or pre-push
commit on main before profile selection. Both ignore historical size debt.
The separate `npm run assets:check` still enforces the full budgets.

The guard flags added or changed intake files, source formats in Optimus and
local files at remote paths in either catalog. A normal reviewed R2 addition
changes only `lib/images/optimus-remote.json` and
`lib/images/optimus-images-manifest.json` in the image diff. Unstage accidental
files with `git restore --staged -- PATH` and keep private originals outside
the public tree. New local WebPs at unmapped paths remain supported.

For a deliberate local exception, obtain James's approval for the exact
public file and reason. Add a row to `lib/images/optimus-local-exceptions.json`
with `path` (repository relative), `blob` (the full ID printed by the guard or
`git rev-parse :PATH`) and a nonempty `reason`. Stage it alongside the file
and rerun the guard. Changes to the bytes require a new review. Remove the
row when retiring the exception. Exceptions cannot waive catalog consistency,
secret scanning, public verification or release checks.

## Public uploads

Keep the local command `npm run images:optimus -- i-got-next` for local files.
For remote delivery start directly from `public/images/source/`. The slug selects
the destination. Keep originals backed up outside the project. Only place
trusted inputs there and keep sensitive material out of the public tree.

### Private setup in WSL

In Cloudflare R2 create a dedicated user API token with Object Read & Write
restricted to the single bucket `tullyelly-media`. Record its expiry privately.
Use the R2 S3 access key pair and Cloudflare account ID in your Linux home.
Run these commands in WSL under the same Linux user as Optimus.

```bash
mkdir -p ~/.aws
(umask 077 && touch ~/.aws/tullyelly-media)
chmod 600 ~/.aws/tullyelly-media
nano ~/.aws/tullyelly-media
```

Use this profile, replacing the placeholders privately in the editor.

```ini
[tullyelly-media]
aws_account_id = YOUR_CLOUDFLARE_ACCOUNT_ID
aws_access_key_id = YOUR_R2_ACCESS_KEY_ID
aws_secret_access_key = YOUR_R2_SECRET_ACCESS_KEY
```

Keep it out of Windows mounts, shell arguments, environment files, Git, chat
and Jira. Run `npm run images:optimus -- --check-profile` privately. It checks
ownership, permissions and local profile fields only. A successful conditional
write establishes write access. The uploader uses the account's R2 endpoint,
region `auto`, and only this profile. Before expiry, issue a replacement with
the same scope, update the file privately, repeat the check and retire the old
token after testing. Revoke exposed credentials immediately.

### Daily review

“Optimus today's images” means preview public R2 delivery. Resolve the current
America/Chicago calendar day against literal Chronicle dates, including local
drafts. Ask James to resolve missing or ambiguous destinations. Inspect the
whole intake and show the exact preview and immediate public exposure below.
“Approve today's images” authorizes only that reviewed selection and digest
in the active conversation. Preserve the slug, repeated file options and
explicit replacement choice. If context is missing, the day changes or the
plan drifts, preview again and wait for new approval. Never switch to Git on
upload failure. Continue using relative Markdown filenames and carousel folders.

“Optimus locally” selects the bare local command above. It processes the
entire intake and removes processed sources on success. For existing tracked
WebPs use [historical migration](#historical-optimus-migration).

```bash
npm run images:optimus -- i-got-next --upload --dry-run
npm run images:optimus -- i-got-next --upload --file 'trip/2.jpg' --dry-run
npm run images:optimus -- i-got-next --upload --file 'trip/2.jpg' --approve REVIEW_DIGEST
npm run images:verify-remote
npm run chronicle:ready -- i-got-next
npm run chronicle:check -- i-got-next
```

The first preview inventories all supported inputs. Repeat `--file` for each
selected source relative to the input root, or review the complete listed set.
Preview optimizes in a disposable private directory, probes public URLs without
credentials and leaves the checkout and bucket untouched. Review filenames,
keys, hashes, dimensions, bytes, exclusions, conflicts and skips. A 404 leaves
existence uncertain. Other unavailable responses block publication. A local
destination conflicts. Choose a fresh name to preserve local artwork.
For intentional remote replacements include `--replace` on both commands.

**Each successful PUT immediately makes that WebP public**, even if a later
step fails or the site is never released. Get James's explicit approval for
the exact list first. Substitute the preview digest and repeat the same selection.
Bare `--upload` cannot publish. The digest binds source and derivative hashes,
logical paths, prior mappings and keys. New keys include the full SHA-256
before `.webp`. Writes require an absent key. Identical objects skip writing.
Canonical public reads verify type, size, hash and decoded dimensions before
the catalog and generated manifest update. Only unchanged selected sources
are removed after success. Sidecars and unselected files stay in place.

### Recovery and release

Keep the originals and the printed private recovery directory on failure.
Copy temporary derivatives somewhere private before a reboot. After a timeout
or partial upload, check access and public cache propagation, preview again
and retry the approved set. A different digest requires fresh approval.
Never overwrite or delete a conflicting object. After interruption confirm no
uploader is running before clearing a stale `lib/images/optimus-remote.json.lock`.
Inspect the catalog diff, regenerate with `npm run gen:images-manifest` and
reverify. If cleanup was interrupted, check which originals remain.

Review `git diff -- lib/images` and `git status --short`. Only the remote input
and generated manifest belong in the image mapping change. Run full engineering
validation for catalog changes and retain normal review, staging and release
gates. To undo a replacement, recover just its previous row from
`git show GOOD_COMMIT:lib/images/optimus-remote.json`, preserve unrelated rows,
regenerate and repeat verification, readiness and review. Check the original
logical URL and lightbox after cache refresh. Both physical versions remain public.

## Historical Optimus migration

For multiple folders, reconcile the pinned story roster against clean inventory
and the hold ledger. Review privacy, mixed-folder ownership, dynamic consumers
and nested trade galleries. Report exclusions without replacements. Keep one
local JSON file outside the checkout with 1 to 500 distinct logical paths.

```json
{
  "story": "WU-1181",
  "batch": 1,
  "objects": [
    { "src": "/images/optimus/example/a.webp", "action": "upload" },
    { "src": "/images/optimus/other/slides/a.webp", "action": "verify-only" }
  ]
}
```

Run `npm run images:migrate -- --batch /tmp/selection.json --dry-run`.
Review the full output and summarize both actions, savings and recovery.
Check the entire projected production delta against 100 Chronicles and 550
distinct assets. Flag any required release split without expanding selection.
Ask James once for the exact batch in this conversation. Each successful PUT
is immediately public. Replace `--dry-run` with `--approve DIGEST` only for that
approval. Mirrors count toward the cap and must verify even before the first
upload. Missing mirrors, conflicts or unavailable probes block publication.

On failure report verified keys and any attempted PUT with uncertain outcome.
Re-preview, check prior successes against public bytes and resume only with
the identical approved digest. Obtain fresh approval for any plan change.
All mappings save together under lock. Prove recovery and rollback, identical
manifest bytes and clean export rendering without the originals. Check direct
and Next URLs, Chronicle readiness, gallery order, labels and desktop/mobile
navigation before one separate combined Git removal request. Preserve review,
staging, production preflight and protected release gates.

See the [WU-1534 exception review](optimus-exceptions.md) for retained paths,
consumer evidence and conditions for reconsidering mixed folders.

Use a clean, reviewed source commit. Keep new intake on the [daily workflow](#public-uploads).
Run `npm run assets:report` for totals or add `-- --inventory` for every path,
owner, size and hold reason. Run `npm run assets:check` for the same inventory,
conflicts and existing budgets. MiB means 1,048,576 bytes. HEAD totals measure
file contents. Working intake, videos, ignored builds and caches, and Git
object storage are separate. The latter includes all local refs and history.
Only separately approved Git removal reduces current tracked bytes.

Storage and eligibility overlap. The report compares HEAD blobs, index,
working files, generated dimensions and catalog rows offline. Remote-only
sizes come from the catalog. A mirror must match locally. Neither proves
public availability. Chronicle references use the publication parser, including
covers, Markdown and nested slides. Literal paths, folder references and imports
also flag shared users. Review dynamic consumers and publication status manually.
Hold unknowns, private or unpublished material, shared and root files, test
dependencies, files above 4,500,000 bytes and the legacy texas-forever folder.

```sh
npm run images:migrate -- i-got-next --file roadtrip.webp --dry-run
npm run images:migrate -- ghostbusters --dry-run
```

For the single-folder form, supply one slug. Repeat `--file` with exact paths relative to its folder or
omit it to select the entire folder recursively. Any held or remote-only
selection blocks the batch. Preview reads public URLs without credentials.
A 404 is an unverified key. An unavailable probe blocks apply. Stop on conflicts.
Review every path, owner, byte count, dimension, hash, key and recovery commit.
Each successful PUT is immediately public. Only after James approves that
specific public selection, substitute its fresh digest in the matching command.

```sh
npm run images:migrate -- i-got-next --file roadtrip.webp --approve ROADTRIP_DIGEST
npm run images:migrate -- ghostbusters --approve GHOSTBUSTERS_DIGEST
```

Re-preview after any commit, mapping, manifest or selection change. Apply
conditionally creates immutable keys from exact Git-checked bytes, verifies
each public response directly even for mirrors and saves mappings under the
catalog lock only after all pass. Originals and the existing manifest stay in
place. Review the catalog diff, regenerate offline with `npm run gen:images-manifest`
and expect identical manifest bytes. Run full application validation.

On interruption retain local files and prior mappings. Some keys can already
be public. Repeat the same preview and compare the digest. Verified objects
are reused. Never overwrite or delete objects. Inspect a recovery copy with
`git show COMMIT:public/images/optimus/SLUG/FILE.webp > /tmp/recovered.webp`
using a fresh destination and compare SHA-256. Follow the public upload lock
and rollback guidance above. Review a clean export without the candidates
before requesting separate Git removal. Release and deployment require their
normal approvals.

### Optional carousel descriptions

```mdx
<FolderImageCarousel
  folder="serve"
  descriptions='{"serve-13.webp":{"alt":"Player tossing the ball","caption":"First point"}}'
/>
```

Use literal JSON keyed by public filenames relative to the resolved folder.
Include subfolders for nested images. The thumbnail and lightbox use alt for
accessibility and display caption separately. Unknown files and malformed
mappings leave normal fallbacks in place. Never use storage keys or slide numbers.
