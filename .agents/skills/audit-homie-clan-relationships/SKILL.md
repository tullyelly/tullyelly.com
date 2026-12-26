---
name: audit-homie-clan-relationships
description: Audit CardAttack homie and clan identities and evidenced sports/comic memberships; preview by default and apply only explicitly requested eligible additions through the owner-activated protected runner.
---

Production activation and the Webber/Kings save/readback/replay are owner-authorized
and verified; see [acceptance evidence](../../../docs/evidence/wu-1469-cardattack-acceptance.json).
This standing permission covers only explicit named update requests through the
protected CardAttack runner. Fresh readiness/research still apply; plain audits
remain read-only and finite enrollment is not automatically renewed.

## Capability check

GitHub guidance and supplied inventories permit a labelled partial/offline
review. A current audit needs authorized read-only access to both targets,
current evidence and a runtime for the existing helper. Missing one target or
research coverage cannot produce a clean audit. Hand off the exact inventory,
subject, source/ref and remaining helper/research step using
[the shared handoff](../../../docs/skills.md#when-a-step-is-unavailable).
Never fetch credentials, create connections or execute repair SQL to fill a gap.

Use for “Audit the clans and homies” (read-only) and “Audit the clans and homies
and update production” (eligible additions only after approved activation).
Read the complete [protected operation guide](../../../docs/cardattack-membership-operation.md)
and [shared operation conventions](../../../docs/automation/adding-an-operation.md).
No new skill or generic SQL endpoint is needed. Default to all
named homies and clans, including zero-card subjects; optional exact current slugs
restrict findings. Read AGENTS.md, latest WU-1261 comments and implementation,
[prior reconciliation](../../../docs/homie-clan-reconciliation.md),
[playing-career rules](../../../docs/player-clan-membership-backfill.md) and
[graph semantics](../../../docs/tag-relationships-view.md). Main can lag local work.

1. Discover authorized existing targets and inspect live definitions read-only.
   Run [inventory.sql](inventory.sql) separately on development and production;
   save each returned `inventory` object as temporary JSON; verify branch/database
   identity and observation time. A plain audit never invokes a write. No migration runners,
   imports, credentials, environment/branch changes or live write tests.
2. Run `node scripts/audit-homie-clan-relationships.mjs INVENTORY REVIEWED`.
   REVIEWED follows [the sports and comics evidence](../../../db/audits/2026-11-29-reviewed-memberships.json).
   Optional `--homie CURRENT_SLUG` and `--clan CURRENT_SLUG` filter findings;
   discovery totals remain global. Refresh evidence and current assignments;
   dated review files are not proof of present database state.
3. Review missing/mismatched endpoints, metadata, conflicting ownership and
   stranded direct edges. Report placeholders, unassigned/duplicate identities
   and confirmed non-athletes separately; fictional homies remain eligible for
   evidenced comic team memberships. No card-count exclusion or invented
   identity. Former-slug ownership requires recorded homie ownership or an
   explicit reviewed migration seed with unique current identity and no conflict;
   similar names alone are insufficient. Unowned legacy tags need investigation.
4. Research plausible missing/questionable memberships using official team,
   league and university records. Keep URL, reviewed date, professional/college
   scope and playing participation. Former teams and supported franchise
   predecessors count; draft rights, coaching and unplayed signings do not.
   For comic homies such as Captain America and clans such as the Avengers,
   use publisher character/team histories or published issue evidence of actual
   membership. Record `basis: fictional_team_member`, `scope: comics`,
   `continuity` and `characterIdentity` alongside URL/date and participation.
   Distinguish Steve Rogers from other Captains, Peter Parker from other
   Spider-Men, and comics from screen adaptations. A crossover, shared publisher,
   ally or actor is insufficient. Record an evidenced Avengers unit explicitly
   when it supports the Avengers clan, such as Deadpool's Unity Squad membership.
   Keep sports `played_for` scope college/professional; never label comics as
   playing careers or infer all Marvel characters belong to the Avengers.
   Empty clans alone are not errors. View paths are not duplicate stored edges;
   do not sum overlapping relationships into unique card ownership.
5. Report exact IDs/current slugs, target/time, verified discrepancies, decisions,
   exclusions and research coverage. Incomplete research/access is never a clean
   audit. Preserve custom slugs/labels, metadata and historical memberships.
   Keep family cal/the-lazer and g-league distinct from athletes eldrid/lazer-face.
   Confirm 098 installed state; reuse its synchronization behavior. No competing
   trigger, undecided alias/motivation model, UI or snapshot/ranking changes.
6. For an explicit production update, first establish owner-approved CardAttack
   setup/activation and fresh protected readiness for production, not development.
   Preserve Bricks' separate identity, secret, permissions and authorization.
   Refresh official evidence for each proposed addition; run the same helper with
   `--plan`. Its bounded batches contain only eligible missing direct memberships;
   hold missing/legacy/ambiguous identities, stale or unsupported evidence and all
   edits/deletions. If no eligible batch remains, report the read-only no-op.
   Save only through `npm run --silent cardattack:memberships -- save` with typed
   JSON on stdin, keeping each exact stable request ID/payload for recovery/replay.
   Never use Neon SQL writes, an admin/application pool, source quoting or a
   credential/environment override. The runtime rechecks identities, CardAttack
   roles, provenance shape and current guards inside the transaction; only the
   reviewer establishes that the external source actually supports membership.
   Verify stored pairs independently, read the durable receipt, rerun comparison
   and summarize additions/evidence, existing links, held reasons and coverage.
   On partial/unverified results, retain already verified receipts; never blindly
   resubmit, change IDs or use generic SQL. A complete authorized update needs no
   extra technical approval or per-run DataGrip step. Plain audits and previews
   remain read-only even when the writer is activated.
7. Structural/access changes and held repairs use the database-migrations skill and
   [two-file procedure](../../../docs/manual-migrations.md): next free numbered
   transactional migration, then separate ledger only after success.
   Reuse requested prepared files only after history and effect checks in both
   targets establish they are unapplied; regenerate the ledger after changes.
   Embed fresh endpoint/history/effect/preservation checks, retain evidence/custom metadata,
   reject drift and make reruns safe. No empty migrations or uncertain deletions.
   James executes development then approved production. Reaudit independently;
   present direct edges must no longer be proposed. Prepared is not applied.

The helper remains offline. It compares structure and reviewed positive pairs; it
cannot establish exhaustive careers or resolve ambiguous people. No scheduled
service, unsolicited/background writes or automatic deployment. Private credentials,
manual setup SQL and production activation require James; this skill grants none.
See the
[initial audit](../../../docs/homie-clan-audit-2026-11-15.md) for coverage and limitations.
