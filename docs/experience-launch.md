# WU-1663 | Experiences launch

James authorized launch preparation on January 1, 2027. Stop discretionary live rehearsal requests. Preserve CI, current permissions, live acceptance, release review and rollback controls. No launch approval is inferred. [Pilot evidence](experience-rehearsal.md) covers disabled contention in both orders, partial recovery and receipt verification. A successful save racing a stop and actual credential expiry are accepted evidence gaps. Neither was demonstrated live.

## Reconcile before switching readers

Run `node scripts/experience-catchup-preview.mjs` offline. The output is a single catalog and data comparison SELECT for the existing read-only connector. It projects missing rows using the fixed insert sources and assigns temporary UUIDs inside the SELECT. It cannot prove real insert permissions, constraints, lock availability or commit. Reject nonzero differences, failed statements or an unexpected branch.

January 1 inspection found these additions relative to 113. The counts changed during preparation. Never copy one branch to the other.

| Source       | Development | Production |
| ------------ | ----------: | ---------: |
| Card shop    |           1 |          1 |
| Shop visit   |           2 |          2 |
| Trade        |           0 |          1 |
| Trade day    |           1 |          2 |
| Set          |           5 |          8 |
| Set snapshot |           9 |         13 |
| Total        |          18 |         27 |

No previously digested row changed or disappeared. The preview returned zero differences across all 27 comparisons per branch. The Minecraft section in agents retained its exact bytes, offset and ordinal while the file hash changed. All 16 section mappings passed the updated file check. Keep the 15 held documents private. Refresh source checks at the actual switch.

## Owner catch-up pair

Prepared only. Coordinate a quiet interval for all thirteen source tables across both files. Reads can continue. The locks block conflicting writes inside each transaction and do not persist between files. Do not use a quiet interval as a substitute for the final writer fence. If new activity arrives after recording, repeat reconciliation and prepare a new forward delta before switching. Never replay a recorded migration.

1. In existing development run [139_experience_catchup.sql](../db/migrations/139_experience_catchup.sql). It preserves target-local IDs, admits missing facts, updates only the reviewed held file reference and rolls back on unexplained differences.
2. Only after successful commit run [139_record_applied.sql](../db/operations/139_record_applied.sql). The ledger rechecks all effects. [Checksums](../db/operations/139_record_applied.json) cover both files and the assertions. Stop on error and roll back any open failed transaction. Reconcile uncertain commits or ledger failure independently before further action.

Cipher verifies development read-only. Production requires subsequent James approval and the same order. No grants, login changes, activation, source deletions or visibility changes. Legacy writers remain authoritative. The application compatibility guard requires separate evidence against the actual deployed build.

## Launch gates

- Keep Bricks bag logging and CardAttack membership operations on their approved profiles. Never reuse their credentials. Keep the standalone LCS profile retired.
- Review named operations and effective privileges together per environment. Keep individual revocation and default denial. Install only reviewed, pinned artifacts. Activate only after explicit owner approval.
- Before each reader switch reconcile source keys, facts, aliases, time order, publication and visibility. Require one authoritative writer. Do not silently return to legacy data after a new write.
- Require real authorized production readback and safe replay for each operation. Never synthesize production activity. Keep destructive retirement under WU-1639 after acceptance.

## Grouped writer implementation

[Launch adapter](../scripts/automation/launch-groups.ts) validates the nine existing collection envelopes and dispatches only to fixed group APIs. The host must bind the protected decision, group, target and catalog inspection independently of request input. One decision can approve multiple operations with distinct revocable IDs. Omitted operations remain denied. The adapter is disconnected from the installed host pending review, enrollment and activation.

- Run `node scripts/experience-launch-inspection.mjs` to emit read-only SQL. After 139 require the intended branch, matching predecessors, recorded migration, closed state, 27 comparisons and null drift. This checks data and ledger status only.
- Run `node_modules/.bin/tsx scripts/automation/launch-inventory.ts` to emit a separate read-only catalog query. Each pair counts installed methods and methods matching the expected owner, definer mode, search path and input signature. Inspect grants, body hashes, effective access and branch guards separately before activation.
- Before 139 both branches showed four matching methods each for LCS and postal. Meal, antique, play, listen, trade, sets and link each showed zero. Only the development Experiences role could log in. Collections lacked both runtime roles. Existing pilot guards restrict use to development.
- Run `node_modules/.bin/tsx --test tests/launch-groups.test.ts` for offline routing, revocation, commit and readback coverage. Live behavior remains unproven.
