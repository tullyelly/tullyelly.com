# WU-1662 | Rehearsal decision log

**Hold live rehearsal and cutover.** December 30, 2026. WU-1661 exploratory work is in 2af4713a. James reported running 123 in both databases. No SQL handoff, enrollment, production test or deployment is requested here.

## Read-only evidence

Both Neon branches in rough-bush-94516855 were ready. Development br-crimson-fog-ae22ws22 is a child of production br-withered-snow-aea0yck6. Both reported tullyelly_db. 123 matched checksum 0748ab932164276076bf0b588e814c8adfeabbbbb372392ab807e16f556c8d3b and its reviewed CRLF body, one production criterion, zero listen receipts and zero listens.

Run `node scripts/experience-readiness.mjs` from repository root to emit a SELECT. It never connects. Check the returned branch independently. The statement checks canonical, ledger and assertion file hashes offline and compares the recorded canonical checksum, exact routine body, invoker mode, owner, execution path and direct grants at query time. Each array represents ledger match, routine match and receipt count. On both targets all ten returned [true, true, 0] and unexpected_relations was zero. This is a pre-enrollment baseline. A later authorized receipt is evidence to reconcile, never a reason to clear data. The first 27 [comparison queries](../db/diagnostics/experiences/reconcile.sql) reported zero differences on each target and the independent daily grouping also matched. These were separate snapshots. Recheck under a consistent snapshot at the fence.

The existing Bricks and membership control rows on **development fail branch binding**. Both report read and write enabled, one unexpired enabled client each, one Bricks receipt and thirteen membership receipts. Only production-named runtime roles are present for these two operations. Production shows the same counts and its branch bindings match. Do not run either production operation against development. Do not repoint, rename or reuse these identities. Preserve the legacy controls and receipts. Rehearse new operations only through separately reviewed development-bound enrollment. Never infer readiness from copied rows.

Neon reported 86,400 seconds of project history retention. This is a configured 24-hour window. Exact earliest and latest restorable positions, independent backup coverage and actual recovery time were not verified. No restore was performed. Before release record current coverage, the last safe point, accepted limitations and who can initiate recovery. No automatic restore or mandatory new environment.

## Evidence by operation

All rows have a typed adapter and a private database function in both environments. The two installed profile types in source remain Bricks and CardAttack membership only. A candidate function is insufficient for a protected host installation. The columns below apply only to successors. Dashes mean no verified proof in either environment. Test means a live owner-operated test.

| Migration and operation        | Disabled host installed | Owner enabled | Test | Active | Accepted | Distinguishing rehearsal case                        |
| ------------------------------ | ----------------------- | ------------- | ---- | ------ | -------- | ---------------------------------------------------- |
| 114 card.lcs.save.v1           | -                       | -             | -    | -      | -        | Same shop twice with one confirmed repeat            |
| 115 card.trade.save.v1         | -                       | -             | -    | -      | -        | Preserve processing history and date order           |
| 116 card.sets.save.v1          | -                       | -             | -    | -      | -        | Different measurement and publication dates          |
| 117 card.link.save.v1          | -                       | -             | -    | -      | -        | Partial allocation and conflicting remaining balance |
| 118 experience.meal.save.v1    | -                       | -             | -    | -      | -        | Diner with no score and private guest                |
| 119 experience.antique.save.v1 | -                       | -             | -    | -      | -        | Browse without implying a purchase                   |
| 120 experience.postal.save.v1  | -                       | -             | -    | -      | -        | Separate office choice from confirmed trade          |
| 121 experience.play.save.v1    | -                       | -             | -    | -      | -        | Unrated session and independent review               |
| 122 experience.build.save.v1   | -                       | -             | -    | -      | -        | Resume without duplicating a daily total             |
| 123 experience.listen.save.v1  | -                       | -             | -    | -      | -        | Repeat without a copy or music embed                 |

Exact existing pairs are `db/migrations/NNN_xp_NAME_save_v1.sql` and `db/operations/NNN_record_applied.sql` where NAME is the second operation segment. All recorded. Never replay them. The [collection guides](experience-capture.md) and [CardAttack cases](card-experience-operations.md) own the domain expectations.

## Rehearsal sequence

1. Keep application reads and all current writers authoritative. Inventory pending imports, scheduled jobs, outstanding client requests and issued receipts. Capture a signed-off host manifest and compare installed artifact, launcher, caller, service account, TLS endpoint, native dependencies and effective privileges with [onboarding](automation/adding-an-operation.md). The current adapters reject non-development execution. No live host or credential evidence was collected. Direct grants on the invoker functions would require broad table access and are unsuitable.
2. Prepare fixed, narrowly privileged wrappers and separate disabled host profiles before seeking enrollment. Pin exact operations and allowed fields, preserve existing credentials and audit paths, and verify denial before any owner enablement. Reject cross-environment bindings and direct table access. James alone runs any future reviewed SQL pair, provisions isolated credentials and approves a finite expiry. Revoke old enrollment on rotation and recheck a held transaction before commit. Credentials never enter the checkout.
3. For each row test missing details, wrong caller, wrong target, extra rights, expiry, revocation, audit failure and stale facts. Require no fact or successful receipt. For an explicit authorized development save, verify one receipt and a fresh independent read of all intended fields. Race the same request twice, retry unchanged after a lost response, then try changed input with that ID. Require one commit, the same verified identity and a conflict respectively. On uncertain readback stop and reconcile. A fresh ID is only for a genuine new action.
4. Confirm no draft on save. Retrieve later, draft twice, inspect publication permission, exact date, persona, guest consent and section links. Confirm unchanged output on the second pass. Exercise a correction with an expected revision. Unsupported corrections remain blockers. Verify no private notes, credentials or unpublished data in logs, search, caches or public projections.
5. Reconcile keys and digests every 15 minutes during a bounded rehearsal. Use the [schema thresholds](experience-schema.md) and [reader checks](experience-explorer.md). Before authority transfer stop old clients, drain in-flight requests, resolve receipts and compare keys, amounts, links and day counts. Abort on unexplained drift, unverified permission or a fence over five minutes. Before any successor commit keep the old system authoritative on abort. After one, disable new intake, preserve receipts and use a compatible reader or reviewed forward repair. Never restart an outdated writer against stale state.
6. Recheck existing named operations through their approved readiness paths. James records each proof, owner acceptance and release decision separately. No synthetic production traffic. WU-1663 remains blocked until both discovery and rehearsal are accepted. No retirement evidence can be inferred from migration parity.
