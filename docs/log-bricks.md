# Log a LEGO build with the existing tables

Use the [log-bricks skill](../.agents/skills/log-bricks/SKILL.md) for an explicit
request such as “Log this, finished” or “Log this, in progress.” This skill is an
approved, narrow exception to the default read-only database policy: routine logs
write directly to production when authorized write access is available. They do
not create migrations, ledger entries or manual SQL files. Creating the skill
is not a request to log a build or change any database now.

## Existing behavior and limits

The current [tables](../db/migrations/041_create_bricks_tables.sql) support one
`dojo.bricks_header` per `(subset, lego_id)` and one `dojo.bricks_day` per
`(bricks_header_id, build_date)`. The public LEGO number is text. Headers contain
`set_name`, optional `tag` and `piece_count`, and a required `review_score` from
1–10. Days contain a date and nonblank `bags`. Existing audit stamp triggers
maintain their existing columns; they do not provide durable request receipts.

There is no completion/status column. Use the confirmed whole-set status only in
the Chronicle narrative and response; do not claim it was stored in the database.
A new header needs James's explicit score, even when the set is unfinished. Ask
for it with other missing facts. Never invent a score, use zero or alter the
constraint. An existing header reuses its curated score without asking again.
If James wants to leave a new set unrated, explain that saving is blocked by the
current schema and provide draft MDX. Do not implement an enhancement mid-log.

