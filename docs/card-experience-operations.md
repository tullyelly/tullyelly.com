# CardAttack capture preparation

WU-1635 depends on the [schema](experience-schema.md) and [shared workflow](experience-capture.md). These are private staging operations. No production reader switches to a private table. No new runtime principal can save. Existing membership and Bricks installations are unchanged.

## Owner handoff

Use the [manual procedure](manual-migrations.md). In the existing development connection run each canonical file, then its ledger only after success. Stop on either failure. Roll back a failed transaction. Never replay a successful migration for a ledger issue. Verify development before separately approving the equivalent production sequence.

| Story   | Canonical file                           | Ledger file                            | Expected new state                                            |
| ------- | ---------------------------------------- | -------------------------------------- | ------------------------------------------------------------- |
| WU-1651 | `db/migrations/114_xp_lcs_save_v1.sql`   | `db/operations/114_record_applied.sql` | One owner reviewer, five shop criteria, visit reports         |
| WU-1652 | `db/migrations/115_xp_trade_save_v1.sql` | `db/operations/115_record_applied.sql` | Processing history separate from milestones                   |
| WU-1653 | `db/migrations/116_xp_sets_save_v1.sql`  | `db/operations/116_record_applied.sql` | Dated set changes with optional opinions                      |
| WU-1654 | `db/migrations/117_xp_link_save_v1.sql`  | `db/operations/117_record_applied.sql` | External lots and partial quantities on confirmed allocations |

Each migration requires the preceding ledger digest and the correct owner and branch. Expect an empty receipt table, one fixed invoker function with PUBLIC execute revoked and no new runtime grants per pair. The ledger checks the function body, search path, owner and ACL. SQL is prepared only. The four operations are unavailable through the host. Do not use the database owner as an application login.

## Evidence and interpretation

On December 30, 2026 both Neon targets had 113 recorded, 25 visits, 300 trade milestones, 1,247 set snapshots and no acquisition lots. Neither had an owner reviewer or LCS criteria. Two December 29 visits resolve separately to three-stars and great-lakes. A mention in another story supplies no visit. Keep the original event UUID and visit date on later drafts. A poor dig at Cardboard Legacy can coexist with an excellent experience. Keep an omitted answer absent. Read each category from the newest dated observation at the exact shop. Older uncredited ratings stay undated.

The [trade audit](../db/diagnostics/card-trade-dates.sql) returned 33 distinct measurement and date pairs across 18 trades on each target. These have explicit snapshot trade IDs. They support related progress, never another package or a count split. Trade 899599 has one May 13, 2026 receipt. The literal sections in imagine, texas-forever-again and wuthering-heights cover May 13, 14 and 16. The Nolan Ryan paragraph within 1023631 in imagine links back to 899599. Keep its primary trade. Public timeline evidence comes from the existing snapshot table and published sections. Private processing requires an authorized loader at cutover.

Read-only PostgreSQL plans for the distinct dates of 899599 returned May 13, 14 and 16 on both branches. A warm sample on December 30 used 34 shared buffer hits through the header view and two directly from set_collector_snapshot. Execution times were 0.246 versus 0.078 ms in development and 0.258 versus 0.082 ms in production. These single samples exclude network time. All roles able to select the trade table had snapshot read access on both targets. The date projection uses a bound text ID, including pif1 through pif5, and avoids the header join.

Resolve the existing set slug and exact edition before reading the latest balance through the measurement date. Confirm both snapshot ID and owned count. Same-day changes preserve the original row, public trade ID and photos. A new date creates a new row. A linked same-day correction stops for allocation reconciliation. Refresh later balances and links before any historical correction. Avoid summing a balance across sources.

Use the [private source history](../db/diagnostics/card-source-history.sql) after 117 in either direction. Group by family and snapshot before showing the single balance. Quantities apply to the measured increase. An unknown split stays null. Five from a shop and three from a trade account for eight of a daily increase of eight. A card can count in several dimensions. A batch without sorting confirmation uses the measurement date as its grouping key only. Confirmed gifts, orders and private sources stay private. With no MDX, stop after the receipt. Later `--linked` generation uses approved public references only.

## Proof still required

Run the four offline helper checks using the adjacent assertion files and metadata. They cannot establish execution or live authorization. Before WU-1638 enrollment, follow [operation onboarding](automation/adding-an-operation.md) separately per operation. Pin the actual target, immutable operation, role policy and definer dependencies. The current invoker routines are staged without login grants. A separately reviewed least-privilege boundary, independent read APIs, protected host registration, revocation tests and owner-operated development proof are outstanding. Never grant the automation login direct domain writes. Validate same-ID recovery, conflicting retry, concurrent stale counts, changed permissions and exact fact readback. Check the installed writers before and after. Refresh the full guarded schema diff against the live release baseline before publication.

Remaining adoption work includes creation of new shop or trade identities, owner-reviewed changes to existing source allocations, complete collection page integration and production acceptance. No runtime installation, credential setup, write-producing fixture, deployment or public visibility change is part of this handoff.

For page adoption, pass only authorized, confirmed, public measurement and source pairs to [cardHistory and CardSources](../components/experiences/CardSources.tsx) on the server. Use canonical slugs and IDs from the owning tables and the batch UUID as the association key. Render the result in the shared detail slot for a shop, trade, Homie, Clan, category or set. Public links point to the existing routes. Show full balances once even in a filtered source view. Never publish the private diagnostic output directly.

## Grouped writer hold

Use the [grouped pilot procedure](experience-rehearsal.md) for “show writer health”, “prepare renewals due within 30 days” and “disable LCS”. Keep standalone LCS enrollment paused. LCS and USPS share one Experiences enrollment per environment with separate approvals. Both remain disabled and unsaved. Never request standalone credentials. Preserve installed Bricks and CardAttack access.
