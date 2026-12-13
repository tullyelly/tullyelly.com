# On-demand tullyelly.com summary

The [shared skill](../.agents/skills/tullyelly-summary/SKILL.md) serves ChatGPT,
Owen and Cipher. No saved baseline or threshold is needed. Every run checks its
available GitHub, Jira, Neon, Vercel and relevant linked-document capabilities.
Only public, project-specific facts belong in the recap. Credentials, partner
identities, private tickets, operational details and unavailable-source diagnostics
stay in chat. An explicit public TCDb trade ID or public Chronicle link can connect
a story; private evidence never becomes a public link by default.

## Inputs and coverage

Capture `requestDate()` once in America/Chicago. Default period is all time through
that day; accept inclusive Chicago dates, a milestone focus, or since-release.
Resolve since-release against the actual release windows in
`lib/shaolin-release-detail.ts`; do not infer a boundary from ID ordering.
Report the observation instant and inclusive period. Today's figures are partial
through that instant. Inventory is as observed, with recorded measurement dates;
a historical cutoff cannot reconstruct deleted headers or past header metadata.
Say when event history, authorship, or crossing dates are unavailable.

For each source retain source/ref or identity, observation time, period, rows,
pagination cursor and completeness. Exhaust every page. A capped search, missing
history, inaccessible source or shallow clone yields a partial result, never zero.
Use batched independent reads. `allPages` accepts adapters returning
`{rows,next,truncated,unavailable}` and detects repeated cursors. Inspect underlying
API totals and next links; an adapter must not silently drop them.

## Writing

`node scripts/tullyelly-summary.mjs THROUGH [FROM]` parses all current saved
Chronicles, including untracked drafts, without evaluating MDX. Name this source
as the working tree at HEAD plus saved changes; it is not deployed publication.
For a named Git ref, retrieve every Chronicle blob at that SHA and pass
`{slug,source}` entries to `writing`. GitHub-only readers enumerate the ref's
complete tree and retrieve the same blobs. If they cannot run the helper, report
only individually verified facts; do not estimate a word total from excerpts.

Publication follows `lib/blog.ts`: truthy draft is excluded, posts count once by
slug across personas. The selected reporting dates additionally bound inclusion.
Unicode letter/number runs count as words; internal apostrophes stay in a word.
Only parsed text nodes count, including text inside components. Frontmatter,
props, import/expressions, markup, code, URLs and snapshot component data do not.
Cipher Says words are a subset, not an additional total. Generated summary
sections carry an MDX comment `tullyelly-summary:KEY` and are excluded entirely
so reruns cannot inflate their own evidence. Photos count Markdown images,
Image and carousel references, not carousel slides; label that unit. The helper
also exposes daily totals, longest consecutive calendar-day streak, tags and
release sections. Inspect asset manifests separately for unique physical photos.
Use `lib/music/crates.ts` and `lib/alterEgo.ts` for supported music appearances;
count appearances separately from unique tracks and library inventory.

## Production reads

Use only the snapshot helper's `PRODUCTION` identity through the connected
read-only Neon tool. Verify server `neon.branch_id` and database on returned
results, reject truncation, and use the Cipher Says `RELEASE_SQL` lookup for the
current release, including chat-only output. Never use local connection strings.
`verifiedRelease` validates `{rows,truncated}` with the release column named `id`.
A failed lookup leaves files untouched and reports the gap in chat.

The following reusable SELECT binds `$1` to the inclusive reporting cutoff and
`$2` to the inclusive start date; replace them only with validated ISO dates.
Headers are inventory existing at cutoff, independent of the selected start;
measurements use latest date then snapshot ID, as in `lib/set-collector-db.ts`.
Separate local header IDs even when their TCDb set URLs match.

```sql
WITH headers AS (
 SELECT DISTINCT ON (set_collector_header_id) *
 FROM dojo.v_set_collector_header_snapshot
 WHERE (header_created_at AT TIME ZONE 'America/Chicago')::date <= $1::date
 ORDER BY set_collector_header_id, snapshot_date DESC NULLS LAST,
          set_collector_snapshot_id DESC NULLS LAST
), latest AS (
 SELECT DISTINCT ON (set_collector_header_id) *
 FROM dojo.v_set_collector_header_snapshot
 WHERE snapshot_date <= $1::date AND set_collector_snapshot_id IS NOT NULL
 ORDER BY set_collector_header_id,snapshot_date DESC,set_collector_snapshot_id DESC
)
SELECT current_setting('neon.branch_id',true) AS branch_id,
 current_database() AS database,
 (SELECT count(*) FROM headers) AS headers,
 (SELECT count(DISTINCT set_slug) FROM headers) AS unique_slugs,
 (SELECT max(set_collector_header_id) FROM headers) AS highest_id,
 count(l.set_collector_header_id) AS measured,
 count(*) FILTER (WHERE l.cards_owned=l.total_cards) AS complete,
 count(*) FILTER (WHERE l.total_cards-l.cards_owned=1) AS one_short,
 count(*) FILTER (WHERE l.set_collector_header_id IS NULL) AS unmeasured,
 min(l.snapshot_date) AS earliest_measurement,max(l.snapshot_date) AS latest_measurement
FROM headers h LEFT JOIN latest l USING(set_collector_header_id)
```

