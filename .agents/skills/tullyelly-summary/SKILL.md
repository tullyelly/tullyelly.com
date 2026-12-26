---
name: tullyelly-summary
description: Give an on-demand tullyelly.com summary connecting verified writing, collecting, site activity, work, shipping and readers; place a public recap in today's Chronicle or return ready-to-paste MDX.
---

Use for “Give me a tullyelly.com summary”, a date range, since-release recap or
milestone focus. The same procedure serves ChatGPT, Owen and Cipher. Read the
[owning guide](../../../docs/tullyelly-summary.md) and
[Cipher Says](../cipher-says/SKILL.md) before running.

1. Capture the Chicago request date once with the snapshot helper's `requestDate`.
   Default to all time through now; a historical period changes the figures,
   never today's destination. State cutoff and source coverage.
2. Check available connected sources each run. Batch read-only production reads,
   parse published Chronicle prose without executing MDX at a named ref, paginate
   GitHub/Jira fully and inspect relevant linked project sources. Use the guide's
   helper/queries and site definitions. Missing access/history produces a labeled
   partial report, never guessed totals or false zeros. GitHub-only readers use
   the complete named-ref blobs and live services; report unavailable computation.
3. Connect actual slugs, trades, release IDs, WU keys and SHAs. Lead with a verified
   milestone, short story, compact scorecard and up to three discoveries; include
   a supported next milestone/gap. Distinguish inventory, dated measurements,
   personal activity, project totals, automation and uncertain authorship.
4. Verify current production identity and one nonblank release ID with Cipher
   Says' `PRODUCTION` and `RELEASE_SQL`, for file and chat paths alike. Failure
   stops generation and leaves files untouched. Never reuse an old section's ID.
5. Use the helper's stable period/focus key and renderer: literal
   `alterEgo="tullyelly"`, current `releaseId`, dateless `CipherSays`. Keep private
   evidence and operational details in chat. Reuse `selectChronicle` against all
   current saved drafts. One match: append a separate recap automatically;
   unchanged repeat: no write; changed facts: refresh only that recap. Preserve
   all other content, re-read before saving and write at most once.
6. No matching file: return complete MDX immediately; do not create a file or ask
   for a destination. Unavailable checkout: return the same MDX and disclose the
   access gap. Multiple matches: return MDX and ask which file before editing.
   Confirm edited path/release ID, or give a short partial-source handoff.

Generated recap sections are excluded from their own word counts. No threshold,
saved prior report or separate “generate cipher says” request is required. The
only permitted summary-run write is the target Chronicle. No external writes,
collection, commits, publishing or deployment. James owns acceptance.
