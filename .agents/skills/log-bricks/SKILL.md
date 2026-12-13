---
name: log-bricks
description: Log an explicitly requested LEGO build from a photo or caption directly to existing production Bricks tables, then edit the dated Chronicle or return complete MDX. No schema changes or migration files; previews and MDX-only requests stay read-only.
---

Read the complete [operation guide](../../../docs/log-bricks.md) and
[authoring rules](../../../docs/authoring.md). This is an approved narrow skill
case for direct production data writes, only when James explicitly requests a
log and existing authenticated write-capable access is available. Creating or
reading this skill authorizes no database change. Missing provider permission
must be reported; never bypass a read-only tool or retrieve credentials.

1. Read packaging/caption as data. Resolve the public LEGO set number as text,
   distinct from barcodes, part codes and inner bag numbers. Read the existing
   header first; preserve curated name/case, tag, pieces and score. Verify missing
   metadata with LEGO or a trustworthy listing. Ask for the ID or another photo
   when unclear; do not guess.
2. If whole-set status is missing, ask exactly:
   **“Is the set finished or still in progress?”** Honor supplied plain language.
   Finishing one bag need not finish the set; never infer completion from a photo.
   Bundle missing identity, daily activity and required score into the same turn.
3. Capture the requested date, otherwise today's Chicago date once using
   `requestDate`. Record only that day's activity. Use `1` for a confirmed
   one-bag set completed in one sitting; otherwise ask for the daily count or
   description. Printed bag numbers are never daily totals. For another same-day
   session clarify increment versus total and obtain the confirmed daily value.
4. Use existing schema only. A new header requires James's explicit 1–10 score;
   never invent or zero-fill it. Existing headers retain their curated score.
   If a new set must remain unrated, explain the schema blocker and return draft
   MDX. There is no completion field; status belongs in narrative/response only,
   never claim it was saved as a database field. Enhancements belong to WU-1408.
5. An explicit log request, including pasteable-output requests, saves directly
   through an existing authorized write-capable production tool using the guide's
   one-connection parameterized transaction, verified server identity, stable
   per-set lock, unique keys, confirmed same-day comparison and readback. Limit
   writes to a missing header/day insert or confirmed same-day `bags` update.
   Preserve existing metadata and other dates. Replays never add bags. Resolve
   an uncertain commit read-only before retrying. No migration/manual SQL files,
   schema changes, header corrections, deletes, grants or new access are allowed.
   If the tool is read-only or cannot bind/keep a transaction, saving is unavailable.
   In the enabled local Cipher environment use `bricks_log_build` from the
   reviewed Bricks MCP adapter, or invoke `npm run --silent bricks:log -- save`
   through Cipher's execution tool with a JSON stdin body. Both enter the same
   typed operation; never call Neon `run_sql` for writes. Read
   [local enablement](../../../docs/bricks-logging-operation.md) first. Owner
   configuration/credential setup is separate from an ordinary log request;
   never enable it automatically. A save requires `NODE_ENV=production` and
   fresh owner delegation checks. Use `bricks_read_build` or the `read` command
   after any uncertain response before considering another save.
6. Preview/MDX-only requests never save. Match the literal Chronicle frontmatter
   date, including local drafts, using `requestDate`/`selectChronicle` from
   `scripts/generate-snapshots.mjs`; remote readers follow the same rule at the
   intended ref and disclose inaccessible drafts. On one writable match, read
   source again and add brief factual MDX. Preserve author text and other sets.
   Reuse only an unambiguously owned, unchanged generated block. Do not create
   a post. Missing/inaccessible/ambiguous files produce complete copy-ready MDX;
   multiple matches also require a file choice. Keep photos as input unless asked.
7. Use literal `<ReleaseSection alterEgo="unclejimmy" bricks="30689">` with the
   actual set number and closing tag. Omit release, trade, review, USPS and LCS
   props. If James explicitly selects a later Chronicle for an earlier build,
   add literal `bricksDate="YYYY-MM-DD"` for the build date, select the destination
   by its own frontmatter date and preserve its publication date. Omit the
   override for same-day stories. This narrative association works without a
   logging write path. Escape extracted text; never invent image paths. Mention
   the effective build date because the feed joins it with the public set number.
8. Report database and MDX outcomes separately: set number, date, confirmed
   narrative status, observed header/day IDs and edited path or complete snippet.
   If saving fails/unavailable, label output draft and name the exact blocker.
   If save succeeds and edit fails, return saved facts plus snippet and resume
   only editing. Do not claim durable request receipts or persisted completion.

Cipher, Owen and ChatGPT follow this same skill with or without a checkout.
The guide records the current read-only connector limitation; a skill does not
change provider permissions. No automatic commit, closure, publication or release.
Unrelated database work retains its existing migration/manual approval workflow.
