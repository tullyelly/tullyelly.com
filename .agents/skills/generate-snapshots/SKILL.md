---
name: generate-snapshots
description: Generate daily Chronicle snapshot bullets from production homie, clan, category and set measurements when James says generate snapshots, optionally for an explicit date.
---

## Capability check

Reading this skill through GitHub does not supply a working tree, uncommitted
Chronicle or generator runtime. Without the owning checkout, hand off the exact
requested date/path and `node scripts/generate-snapshots.mjs --request YYYY-MM-DD`
to that session; identify any unpublished draft still needed. Do not substitute
main's content, invent a source hash or claim snapshots were applied. A missing
read-only production connection blocks data verification and application; use
[the shared handoff](../../../docs/skills.md#when-a-step-is-unavailable).
Continue the existing guarded sequence only with its actual capabilities.

Proceed immediately without a plan, preview or confirmation. Use the request's
calendar date in America/Chicago unless James supplies an explicit date.

1. Run from the repository root:
   `node scripts/generate-snapshots.mjs --request YYYY-MM-DD`.
   This selects the unique Chronicle by literal frontmatter date, including
   untracked drafts, before any database call. With zero matches, ask which MDX
   to use or whether to create one. With several matches, show the paths and ask
   which one. A selected path can be appended after the date. Do not create a
   Chronicle without James's instruction.
2. Read the returned JSON. Call the connected read-only Neon `run_sql` tool once
   with its exact `project_id`, `branch_id`, `database_name`, and `sql`; use
   `max_rows: 1`. The fixed target is production in project `rough-bush-94516855`,
   branch `br-withered-snow-aea0yck6`, database `tullyelly_db`. The SELECT returns
   one row with a `payload` object containing all four snapshot families, server
   branch/database identity, selected date, source hash, and the latest Scroll ID
   only when unlinked rows exist. Keep this structured result intact.
3. Write `{ "targetPath": <request targetPath>, "payload": <returned payload> }`
   as JSON to a temporary file using a structured file tool or safe serialization.
   Run `node scripts/generate-snapshots.mjs --apply <temporary-file>`, then remove
   only that temporary file. The helper checks production identity and unchanged
   Chronicle source, formats the MDX in memory and writes at most once. Return
   its one-line result naming the file and snapshot count, already-up-to-date
   state, or no-snapshots state.

Never use `.env.local`, local or inherited DATABASE_URL, development, a default
branch, or a saved response as a fallback. If the production connector is
unavailable, the read fails, or the response is missing/truncated, stop without
editing the Chronicle and report the failure. Do not retrieve credentials or
change environment files, connections, branches or roles. Database access stays
read-only. The transport through the existing connector replaces the former
local-connection invocation; production identity is verified even for empty days.

Snapshots use exact-day measurements, canonical slugs and recorded public trade
IDs as strings. Homie, clan and category source records currently have no trade
association and use the current-release section. Preserve authored content.
James reviews the saved MDX visually. Do not install dependencies, research the
repository, format other files, generate Contentlayer, run lint/typechecks/tests/
builds, start servers, preview in a browser, or invoke CI/CD during this daily
command. Normal delivery validation runs later.

For explicitly linked sources after migration 117 is verified on production, replace `--request` with `--linked`. Require authorized private read access. Keep the same target, hash and application sequence. Never infer sources or publish private lots. Report missing or conflicting evidence. Requests to associate a measurement use [link-card-snapshot](../link-card-snapshot/SKILL.md) separately and never run as part of generation.
