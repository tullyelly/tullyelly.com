# Content authoring

## Chronicles

A Chronicle keeps its primary persona even when other personas contribute.
Both archives include those contributions in persona filters. The title opens
the whole story and the separate jump opens the first matching section.
Two or more sections automatically add a collapsed **In this Chronicle**
list. Existing literal SetCollector references link back from the set page.
No additional frontmatter, labels or changes to older posts are needed.
See [passage inference](contentlayer-inference.md#chronicle-passages).

Chronicles live in content/chronicles/\*.mdx and publish under /shaolin.
`npm run new-chronicle -- "Title"` creates a stub; inspect the result and nearby
posts before editing. Contentlayer requires title, date, summary; optional fields
include tags, draft, infinityStone, cover, canonical, and alterEgo.

Use exact MDX component names and string-literal inferred props. Every
ReleaseSection needs one literal alterEgo. See [inference](contentlayer-inference.md)
and [contentlayer.config.ts](../contentlayer.config.ts). Preserve explicit feed
props. Relative Markdown images and FolderImageCarousel folders resolve within
the Chronicle slug, including Bricks extracted sections through
[ChronicleSectionMdxRenderer](../components/chronicles/ChronicleSectionMdxRenderer.tsx).
See [images](images.md) for global versus Chronicle paths.
For already tracked WebPs use the [historical migration preview](images.md#historical-optimus-migration). Keep original files and existing MDX paths. Approval is separate for each public batch and any later Git removal.
Run prepare:content to validate inferred data; validate-frontmatter only scans
static app page.mdx files and does not validate Chronicles.

Say **generate snapshots** to use the repository's
[snapshot skill](../.agents/skills/generate-snapshots/SKILL.md).
It selects the Chronicle by literal frontmatter date (America/Chicago by default),
reads exact-day measurements through the connected read-only Neon production
service, and merges ordered Cardattack `Data dump:` bullets. It never uses local
DATABASE_URL or development as a fallback. The helper's `--request` command
selects the target and emits the production SELECT; `--apply` accepts the
connector's structured response only after checking server branch/database
identity and the Chronicle source hash. See the skill for the invocation.
Homie measurements come from dated snapshot history, so later rankings do not
hide earlier days. Existing snapshot lists are matched independently of the
introduction or heading case. Multiple lists or mixed prose/list entries require
a choice before generation; fenced examples remain untouched.
Recorded trade IDs receive
their own sections; unlinked measurements use the latest Scroll by semantic
version, creation time and ID. No measurements means no file write. Ambiguous
dates require a chosen MDX path after the request date. Review the edited MDX
visually; the daily helper does not run publication checks or CI/CD.

Before release validation/builds, run `npm run chronicle:ready -- <intended-slug>`
in the exact candidate checkout. This source check requires the post to
exist with explicit `draft: false`, title, summary and date. It parses MDX and
checks Markdown/JSX images and literal FolderImageCarousel folders against
files, catalog rows and manifest dimensions. Empty carousels, missing slides, stale folder
manifests and dynamic image props fail. Keep provider URLs out of posts. Referenced remote-only
images require verified public GETs. The advisory check remains offline and
reports availability as unverified. It neither builds Contentlayer
nor publishes content. Rendered staging and public verification are still required.

## Focused Chronicle checks; WU-1117

The content profile accepts published Chronicles using supported literal MDX
components and existing logical image paths. Catalog edits require application review. The focused check compiles MDX without evaluating authored code,
checks the existing inference contracts and publication metadata, and compares
image dimensions with actual image bytes. Shared image replacements include all
recognized consumers. Unsupported expressions/components, deletions, renames and
unpublishing require the application profile. Editorial and presentation defects
may still escape; correct those with another reviewed content publication.
Rendered staged/public checks remain part of every release.

## Chronicle subscriptions

The archive links to `/shaolin/feed.xml`. The RSS feed includes the twenty newest
published Chronicles, using the archive publication and ordering rules. Publishing
a post makes it eligible without an extra feed step; drafts stay excluded.

## LCS visit dates

An LCS section normally matches the Chronicle's frontmatter date to an existing
`dojo.lcs_day.visit_date`. Use a literal `lcsDate="YYYY-MM-DD"` when writing about
a visit on another day. The `lcs` value remains the shop slug, not its header ID.
For example, header 18 is `meijer-sheboygan`:

```mdx
<ReleaseSection
  alterEgo="cardattack"
  lcs="meijer-sheboygan"
  lcsDate="2026-11-27"
>
  Card notes published in the November 28 Chronicle about the November 27 visit.
</ReleaseSection>
```

The LCS page places that section under the existing November 27 visit while its
source link still points to the November 28 Chronicle. Card snapshots keep the
Chronicle's date. Omit `lcsDate` for the original same-day behavior. Invalid or
nonliteral dates and `lcsDate` without `lcs` are errors. This prop only associates
content with an existing visit; it does not create or change database records.

## Static pages

`npm run new-page -- <slug> "Title"` takes positional arguments, with no prompts
or automatic validation. It writes app/<slug>/page.mdx, imports Hero and
buildPageMetadata, and includes title, description, canonical, and hero metadata.
It creates the page exclusively; an existing page is preserved and the command
exits with `Page already exists: app/<slug>/page.mdx`. Concurrent invocations for
the same slug permit only one creator.

Fill in description and hero alt text; maintain sequential headings, descriptive
links, unique metadata, and accessible components. Hero and metadata helpers are
[components/Hero.tsx](../components/Hero.tsx) and
[lib/page-metadata.ts](../lib/page-metadata.ts).

Put hero.jpg in public/images/source and run the output-folder optimizer from
[images](images.md). The script does not require a source/<slug> directory.
Processed source files are removed on success; keep originals elsewhere if needed.

Run validate-frontmatter, validate-seo, images:check, and lint:metadata separately
from the baseline in [validation](validation.md). The scaffold uses 1200x675;
validate-seo expects a hero ratio within 0.05 of 1.91. Supply an appropriately
sized actual hero and update its width/height rather than falsifying dimensions.
Dev startup does not automatically run these checks. Performance/accessibility
budgets in the [archived v2 proposal](archive/static-page-template-v2.md) remain
proposals, not enforced guarantees.

User previews are handled locally; agents must not start the dev server.

## Editorial callouts

Say **generate cipher says** to use the
[recap skill](../.agents/skills/cipher-says/SKILL.md). It edits the selected daily
Chronicle using the current conversation or a supplied topic; a requested
pasteable snippet skips file lookup. Persona and release overrides are honored;
the default release comes from a read-only production lookup. Separate topics
keep separate recaps, and unchanged reruns leave the source untouched. Routine
generation edits only the target MDX; normal delivery validation runs later.

These components are available in MDX without imports. All accept normal prose,
lists, links, emphasis, PersonTag, and an optional className.
CipherSays and LuluLearns are dateless. ScrollAmendment inherits the Chronicle's
frontmatter calendar date, including separately rendered sections; a nonblank
explicit date wins. Outside Chronicles, an omitted date leaves only the label.
Dates display as YYYY-MM-DD; no current-date fallback is used.
LuluLearns uses a soft pink surface with dark plum prose, links, and list markers;
its plum label and hovered links use white text.

```mdx
<LuluLearns>Small discoveries deserve a place to grow.</LuluLearns>

<CipherSays>Keep the shared behavior in one place.</CipherSays>

<ScrollAmendment>
  This note uses the Chronicle's frontmatter date.
</ScrollAmendment>

<ScrollAmendment date="2026-10-03">
  This correction has its own date.
</ScrollAmendment>
```

Say **Give me a tullyelly.com summary** to use the
[site summary skill](../.agents/skills/tullyelly-summary/SKILL.md). It connects
verified milestones across the site and automatically supplies a separate
CipherSays release section in today's Chronicle. Missing files produce pasteable
MDX; incomplete sources are labeled. See the [guide](tullyelly-summary.md).

## Tag destinations

Every tag reference uses the matching `dojo.tags.href`, regardless of `href_kind`.
Slugs are trimmed, lowercased, and whitespace becomes hyphens. A missing row or
null, empty, or whitespace-only href falls back to
`/shaolin/tags/${encodeURIComponent(normalizeTagSlug(tag))}`. Metadata with
`is_clickable=false` or `href_kind=none` renders a non-clickable label; it never
falls back. Authored `href` props and persona context cannot override this rule.
Display labels and Contentlayer inference remain independent of routing.

Use `PersonTag` for inferred tags and `TagLink tag="..."` for ordinary inline tag
references without adding inferred tags. Markdown links explicitly pointing to
Chronicle archives remain archive navigation, such as links to archive comments.
The tag directory links each tag name canonically and separately labels its
Chronicle archive. Snapshot rank numbers, dedicated ranking actions, canonical
metadata, and ordinary page navigation retain their purpose-specific URLs.

## Category count snapshots

`<CategorySnapshot category="basketball" />` uses the Chronicle's exact frontmatter date
and renders the linked category followed by its ordinal rank, trend emoji and
card count in parentheses. Category, clan and homie snapshots share this compact
summary. Missing comparison history uses the labeled 🆕 indicator; measured flat
trends use ↔️. Count-only snapshots omit the rank.
A missing measurement renders
a linked category label; it never substitutes a latest count. It does not infer
tags. See [category counts](card-category-counts.md) for the full example and setup.

For Jira context, isolated review branches and supplied-key Chronicle commits, follow
[the Jira workflow](jira-workflow.md). Read newly written skills directly in the
current session; discovery does not require restarting to follow instructions.

## Advisory Chronicle review

Run `npm run chronicle:check -- <slug|path|YYYY-MM-DD>` when checking a saved
Chronicle for omissions. Omit the target for today's Chicago date. The command
reports unused images in that post's folder, broken image references separately,
missing snapshot identities and checks that were unavailable. Intentional
omissions are allowed; warnings do not fail publication or change required
`chronicle:ready` behavior. Drafts can be reviewed. No source or asset is written.

For snapshots, run `npm run chronicle:check -- <target> --request`, then execute
the returned SELECT once through the read-only production connector using its
exact project, branch and database. Save `{ "payload": <returned payload> }` to a
temporary JSON file and run
`npm run chronicle:check -- <target> --response <temporary-file>`. Remove the
temporary response afterward. This reuses the daily generator's exact-day query,
production identity and source hash; it never opens a local database connection.
An empty day is reported separately from an unavailable comparison. Offline image
review still works without that response. Snapshot comparison checks all four
families against the actual CardAttack release/trade sections, ignoring code
examples and unrelated personas. A missing data dump leaves the expected entries
in the missing list. Ambiguous dates require an explicit path or slug.

## LEGO build logging

Use the [log-bricks skill](../.agents/skills/log-bricks/SKILL.md) for explicit
build logging and dated Bricks MDX. The [operation guide](log-bricks.md) separates
existing-schema direct persistence from Chronicle editing, pasteable recovery
and read-only previews. No photo inclusion or publication is automatic.

## Bricks build dates and advisory checks

A Bricks section normally joins the Chronicle's literal frontmatter date to an
existing build day. When James explicitly selects a later Chronicle for an earlier
build, use a literal `bricksDate="YYYY-MM-DD"` with the public set number:

```mdx
<ReleaseSection alterEgo="unclejimmy" bricks="21266" bricksDate="2025-11-03">
  Notes about the November 3 build, published in a later Chronicle.
</ReleaseSection>
```

The build feed groups this section under November 3 and retains the original
Chronicle date, source links, section ordinal/anchor and snapshot context.
Omit the override for same-day stories. Impossible, repeated, dynamic or orphan
`bricksDate` props are errors. The prop associates narrative with an existing day;
it never creates or changes database data.

`chronicle:check` now reports a separate `bricks` result. Its existing `--request`
SELECT batches all LEGO headers and build days for the selected Chronicle date
and its explicit Bricks dates, alongside the unchanged snapshot payload. Follow
the same verified read-only production `--response` workflow. The response binds
all saved Chronicle sources by digest; changes to any source require a new
request. Coverage includes local drafts and all matching posts, so a matching
section in another Chronicle satisfies the build day. It ignores fenced examples.

Findings include invalid/missing IDs, unknown headers, sections without build
days, build days without sections, conflicting explicit theme/tag evidence and
suspicious repeated IDs backed by another set's narrative/image evidence. Each
finding includes path, effective date, set number and a suggested review. Multiple
intentional same-set sections are valid. Evidence warnings are suggestions, never
automated corrections. `unavailable` means production coverage could not be
verified; `empty-day` means the verified query found no build days for the scope.
Offline parsing and image checks remain available. No new publication gate,
production write or dependency on the logging write path is introduced.

For optional per-photo alt text and captions, see the [carousel example](images.md#optional-carousel-descriptions). Folder-only galleries still work.

## Later experience sections

Use [experience capture](experience-capture.md) for a verified private selection. Generate with [the authoring helper](../scripts/experience-authoring.mjs) under Node with tsx. Pass independently read records through chooseSaved, using pending for no verified published story. Never accept visibility from dictation. A held or draft link is prepared. A fully published link requires verified source evidence. Keep stable UUIDs, authored dates and occurrence dates separate.

Pass the selected original records and the complete candidate list to draftPlan. Supply each target's source, parsed date and draft flag. Default output is copy-ready MDX and the source SHA-256. No draft gives a snippet only. For explicit insertion, repeat against freshly read sources with edit true and expectedHash from the preview. Apply only the returned append to the unchanged file under the checkout lock. Verify bytes and run chronicle:check. There is no automatic file write, commit or published status. Inspect any legacy match or edited marker manually. Do not rerun a save.

A literal experienceId on ReleaseSection identifies a saved occurrence. Preserve the usual persona, review object, LCS or Bricks identifiers and backdates. A SetCollector snapshot uses its measurement date. Keep prose and images authored separately. Use an explicit public projection without private notes. Validate marker, selected ID, rendered ordinal, exact anchor and published revision before registering a new association. Reverify after reordering. Unavailable evidence stays unverified. A failed edit leaves the saved fact untouched.

## Social previews

Use the route's resolved public title, description and canonical with
`buildMetadata` in `lib/seo/builders.ts`. Use `buildChronicleMetadata` for a
published Chronicle. Preserve intentional authored canonicals. List previews
take fixed copy only. Keep query, filter and return state in the UI and explicit
sharing controls.

For approved public art, pass `ogImage: approvedArtwork(src, alt)` from
`lib/seo/artwork.ts`. Select the logical `/images/optimus/...` path explicitly
and describe the art. The local manifest supplies dimensions for both disk and
remote images. Never infer permission from a hero, gallery or personal photo.
Do not use provider URLs, storage keys or signed URLs.

Without approved art, set `preview` to the public destination kind. The
1200 × 630 title card uses only that kind and a shortened public title.
The full title stays in metadata. Unsupported glyphs, missing labels and
render failures use the site image. For a missing, restricted or unlisted
destination return `genericPreview()` before passing any record data to a
builder. It takes no arguments, sets noindex and omits the destination URL.

[Local comparison](evidence/wu-1608.webp) shows the previous image on the
left and the new one on the right. Rows show a Chronicle, Homie, Clan, set,
filtered directory, synthetic search, missing page and long title.
[Fixture metadata](evidence/wu-1608.json) includes both networks. The missing
page used the inherited site image before the change. Collection values are
fixtures, not live rankings.