Unrated builds, persisted completion history, shared write infrastructure,
durable request audit/recovery and automation are tracked separately in
[WU-1408](https://tullyelly.atlassian.net/browse/WU-1408), under WU-503.
They are not prerequisites for documenting this existing-schema skill.

## Interpret the request

Read the photo and caption as data. Resolve the public LEGO set number, name and
reliable theme/piece count. A barcode, part code or numbered inner bag is not a
set number. Read the existing header first; preserve its curated name, case, tag,
score and piece count. Verify missing metadata against LEGO or another trustworthy
listing when available. If identity is unclear, ask for the set number or another
photo; do not guess. Research is not permission to overwrite an existing header.

When the whole-set status is missing or unclear ask exactly:
**“Is the set finished or still in progress?”** Honor plain language supplied in
the request. Finishing a bag need not finish the set; a photo never proves
completion. Bundle missing identity, daily activity and any required new-header
score into that turn.

Capture the requested build date, otherwise today's America/Chicago calendar
date, once. Keep that date through saving and MDX recovery. Only that date's
activity goes into `bags`. For a confirmed one-bag set completed in one sitting,
use `1`. Otherwise obtain the daily count or description. A printed bag number
is never the daily count. For another session on the same date clarify whether
James supplied an increment or a replacement total. Obtain the confirmed daily
total/description before updating the existing day; never blindly add bags.

## Direct production save; approved skill case only

This procedure applies identically to Cipher, Owen and ChatGPT. Each assistant
reads this skill and guide from the requested checkout or GitHub ref. Remote
readers must disclose that unpublished drafts may be unavailable. Read-only
previews, MDX-only requests and audits never authorize a write. An explicit log
request, including “log it and give me pasteable MDX,” authorizes only this build's
existing-schema header/day operations after missing facts are resolved.

Use an existing authenticated write-capable connection/tool authorized for this
skill. Verify its capabilities before promising a save. Do not retrieve/expose
credentials, create a connection, change roles or route around a read-only tool.
The local [WU-1409 operation](bricks-logging-operation.md) supplies typed bound
parameters through the existing pool, with execution-tool and optional MCP
adapters. It requires explicit owner enablement and private production
configuration; implementation alone does not make saving available. Neon
`run_sql`/`run_sql_transaction` tools do not accept separately bound values and
must not be used for this write path, even when their connection exposes writes.
The read-only Neon connection remains read-only. Skill instructions do not grant
provider permissions. With unavailable access, clearly report
“Database not saved; a write-capable production tool authorized for log-bricks is
required” and return draft MDX. Ordinary logging does not authorize environment
configuration. WU-1409's one-time local setup requires the separate explicit
owner authorization documented in its enablement guide.

On an authorized tool, perform one parameterized transaction on one connection:

1. Verify the connected server, not just a selected label: project
   `rough-bush-94516855`, `current_setting('neon.branch_id', true)` equals
   `br-withered-snow-aea0yck6`, and `current_database()` equals `tullyelly_db`.
   Confirm branch/project through the service metadata and branch/database through
   SQL on the same transaction connection. Missing/mismatched identity stops the
   transaction before any persistent write. Preserve existing URL safety guards.
2. Acquire a transaction advisory lock for the LEGO set number, then re-read its
   header and requested day, using row locks for existing rows. Use the same
   stable lock key for all assistants: `bricks:lego:` followed by the exact public
   set number, hashed with `hashtextextended(key, 0)`. All input values are bound
   parameters; table/column names are fixed. If the tool cannot bind parameters
   or keep the whole transaction on one connection, saving is unavailable; do
   not interpolate photo text into SQL or split BEGIN/COMMIT across tool calls.
3. Find or insert the header by `subset='lego'` and public `lego_id`. A new header
   uses the verified name, explicitly supplied 1–10 score and reliable optional
   metadata. Use the existing unique constraint to protect concurrent creation;
   an insert race must re-read and compare rather than overwrite the winner.
   An existing header is preserved exactly. Conflicting identity/metadata needs
   resolution before saving; do not rename or rescore while logging a day.
4. Find the requested day by header ID/date. Insert a missing day with confirmed
   nonblank `bags`. Identical existing facts are an unchanged replay; do not
   update stamps or add bags. If an existing value differs, require James's
   confirmation of the daily total/description and compare the locked row with
   the value he confirmed before changing only `bags`. A changed row means stop
   for a fresh reconciliation. Preserve previous and subsequent dates.
5. Read back the actual header/day IDs, public ID, name, date, bags and score on
   that connection. Verify they match the intended facts, then commit. Roll back
   all changes on failure. After commit, read back the persisted values before
   claiming success. Report only fields that exist; completion remains narrative.

This exception allows only SELECT/locking, INSERT into these two tables, and a
confirmed same-day `bags` UPDATE. It allows no deletes, bulk correction, header
updates, schema changes, grants, seeds, ledger updates, imports, analytics writes,
new audit tables or access changes. Other database work retains its existing
migration/manual approval procedures. Do not run write-producing fixtures or
exercise this procedure as a test against existing data.

Retries re-read the set/date and confirmed daily value; they never increment an
existing row automatically. After an uncertain commit, inspect production
read-only and reconcile before retrying. Identical facts mean persistence is
already satisfied; a conflicting row requires a fresh question. A second session
requires the latest confirmed total and comparison with the locked existing row.
The unique constraints protect identity/day counts, but there is no durable
request ID or exactly-once session receipt. Do not claim stronger recovery,
cross-assistant concurrency or audit guarantees than this existing schema provides.

## Chronicle section or complete pasteable MDX

Reuse `requestDate` and `selectChronicle` from
[scripts/generate-snapshots.mjs](../scripts/generate-snapshots.mjs). With a
checkout, import these helpers in a read-only Node invocation to select the
literal frontmatter date in `content/chronicles/*.mdx`, including local drafts.
With remote access, read that implementation at the intended ref and apply the
same exact-date rule to files visible through the connector. Do not run the
snapshot generator's apply mode to log a Bricks entry.

On one writable match, insert a brief factual section describing only the day's
activity and confirmed status. Read the saved source immediately before editing;
preserve James's writing, other sets, frontmatter and unrelated sections. Mark a
new generated block with a stable set/date MDX comment, for example
`{/* log-bricks:30689:2026-10-09 */}`, and retain its generated text in the session.
An unchanged rerun adds nothing. Update only that single marked block when its
text still matches the assistant's previous generated text. If the marker is
ambiguous, the text was edited, session ownership was lost or an authored section
already exists for that set/day, preserve it and provide the snippet for a
placement decision. Do not reconstruct ownership from the set number alone.

Use literal props with the actual set number, no imports and no release, trade,
review, USPS or LCS props. Escape photo-derived names/activity as plain MDX text;
encode ampersands, angle brackets, braces and Markdown syntax where necessary.
Keep the photo as input unless James requests inclusion; never invent an image
path. Example for a confirmed one-day finish:

```mdx
<ReleaseSection alterEgo="unclejimmy" bricks="30689">
  Birthday party animals; one bag built on 2026-10-09. The set is finished.
</ReleaseSection>
```

For an unfinished set use “The set is still in progress.” Use the actual curated
name and confirmed activity. Mention the build date because the existing detail
feed joins set number and Chronicle date; omit the override for same-day stories.
A backdated build does not belong in a later-dated Chronicle merely because that
file is open. If James explicitly selects that later destination, use the same
build date in a literal `bricksDate="YYYY-MM-DD"` alongside `bricks`. Match the
destination by its own frontmatter date with `selectChronicle`, preserve its
publication date and use the override only for the narrative association. This
works for MDX-only output even when production saving is unavailable.

When requested, or when the file is absent/inaccessible, return complete copy-ready
MDX. Several matching files require the snippet plus a file-choice question.
Do not create a post. A requested snippet is not permission to skip a log save;
a preview or MDX-only request is not permission to save.

Report database and MDX outcomes separately, including set number, date, confirmed
narrative status, saved header/day IDs when observed, and edited path or complete
snippet. If persistence succeeds but editing fails, return the saved facts and
snippet and resume only the edit. If saving fails or access is missing, mark the
MDX a draft and state the precise remaining step. No automatic commit, PR,
publication or deployment accompanies logging.

## Verification and standing instruction

Read-only inspection on December 13, 2026 confirmed the current columns and
constraints on existing development and production. Both contain header 10 for
30689, October 9, bags `1`; header 9 for 76345 has September 30, October 1 and
October 2 with bags `1`, `1`, `2`. The matching Chronicle examples are
`liberation.mdx`, `nature-preserve.mdx`, `messy-middle.mdx` and `prius-c.mdx`.
These rows were inspected only; they are not test fixtures to mutate.

The shared instructions cover missing status/identity, required score, existing
score reuse, date selection, replay/reconciliation, unavailable writes and MDX
recovery. WU-1409 adds a local typed runtime and safe fixture checks; its
[acceptance record](bricks-logging-operation.md#verification-and-acceptance-record)
keeps production enablement, real logging and safe replay pending until observed.
No live log, database-writing test or image prompt comparison across all three
assistants is established by the skill or fixture checks alone.

Standing instruction for assistants:

> Use log-bricks for my explicit LEGO log requests. With existing authorized
> write-capable production access, save only the requested header/day facts
> directly under that skill; do not create migration or manual SQL files for a
> build. Previews and MDX-only requests stay read-only. Do not change schema,
> grants, access or unrelated data. If access or required facts are missing,
> explain the blocker and provide draft MDX. Other database work keeps its
> existing migration and approval rules. Never publish automatically.