Do not add historical snapshots or overlapping sets into a unique-card total.
Next milestone gap uses header count, never highest ID. Claims about when a
threshold was crossed require dated creation/history evidence.

Read `dojo.v_shaolin_site_activity` for dated events in the inclusive range;
deduplicate event identities by type/subtype/source ID/date; keep repeated
visits on different days. Label distinct destinations separately from event counts. Group visits, reviews, USPS stops, builds
and trades separately. For trades join actual `trade_id`, not internal ID or
same-day proximity, and count distinct trade IDs and partners. Sum sent/received
only after verifying one row per trade; never expose partner identities. Inventory
and dated activity are separate scorecard rows. Compare earliest/latest category,
homie and clan measurements in range, with exact dates; missing comparison
history means no claimed rank gain. For a promising connection fetch underlying
rows, the Chronicle source and actual trade association before telling it.

## Work, shipping and readers

Read full main history at a verified SHA (`git rev-list --count SHA`, after
`git rev-parse --is-shallow-repository` is false), with inclusive Chicago timestamp
boundaries for a range. Count each reachable SHA once; report merge commits and
bot commits separately using verified account metadata. Commit author names alone
do not identify personal writing. GitHub-only path paginates commits at the SHA
and PRs through the final page; filter PRs on actual merged_at, base main and range.
A search total at its cap is not a verified total.

Jira: paginate created WU issues and status history candidates, unique by key;
include issue-type breakdown. Resolve status categories from live metadata.
Use complete transition history for completion events, preserving reopen/reclose
history. Distinguish unique issues ever completed in range from currently Done
and never count a reopened issue twice. `completedIssues` handles normalized
Chicago transition dates and flags missing history. An old To Do ticket may
coexist with a verified shipped feature; never infer closure from a commit.

Scroll inventory, merged PRs and successful Vercel production deployments are
three distinct units. Verify deployment target, success and actual deployment
time with full pagination; exclude previews. Do not call a Scroll shipped solely
because a row exists. Link features to actual WU keys, SHA, release ID or slug.

Traffic follows `lib/analytics-archive/public.ts`: only public allowlisted
Chronicle paths, `/shaolin` and `/stats`, verified `complete`/`zero` days and
closed UTC days. Preserve explicit UTC start/end and verified versus expected
calendar-day coverage. Sum pageviews only from those rows, choose a standout
published Chronicle, and never sum daily visitors as unique people. Do not add
Vercel live totals to archived views. Missing archive rows mean unavailable
coverage, not zero readership. Do not initiate collection to fill gaps.

## Output and placement

Lead with a verified milestone and short connected story, followed by a compact
scorecard, at most three discoveries, and a supported next milestone with gap.
State period, cutoff and meaningful coverage gaps in public-safe language.
Keep a private evidence checklist in chat. Partial reports retain supported rows
and name what is unavailable; finish them later by re-reading only missing or
changed sources at a consistent cutoff. Do not silently combine different cutoffs.

Generate `recapKey({from,through},focus)` from stable period/focus inputs; use the
same focus string for an unchanged rerun. Build public MDX with `renderSection`
using a freshly verified literal release ID. No dynamic props or date prop.
`placeRecap` reuses `selectChronicle` for today's literal frontmatter date, not the
historical reporting end. It appends an independent section even for an existing
same-persona/release recap, or refreshes only the matching comment key. Unchanged
MDX causes no write. Re-read before writing, reconcile concurrent changes, and
write the selected file at most once. Run the release lookup before placement and pass its `{rows,truncated}` as
`releaseResponse`; placement rejects missing identity and a mismatched literal ID.

No match: immediately return the identical complete MDX, no new file or question.
Unavailable checkout: return it in chat and state access is unavailable. Multiple
matches: return it in chat and ask which file before any edit. Failed release
lookup: report the gap, no invented ID or incomplete snippet. Do not alter other
recaps, frontmatter, prose, photos or snapshots.

A summary run permits only that targeted Chronicle write. No service/database
writes, tracking, dashboards, scheduled tasks, commits, publishing or deployment.
Implementation/delivery validation is separate from invoking this skill.

## Offline acceptance and examples

Run `node --test tests/tullyelly-summary.test.mjs`. The December 12 fixture
has 978 headers/slugs, highest ID 1,000, 974 measured, 59 complete, 12 one short,
and four unmeasured; 22 headers remain. Shared TCDb IDs do not merge local sets.
The real-story check must independently verify set 1's March 29 133/147 and
April 29 147/147, trade 1017857, `mumia-abu-jamal`, and WU-1154's actual status.
Never turn these fixture values into live defaults.

Example report shapes, with fixture values only:

- All time through December 12: “978 sets recorded; 22 to reach 1,000. Of 974
  measured sets, 59 are complete and 12 are one card away.” Follow with verified
  writing, activity, work, deployments and archived-view rows, or explicit gaps.
- March 29 through April 29: “Courtside Draft Pix moved from 133/147 to complete;
  trade 1017857 and April 29's Chronicle connect the finish.” Inventory remains
  an as-of figure; period activity is counted separately.
- “I hit 1,000 sets”: “The highest ID is 1,000; there are 978 actual headers.
  The next count milestone is 22 headers away.” Verify current values first.

Each shape uses the same ReleaseSection renderer and today's destination.
