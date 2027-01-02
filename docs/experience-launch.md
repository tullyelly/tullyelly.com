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

- After 145 use `node scripts/experience-launch-inspection.mjs --access` for the current combined checks below. The original no-argument query checks the historical 139 pilot only.
- Run `node_modules/.bin/tsx scripts/automation/launch-inventory.ts` to emit a separate read-only catalog query. Each pair counts installed methods and methods matching the expected owner, definer mode, search path and input signature. Inspect grants, body hashes, effective access and branch guards separately before activation.
- Before 139 both branches showed four matching methods each for LCS and postal. Meal, antique, play, listen, trade, sets and link each showed zero. Only the development Experiences role could log in. Collections lacked both runtime roles. Existing pilot guards restrict use to development.
- Run `node_modules/.bin/tsx --test tests/launch-groups.test.ts` for offline routing, revocation, commit and readback coverage. Live behavior remains unproven.

## Production decision record, January 1

**Hold cutover.** Vercel reported both tullyelly.com and www.tullyelly.com on READY production deployment `dpl_F6kj5zuffPX5QstubxWpuGvH7su1`, commit `bcb5a04c12461320e76882c150b50665e5fc2c62`. Against candidate `0fd3789c1f672e6b31667f1e2c63770f21340525`, the [release diff options](../scripts/release/schema-deferral.ts) produced SHA-256 `88a2008e5954005d0b78cd658873027c5c25235211f8b40e37038bbdee6d5eb2`. All 29 changes are additions under db/migrations, 111 through 139. No schema mirror or Prisma changes. This is a point-in-time observation. Refresh both aliases, final reviewed commit and ledger before binding release compatibility. No release control was changed.

| Production group | Named operation versions                                                                                        | Decision and missing evidence                                                               |
| ---------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Experiences      | `card.lcs.save.v1`, `experience.postal.save.v1`                                                                 | Hold. Replace development-only guard through reviewed forward SQL and bind production host. |
| Experiences      | `experience.meal.save.v1`, `experience.antique.save.v1`, `experience.play.save.v1`, `experience.listen.save.v1` | Hold. Missing protected methods and reviewed least-privilege owners.                        |
| Collections      | `card.trade.save.v1`, `card.sets.save.v1`, `card.link.save.v1`                                                  | Hold. Missing group enrollment, protected methods and reviewed least-privilege owners.      |

No new grants, production enrollments or operation approvals. No expiry clock started. For each approved subset capture its actual expiry within the 90-day limit and review only the selected API privileges. Do not grant direct table access. Preserve unrelated enabled operations. Before opening a group require a reviewed stop procedure that denies new requests, drains outstanding sessions, revokes the selected approvals and verifies denial on fresh connections. For a group emergency close host access and the entire enrollment, drain all sessions and verify every operation denied. Resume only after reconciling outstanding receipts and obtaining fresh authority. Never restore stale approvals.

Before switching, leave the current application and legacy writers in place if any check fails. After a first new write, stop affected writes and reconcile receipts, facts and consumer visibility before selecting a compatible build. Reverting application code alone cannot transfer new facts back to legacy stores. Production readback, replay, later MDX, latency and privacy acceptance remain pending for every row.

## Closed group APIs, WU-1663

James reported both 139 transactions on both branches. Independent read-only checks on January 1 found the exact applied records, matching predecessors, closed controls and zero differences across 27 comparisons on each branch. Legacy activity continues. Take a new comparison at cutover.

[140](../db/migrations/140_grouped_capture.sql) and its [separate ledger](../db/operations/140_record_applied.sql) are prepared only. James runs the complete migration first on existing development, then the ledger only after successful commit. Stop on failure. Roll back a failed open transaction. Inspect uncertain commits or a ledger failure read-only before any retry. Verify development before owner-approved production execution. No password, host or release step accompanies this pair.

The seven new operations each have a dedicated non-login owner and four API methods. Readiness checks the exact branch and identity. Save serializes by request, invokes the pinned domain function and verifies the caller, receipt, facts and audit inside the transaction. Commit checks the receipt again under the operation and enrollment locks. A separate read returns receipt and verification status. Result IDs may be events, opinions or allocation batches. The original event-only pilot audit stays intact.

This is a disabled installation. The Collections role is created without login on the current branch only. The temporary owner memberships and schema privileges used to assign functions are revoked. New owners receive no data access. No runtime gets any new execution rights. Existing pilot approvals stay empty. The pilot host pins the previous two-operation catalog and must stay off. Do not use old recovery scripts to make a changed catalog pass. Before opening either group, review exact per-operation grants, branch guards, updated host manifests, policy and enrollment against actual installed objects. Protect legacy writes and leave Bricks and CardAttack unchanged.

Engineering checks run independently of the owner pair.

- Run `python3 scripts/grouped-capture-140.py` to compare the generated SQL with the frozen files. Run `node --test tests/grouped-capture-140.test.mjs` to verify method coverage, hashes, isolation and ledger regeneration.
- Use `--before` or `--after` on the Python command to emit one SELECT for the existing read-only connector. Require the intended branch and database, no failures, and 11 checks before or 18 checks after. After checks require the new schemas and recorded ledger. Each failed index maps to its numbered SQL expression. This is separate from data parity.
- Both branches passed the 11 preliminary checks. All seven independent read queries returned absent receipts and false verification for a nonexistent request. Native and application dependency hashes were checked against the existing group. New role checks require actual installation. SQL and PL/pgSQL parsing do not demonstrate live execution, effective new permissions or saves.

### Group session and release evidence

The [session check](../scripts/automation/launch-session.ts) compares the protected policy subset with effective methods on every connection. It checks the login, database, branch, expiry, schema access, routine owner and method signature. Direct table, column or sequence access, unexpected methods and grant options fail closed. The host must also return explicit trust after its own pinned artifact, native and dependency checks. Installation of 140 alone cannot satisfy the contract. Verify the host and method grants together before opening any writer. Both live admin sessions failed the runtime identity check as intended. No authenticated writer session was exercised.

After preparing 140, both Vercel aliases still pointed to the READY deployment above. The guarded diff from that deployed baseline to `ddc4b77d74a6956dedd1b4d23dcb8ac86b55ce26` contains exactly 30 added migrations and no other guarded changes. The release-format SHA-256 is `a66478933a4ed7c2ab0dbd312cbe808aa47ab343a82dc867c46f4342be689cec`. This supersedes the earlier 29-file observation for the candidate only. Keep the release on hold pending applied history, target review and final baseline refresh.

### Reader and writer dependency checks

Before 140 the two Neon branches produced the same [108 dependency records](../db/diagnostics/experiences/launch-dependencies.json) across 13 legacy sources. The [read-only query](../db/diagnostics/experiences/launch-dependencies.sql) follows dependent views recursively, inbound foreign keys and user triggers. It also flags routine bodies mentioning a source or dependent view. These are possible consumers. Dynamic SQL can escape detection and a text match alone does not prove runtime use. Feed both returned rows as a JSON array to `node scripts/launch-consumers.mjs --compare`. Review any difference, including expected references introduced by new methods. Never automatically accept a changed baseline.

`node scripts/launch-consumers.mjs` scans tracked code for source and view names and follows static imports back to application routes. At preparation it found 26 files and 28 potentially affected routes. Type-only references and shared components can overstate impact. Dynamic imports, external jobs, generated SQL and installed artifacts require separate inventory. The consumer count alone cannot authorize retirement.

| Dependency                                          | Verify before switching                                                                                                                                                                                                |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Release and site activity views                     | Compare release windows and dates, scroll detail, search suggestions and Chronicle section links.                                                                                                                      |
| Collector header snapshot view                      | Compare latest counts and null handling in set pages, snapshot generation and related cards. Retain snapshot allocation references.                                                                                    |
| Trade partner, card traffic and Hall of Fame views  | Compare direction, distinct partner counts, induction history and outstanding trades.                                                                                                                                  |
| Direct review and visit readers                     | Compare public identities, aliases, visible dates, ratings and directory totals. Keep private reviewers and unpublished documents out of search.                                                                       |
| Protected routines, audit triggers and foreign keys | Retain required headers and snapshot rows, including dependencies from new XP objects. Keep the existing Bricks bag and CardAttack authorities isolated. Identify a replacement before dropping any referenced object. |

### Seven new owner roles

[Writer query](../db/diagnostics/experiences/launch-writers.sql) and [pre-installation inventory](../db/diagnostics/experiences/launch-writers.json) cover the seven underlying invoker methods. Compare both result rows as a JSON array with `node scripts/launch-consumers.mjs --writers`. Both branches matched 74 routine-to-table references across 45 distinct relations, 10 trigger bindings and seven identity or serial columns. No referenced relation was missing or had row security enabled. The inventory includes raw function hashes, trigger definitions, security mode and owner. Refresh on any body, trigger or sequence change.

These references are a review list. Never derive grants from a text match. Review readback columns and row locks separately from writes. Only the sets function changes an existing legacy row. Its same-day update touches cards owned and audit fields. Its alternate insert path uses the snapshot serial sequence. Preserve progress validation, audit stamping and allocation checks. Snapshot linking locks existing rows in four families and writes allocation records. Do not grant it snapshot edits or ranking maintenance. Several captures create lots using identity columns. Review the exact invoker SQL before assigning any column or sequence privilege.

### 140 installed, January 1

James reported success on both branches. Independent readback verified all 18 checks on each, including the exact ledger entry, disabled operation controls and isolated owners. The read-only inspector pins tullyelly_admin for object ownership because the inspection connection uses a different identity. Both groups now have all 36 methods across nine operations. No new writer is active.

The current inventory contains 109 dependencies on each branch. The only addition since the 108-record baseline is the expected read from dojo.set_collector_snapshot in collections_api.sets_read_v1(uuid, jsonb). Both underlying writer inventories remain unchanged. Review owner grants and host bindings before activation.

## 141 | Disabled function owner grants

Prepared, unapplied. James runs [141_group_owner_rights.sql](../db/migrations/141_group_owner_rights.sql) in existing development. Run [141_record_applied.sql](../db/operations/141_record_applied.sql) only after the migration commits. Stop on error and roll back a failed open transaction. Inspect an uncertain commit or failed ledger independently. Never replay a successful migration. Repeat only after verified development and approval for production.

The seven non-login function owners get schema usage, their own invoker save routine, their group guard and enumerated column permissions. The sets owner alone gets sequence usage on the legacy snapshot serial sequence. The grant list covers 698 individual permissions in 217 statements. These include readback fields, receipt verification and the role's own audit insert. No runtime gets new access, and both groups must remain closed and drained. LCS, postal, Bricks and CardAttack keep their prior grants. There is no data change, enrollment, password, activation or deployment step.

PostgreSQL row locks require an update privilege. The one-column grants are real update privileges held by isolated owners. The pinned routines use them for locking. Only the sets routine issues an actual update, scoped to snapshot count and audit columns. Do not make an owner a login, give it to a runtime role, expose generic SQL or change a definer body without a new review. Authorization, approval scope and credential installation remain independent.

- The [offline generator](../scripts/group-owner-rights-141.py) checks frozen files by default. Its --before and --after options emit a single SELECT each for read-only inspection. Require the expected branch, database and no failures across 19 and 20 checks respectively. Use the new inspector after 141 because the original 140 inspector correctly expects no grants.
- Both branches passed all 19 preconditions. All targets were present and owned by the operator. The trigger check covers 12 bindings on the six legacy relations and four drain triggers. The earlier count of ten describes distinct legacy table and function pairs, including two functions bound to multiple triggers.
- A read-only projection of the intended privileges and underlying function execution rights matched both branches except for the intentionally absent 141 ledger. Separate simulations detected missing, extra and grantable privileges. Actual grants, live saves, replay and permission enforcement remain unproven until their respective owner steps.
- After installation, verify the exact grantor, grant options, direct privileges, dependencies and closed controls. A mismatch blocks opening either group. Keep legacy writers authoritative until the independent switch and reconciliation. Prepare a reviewed forward correction if needed.

Both public aliases still pointed to READY deployment `dpl_F6kj5zuffPX5QstubxWpuGvH7su1` when compared with `ce818cc81bcb686f7e137666306406d77fee6bc2`. The guarded release diff from `bcb5a04c12461320e76882c150b50665e5fc2c62` contains 31 additions, migrations 111 through 141. Its SHA-256 is `6dc884abd36f9e3882e523d7eb061c582a2ad70df247a7504803fb37c567cbdc`. Refresh for the actual release after ledger and application verification. No protected compatibility control has changed.

## 142 | Close pilot permissions and bind the environment

James reported 141 applied to development and production. The independent read-only verifier passed all 20 checks on both branches. These grants belong to non-login method owners. Neither group was opened.

The live catalog still showed the two pilot operations granted to each Experiences runtime. The enrollment constraint, approval trigger and LCS and postal guard still permitted development only. [142](../db/migrations/142_group_branch_binding.sql) removes schema usage and all eight pilot function grants from the branch's Experiences runtime. The operator inherits the two non-login owners temporarily for revocation, without SET authority. The migration removes both temporary memberships within the transaction. It preserves the provider's original administrative memberships.

The replacement constraint pairs each known branch ID with its own role. The guard independently checks the actual branch, session login, operation owner, approval, expiry and transaction locks. The trigger requires drained sessions and a current enabled enrollment before an operation is approved. A future activation must enable the enrollment before the selected operations, with the host closed through verification. There is no activation, new credential, runtime grant, application deployment or change to Collections, Bricks or CardAttack in 142.

James runs the complete migration in existing development first. Only after commit run the [142 ledger](../db/operations/142_record_applied.sql). Stop on error and roll back a failed open transaction. Reconcile any uncertain commit or failed ledger before proceeding. Never replay the migration to repair a ledger. Confirm development before separate production approval. Leave pilot scripts retired.

For engineering verification run `python3 scripts/group-branch-binding-142.py --before` or `--after` to emit a single read-only query. Check the intended branch and database, null prior failures and all nine flags true. The original preflight passed on both branches. Before application, the postflight correctly flagged only the absent ledger, old constraint, old pilot grants, old runtime scope and old guards. Offline checks cover both newline formats and the independent recording step. No live role or writer actions were exercised.

The 142 release comparison found both public aliases still on READY deployment `dpl_F6kj5zuffPX5QstubxWpuGvH7su1`. The guarded diff between `bcb5a04c12461320e76882c150b50665e5fc2c62` and `bcb6501987def3ade4fa78025da57534689c8895` contains only migrations 111 through 142 as additions. SHA-256 is `db4cb06e2bbb3528f1ef8049e97392757eef6b59a16e57a7d43d17e87553a724`. This records the candidate for review. No release controls changed.

## WU-1663 after 142

James reported both runs successful. Independent readback on development and production passed the nine 142 checks and all 20 prior checks. Both groups remain closed with zero group sessions, pilot receipts or group audits. Slot 143 was free. Development Experiences retains its existing enrollment through 2027-03-31 06:00:19 UTC. Leave that credential in place.

James runs `bash deployment/experiences/prepare-recipients.sh --prepare` from this review on the protected host. This stages separate seven-day GPG keys for development Collections, production Collections and production Experiences. Private keys stay under root-only /var/lib/tullyelly-enrollment-143. Only public certificates go to /opt/tullyelly-automation/enrollment-143/recipients.json. A repeat verifies the same set. Stop on partial state, expiry or mismatch. Never paste key material. This step makes no database changes and opens no writer.

Cipher runs `python3 -I -B scripts/automation/enrollment-recipients.py` to generate the public compatibility SELECT. Check both branch identities, database, matching manifest digest, three recipients and compatibility before preparing enrollment SQL. Both branches passed with disposable certificates. The actual host certificates still require verification. Pin the public export before preparing the migration and separate ledger file. James retains execution, credential installation, private key retirement and activation decisions. Never replay enrollment to repair a ledger or delivery failure.

## 143 encrypted enrollment staging

James completed recipient preparation. Both branches accepted all three published keys with manifest SHA-256 `24ec5449188a4cc5ecf24c499c460c195938fd98a16972ac2fa8ab68508312c8`. Both passed the closed 142 baseline, preservation, unused slot, logging and recipient checks. Read-only projections matched packet recipients, role dates and audit hashes with synthetic messages. The ACL check rejected a substitute relation with column grants. No extra default table grants were found for the operator in the target schema. Actual password installation and login remain unverified.

James runs [143](../db/migrations/143_group_enrollment.sql) in development and then [its ledger](../db/operations/143_record_applied.sql) only after commit. Wait for independent verification before approved production execution in the same order. Stop on any error or lost connection. Check ledger, audit and enrollment metadata before recovery. Never replay staging to repair history or delivery.

Development stages Collections only. Production stages Collections and Experiences. Neon generates each password independently and sets a 90-day deadline with NOLOGIN. No operation is enabled. Only the public certificates are checked in. The owner-only collections_private.delivery_143 table holds encrypted packets for both groups pending delivery. Do not copy results into chat. Keep the protected host keys until delivery and independent verification. Retire the table and keys after verified handoff and recovery review. A stale key, refresh, or lost private key requires reconciliation before a new approved issuance.

Use `python3 scripts/group-enrollment-143.py --before` or `--after` to emit a read-only inspection. Require the expected branch and database and every flag true. After recording, use `node --import tsx scripts/automation/writer-health.ts --staged` on that target for the combined report. The default still expects 142. Delivery, host installation, login, activation and release are separate owner gates.

## Owner delivery after 143

James confirmed both environments. Independent inspection passed closed_ok, preserved_ok, packet_ok and recorded_ok on each. The development packet was issued January 1 at 07:47:08 UTC and production issuance began at 07:48:55 UTC. The new credentials expire 90 days from issuance. No new login is enabled. The existing development Experiences enrollment remains unchanged.

Before the temporary recipients expire, James runs `bash deployment/experiences/receive-143.sh --receive` on the protected host. In the existing development admin console run the [read-only export](../db/operations/143_owner_export.sql). Copy the single cell without headers into the hidden dev prompt. Repeat the same query in production and paste its one combined cell at the prod prompt. Clear the clipboard afterward. Never send either result to chat or save it in a ticket. A missing row means stop and check the console identity. This query requires tullyelly_admin. No password entry is required except local sudo.

The [receiver](../deployment/experiences/receive-143.py) verifies the pinned host manifest and three packet digests before decrypting. It checks each branch and role and publishes the complete set under /var/lib/tullyelly-staged-143 with root-only access. An exact repeat checks existing contents. Any mismatch requires reconciliation. Keep keys and packets pending separate protected service installation and verification. No database access, activation or service grants occur in this command.

Offline validation uses `/usr/bin/python3 -I -B tests/enrollment-recipients.test.py` as a regular user. The disposable fixture covers swapped and truncated input, decryption, repeat delivery and refusal to overwrite a changed file. The read-only connector was denied by the export identity check. Separate aggregate checks found expected cell lengths of 1132 and 2277 characters without returning ciphertext. Actual host delivery remains owner-operated.

## Disabled host installation after delivery

James reported delivery success for all three staged credentials. Independent readback again passed the four 143 flags on both branches. All four branch-local runtime roles have database CONNECT. None had executable methods in the two group APIs, additional non-system schema usage beyond public, or direct user-table or column access in the launch inspection. CONNECT alone does not permit authentication with NOLOGIN. The three new logins remain closed. No private host file was read by Cipher.

James runs `bash deployment/experiences/install-143.sh --install` from this review. The [installer](../deployment/experiences/install-143.py) creates locked system users with private groups, /usr/sbin/nologin and no home creation. The names are tullyelly-collections-dev, tullyelly-collections-prod and tullyelly-experiences-prod. Each corresponding directory under /etc is root-owned with mode 0750. Only its service group can read the 0640 configuration. Each policy starts disabled with no operations. Development Experiences and all legacy installations stay unchanged.

The launcher checks the helper digest before sudo. The ignored .cache/endpoints143.json contains only dev and prod direct hostnames from the existing Neon endpoint list. For a fresh checkout, regenerate this object using the two read-write endpoints by branch ID and verify against the installed public host pins. Never use connection URLs. Run `bash deployment/experiences/install-143.sh --check` for public checks alone. The direct endpoint hashes matched both installed profiles and the public preflight passed. Offline fixtures in tests/install-143.test.py cover routing, policy, permissions, repeat runs and refusal of changed files or symlinks.

Account creation is sequential. A partial run can leave an account without its directory. Stop and reconcile any mismatch. A repeat accepts only matching complete installations or absent accounts and paths. Do not delete staging material or reissue passwords to repair an installation. This step installs no launcher or sudoers rule and makes no database connection. Authentication, protected runner installation, grouped approval and release remain outstanding.

## 144 login only

James confirmed disabled host installation. Public inspection verified three dedicated system identities with distinct groups, nologin shells, no running service processes and no matching launcher or sudoers paths. Private file contents remain owner-verified. Both existing Neon targets passed 143 again and had no 144 record.

James runs [144](../db/migrations/144_group_login.sql) in development and only after commit runs [its ledger](../db/operations/144_record_applied.sql). Stop on failure or an uncertain result and reconcile before further action. Never repeat the login change to repair its ledger. After verification and owner approval use the same order in production.

Only Collections gains LOGIN in development. Production gains LOGIN for Collections and Experiences. This allows authentication with existing native rights. It preserves credentials, deadlines, disabled controls and the absence of application method grants. Development Experiences remains unchanged. Live authentication and protected runner approval remain outstanding. Unexpected sessions or access block further rollout.

The [generator](../scripts/group-login-144.py) verifies frozen SQL offline. Its --before and --after switches emit read-only inspections. Require the intended branch and database and all eight flags true. Use writer-health.ts --login after recording. Both preflights passed. The projected LOGIN changes passed every postcondition except the unapplied ledger on both branches. PostgreSQL and PL/pgSQL parsing, the ledger hash check, 57 focused tests, lint and TypeScript passed. No live login test or migration execution by Cipher.

### Application release blocker

Both public aliases resolved to READY deployment `dpl_F6kj5zuffPX5QstubxWpuGvH7su1` at `bcb5a04c12461320e76882c150b50665e5fc2c62`. The guarded schema diff to `13ff45a7e829cb92845e485b8666c14d6b82d169` contains only additions 111 through 144. Its 2,417,799 bytes hash to `fafc558868b8b15c27fcefee429756d31e6eb9056a6e4d616bf33d72044df733` using the exact Git options in [schema-deferral.ts](../scripts/release/schema-deferral.ts).

Calling readSchemaDeferral with those revisions reproduced ENOBUFS from spawnSync git. The protected reader exhausts its output buffer before validating evidence. Recommend a reviewed bounded buffer increase for the diff with a regression fixture above 1 MiB and a mismatched-digest rejection test. Preserve every comparison. Refresh evidence against the actual release candidate and current production baseline. No protected code or compatibility record changed. This blocks release preparation independently of manual login enrollment.

## Login verification after 144

James confirmed both applications. Independent readback passed all eight 144 flags in each environment. The four effective role projections passed the diagnostic catalog checks. Projections do not prove authentication, TLS or service access to the installed credentials.

James runs `bash deployment/experiences/verify-144.sh --verify` in this review. The [owner launcher](../deployment/experiences/verify-closed.py) checks the public runtime and bundle hashes and runs the [diagnostic](../scripts/automation/verify-login-144.ts) sequentially as each dedicated OS user with supplementary groups cleared. Development runs first. Each service checks its disabled policy and its own credential binding, connects over verified TLS, runs a read-only catalog inspection and rolls back. A zero exit and exact success marker are required from every service. No save, receipt, readiness or activation methods run. Stop at the first failure and report only the service and stage. Do not reset passwords, replay 144 or remove staging files.

For a clean checkout, build with `node_modules/.bin/esbuild scripts/automation/verify-login-144.ts --bundle --platform=node --format=cjs --outfile=.cache/verify-login-144.cjs`. The public-only `bash deployment/experiences/verify-144.sh --check` passed here. The diagnostic bundle and bootstrap are pinned and reproducible in tests/verify-login-144.test.ts. A changed digest requires review. The actual login proof is owner-operated. Writer grants, grouped approval, runner installation, release evidence and protected deployment remain separate.

## 145 grouped API permissions

James confirmed the four-service login proof. Both 144 inspections passed again with no active group sessions. Slot 145 was free. Both branches had 36 security-definer methods with the expected owners, two local runtime identities and no current SET or inherited owner rights for the operator.

James runs [145](../db/migrations/145_group_access.sql) first in development and [the separate ledger](../db/operations/145_record_applied.sql) only after successful commit. Stop on failure or uncertain commit. Do not repeat the grants to repair the ledger. Wait for independent readback and approval before the same production sequence.

This is a privilege change. Collections gains USAGE on collections_api and EXECUTE on 12 methods. Experiences gains USAGE on experiences_api and EXECUTE on 24 methods. The four methods per operation are ready, save, commit and read. The operator temporarily inherits the nine routine owners inside the transaction and revokes that membership before assertions, preserving prior administrator memberships. Runtime roles get no grant options, table access or cross-group methods. Enrollment, operation approvals and host policies stay disabled. Method calls become possible, so the existing database guards must still deny use. Do not rerun the 144 login diagnostic after grants. Its zero-method expectation is intentionally obsolete.

Use `python3 scripts/group-access-145.py --before` or `--after` for read-only SQL and require all ten checks true on the intended branch. For combined health use `node --import tsx scripts/automation/writer-health.ts --access` after recording. Both preflights passed. Read-only projections of the exact grants passed every postcondition except the absent ledger. Missing, extra and grantable ACL fixtures all produced differences on both branches. Parsing covered both newline formats, PL/pgSQL and the four dynamic grant statements. All 62 focused tests, lint and TypeScript passed. Actual grantor behavior and disabled method denial remain unverified until owner execution.

Both aliases still reported READY deployment `dpl_F6kj5zuffPX5QstubxWpuGvH7su1` at `bcb5a04c12461320e76882c150b50665e5fc2c62`. The full guarded diff to `535c203aa789e4b656f4e2418f92ebb1083c11ba` contains 35 migration additions, 111 through 145, totaling 2,717,553 diff bytes. SHA-256 is `01ddb18ea5fe0652297dbcabbb271938db81c3cdd76b57294dd268d35debbef2`. The protected release reader buffer issue remains open. No release evidence record or controls changed.

## Verify closed operations after 145

James confirmed both runs. Independent readback passed all ten 145 flags on both branches, including the ledger, exact permissions and closed controls. The launch session query projected successfully for all four roles against the live catalogs. This does not establish the actual runtime denial response.

James runs `bash deployment/experiences/verify-145.sh --verify` from the review checkout. The [diagnostic](../scripts/automation/verify-access-145.ts) uses each service in isolation, development before production. It checks TLS, branch, identity, expiry, native rights, method access and table isolation before calling the three Collections and six Experiences readiness functions per branch. Each must raise SQLSTATE 42501 with OPERATION_DISABLED. A successful return, missing grant, different denial or failed savepoint recovery stops the proof. All transactions are read-only and rolled back. No save or commit function is invoked. Report only the service, stage and operation on failure. Keep policies disabled and do not replay grants.

For clean checkout reproduction use `node_modules/.bin/esbuild scripts/automation/verify-access-145.ts --bundle --platform=node --format=cjs --outfile=.cache/verify-access-145.cjs`. Both the 144 and 145 diagnostics now share the isolated launcher and credential validation. Their version-specific hashes and success markers are separate. Both public preflights passed. Use only 145 on the current databases. Readiness denial does not establish authorized saves, replay, readback or release readiness.

## Disabled grouped runner installation after 145

James reported that all 18 readiness calls returned the expected denial. Both independent postflight inspections passed. The current [combined inspection](../scripts/experience-launch-inspection.mjs) with --access produced ten passing flags and 27 comparisons with null drift per branch. The legacy dependency and writer inventories matched the reviewed files on each branch. These are point-in-time checks. Repeat under a quiet interval before any authority switch. The old 139 assertions expect a different ledger and pilot state.

James runs `bash deployment/groups/stage.sh --stage` in this review. The [installer](../deployment/groups/stage.py) checks fixed bundle and Node digests and four service identities. It stages /opt/tullyelly-automation/groups-v1 atomically with separate root-owned disabled decisions, empty approvals and service-owned audit files. It reuses existing isolated credentials. The previous development pilot stays closed. No caller launcher, sudo rule, database mutation or operation approval is installed.

The [service entrypoint](../scripts/automation/group-runtime.ts) binds the OS account, endpoint, caller, actor, expiry, credential and artifact before accessing a database. Inspection performs read-only checks for development first, then production. The [catalog query](../scripts/automation/launch-catalog.ts) pins application code, schema and function ACLs, relevant relation and column ACLs, triggers, owner attributes and native privileges. The two catalogs differ. Never copy a digest across branches. A changed API grant or owner requires a new review of the catalog and bundle. The guarded save path delegates to the grouped adapter and requires matching authorization on the host and in the database. It is unavailable with the installed disabled decisions.

On success expect “Four installed profiles verified. No writer enabled.” If verification stops, report the service and stage only. Preserve the installed directory and audit files. An identical repeat rechecks the disabled installation. Changed contents require reconciliation. Never replace an enabled decision using this installer.

For a clean checkout build with `node_modules/.bin/esbuild scripts/automation/group-runtime.ts --bundle --platform=node --format=cjs --outfile=.cache/group-runtime.cjs`. Run `bash deployment/groups/stage.sh --check` for public prerequisites. The pinned bundle SHA-256 is `cc52aadadee7ecc7b4ebfa84b6a4ffed4d4b4b7521dc3ffefc97f7b0e537fbf6`. The public check, four role projections, temporary unprivileged staging fixture, 75 focused Node tests, lint and TypeScript passed. Actual installation and runtime inspection require James.

### Grouped launch review

| Target                  | Operations proposed together                                                                                                                         | Credential deadline UTC    | Current decision |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ---------------- |
| Development Collections | card.trade.save.v1, card.sets.save.v1, card.link.save.v1                                                                                             | 2027-04-01 07:47:08        | Off              |
| Development Experiences | card.lcs.save.v1, experience.postal.save.v1, experience.meal.save.v1, experience.antique.save.v1, experience.play.save.v1, experience.listen.save.v1 | 2027-03-31 06:00:19.647403 | Off              |
| Production Collections  | card.trade.save.v1, card.sets.save.v1, card.link.save.v1                                                                                             | 2027-04-01 07:48:55        | Off              |
| Production Experiences  | card.lcs.save.v1, experience.postal.save.v1, experience.meal.save.v1, experience.antique.save.v1, experience.play.save.v1, experience.listen.save.v1 | 2027-04-01 07:48:55        | Off              |

Installation does not authorize this list. Each approved group needs a decision with its exact scope and individual operation UUIDs. A subset must also narrow effective grants and refresh reviewed pins. To stop, close host ingress first, drain sessions, disable the affected database approvals and verify denial. In an emergency keep the entire group closed. Reconcile outstanding receipts before fresh approval. Individual stop and restoration proof, reader cutover and writer fencing, the protected release checker buffer fix, actual authorizations and real production acceptance remain outstanding. Legacy writers stay authoritative.

## Installed runner and visibility hold

James reported all four installed profiles passed inspection. Independent host checks confirmed root ownership, expected modes and the pinned hashes of the installed Node executable and bundle. No private host configuration was read by the agent. Both branches passed all ten access checks and the 27 data comparisons again. Keep the legacy writers authoritative. The runner has no enabled decision.

Run [the visibility inspection](../db/diagnostics/experiences/launch-visibility.sql) read-only on each branch. Pass the two rows together as a JSON array on stdin to `node scripts/experience-visibility.mjs`. The [aggregate baseline](../db/diagnostics/experiences/launch-visibility.json) preserves no identifiers for individual records. The check detects changed or missing branch results, mismatched event keys and dates, trade direction changes that break matching, count drift and publication changes. It cannot authorize publication. The repository's historical 139 projection checks and current access checks remain necessary.

| Existing site activity   | Development | Production | Visible through XP subject and event flags |
| ------------------------ | ----------: | ---------: | -----------------------------------------: |
| Card shop visits         |          27 |         27 |                                          0 |
| Postal visits            |          12 |         12 |                                          0 |
| Sent and received trades |         286 |        287 |                                          0 |
| Bricks builds            |          11 |         11 |                                          0 |
| Total at risk            |         336 |        337 |                                          0 |

The live site activity view also reports 15 review rows on each branch and 1,256 development and 1,260 production SetCollector rows. These have different sources and are excluded from the four-family total. There are no public XP subjects or public, nonwithdrawn revision rows. Public event parity fails even though every counted legacy activity maps to an XP event. Replacing the site activity view would also change downstream release windows and detail.

**Hold reader switching and activation.** The recommended publication decision is to carry forward only fields already displayed, with independent consent and publication for new records. Do not mass-update public flags. Compare both directions using duplicate-preserving comparisons for visible fields, URLs, event order and metadata before switching. Retain Chronicle section ordinals and omissions. Exclude private references, reviewer identity, attribution guesses and unpublished opinions. Never infer a public event from a public subject.

**SetCollector requires a separate safeguard.** Migration 116 can insert a snapshot or change an existing same-day count in dojo.set_collector_snapshot. Both the deployed site activity and header snapshot views already read this table. Setting xp_event.public to false does not hide that change. Both branches have zero XP set changes or allocations today. Before enabling card.sets.save.v1, separate private measurements from the public snapshot write, including allocation and same-day correction behavior, or obtain a specific public measurement decision. Keep card.link.save.v1 disabled until its snapshot identity and allocation checks are reconciled. Do not rely solely on removing a button or on visibility filters in one consumer.

### Bounded release reader review

The review-only fix in c6ccb423 limits the larger buffer to Git diff. The full 2,717,553-byte comparison reached the existing code.sensitive-compatibility-review rejection for the stale record. Six focused Jest tests passed, including changes beyond the old limit and simulated overflow with partial output. The protected compatibility record, workflow and approval gate are unchanged. Refresh the baseline and complete diff again for the eventual reviewed candidate. No release was requested from the protected executor.

## 146 public defaults (WU-1663)

James approved public collection facts by default. This supersedes the publication hold above for imported subjects and events, future structured ratings and ordinary set counts. It does not switch consumers or enable either group. Legacy writers remain authoritative. Keep allocations, private notes and references out of public results. A private set change cannot use the shared snapshot path. Hold that request unsaved.

Run the [migration](../db/migrations/146_experience_public.sql) then, only on success, [record it](../db/operations/146_record_applied.sql) per the [manual procedure](manual-migrations.md). Development first. Stop on any failure. Never replay a successful migration to repair the ledger. The locks and 27 comparisons require the exact source mappings, no native events, opinions, withdrawn events or retired subjects, and unchanged disabled access. Existing false flags are indistinguishable from the original default. This one-time change assumes no individual opt-outs among those imports. Preserve any known exceptions before proceeding.

Run python3 scripts/experience-public-146.py --before for preflight SQL. After recording, node scripts/experience-launch-inspection.mjs --public emits the read-only landing check. Require all 14 flags true on each branch. Use --public with writer health and the visibility inspection above for this snapshot. Expect 1,326 and 1,330 active public subjects respectively, with zero hidden activities among 336 and 337 legacy matches. These are initial checks before new saves. They do not establish field-level site parity or release approval.

## 147 cited Chronicle links

Both environments passed all 14 checks after 146, with zero hidden legacy matches. All 16 section hashes and 15 complete Chronicle files match the import manifest and have draft set to false. The 15 cited passages correspond to existing public references. Preserve the uncited Skyfall passage as unverified. Keep original ordinals, omissions and historical attribution intact. The document named draft is a published restaurant Chronicle.

Use the [manual procedure](manual-migrations.md) with [147](../db/migrations/147_experience_links.sql) followed only on success by [its ledger](../db/operations/147_record_applied.sql). Development first. Stop on failure. This mirrors publication status in XP only. No MDX, route, grant or writer changes. Regenerate the preflight SELECT with python3 scripts/experience-links-147.py --before. Changes to any pinned source require review. After recording, use node scripts/experience-launch-inspection.mjs --links and require all 17 checks true. Use --links for grouped writer health at this stage.

The [activity comparison](../db/diagnostics/experiences/launch-activity.sql) compares all eight output fields with EXCEPT ALL in both directions. The preflight simulates the held citations becoming eligible. Development matched 1,607 rows and production 1,612 with no extras or omissions. Both simulated postchecks passed except for the intentionally absent 147 ledger. Repeat against actual state after recording. This verifies the unordered activity view only. It still uses trade details and partners, SetCollector headers and snapshots, and review type labels. Retain these dependencies. Check downstream ordering, detail pages, release windows, new rating handling and read privileges before routing traffic. Both groups remain disabled.

## 148 candidate readers

Both environments passed all 17 checks after 147. Actual activity matched in both directions for 1,607 development rows and 1,612 production rows. The only login roles with SELECT on the existing activity view also had SELECT on XP subjects in both databases. That catalog observation does not establish the deployed app identity or access to every underlying relation.

Use the [manual procedure](manual-migrations.md) with [148](../db/migrations/148_experience_readers.sql) and only after success [record 148](../db/operations/148_record_applied.sql). Development first. Stop on failure. The three security barrier views use invoker permissions and receive no application grants. No traffic switch. Leave legacy sources authoritative. To abandon this candidate keep live readers unchanged and retain the views until reviewed retirement.

- v_experience_activity preserves the eight fields of the existing activity view. Consumers still own ordering.
- v_experience_visits returns one row per visible stop and a null date for a subject without visits. Count non-null dates. Preserve city and state ordering for USPS and name ordering for shops. Undated header ratings remain separate from later opinions.
- v_experience_ratings returns current eligible structured scores and verdicts only. No opinion rows exist at landing. Do not infer load performance for populated ratings.

Generate preflight SQL with python3 scripts/experience-readers-148.py --before. Both branches passed all 23 flags. Use node scripts/experience-launch-inspection.mjs --readers after recording. Require all 23 flags again and use --readers for writer health. Verify effective read access under the actual application identity before switching. Recheck private fixtures, sorting, release windows and post-save behavior independently.

Single EXPLAIN ANALYZE samples of the candidate SELECT bodies before installation, in milliseconds of database execution excluding network and application time. Recheck installed views under service load before drawing latency conclusions.

| Query    | Development rows | Development ms | Production rows | Production ms |
| -------- | ---------------: | -------------: | --------------: | ------------: |
| Activity |             1607 |          5.633 |            1612 |         5.616 |
| Visits   |               39 |          0.316 |              39 |         0.290 |
| Ratings  |                0 |          0.050 |               0 |         0.043 |

## 149 trade readers and application adoption

James reported 148 applied in both environments. Independent readback passed all 23 checks per branch. The live inventory now has 113 dependency records including four v_experience_activity dependencies on review type, trade, set header and snapshot. Preserve them. The branch prepares a coordinated application switch. Do not deploy it against 148 alone.

| Read-only comparison                                                                           | Development                                  | Production                                   |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------- | -------------------------------------------- |
| [Ordered directories, details and days](../db/diagnostics/experiences/visit-reader-parity.sql) | 21 shops and 3 offices, exact                | 21 shops and 3 offices, exact                |
| [Review fields](../db/diagnostics/experiences/review-reader-parity.sql)                        | 9 subjects and 15 citations, exact           | 9 subjects and 15 citations, exact           |
| [Release windows and activity](../db/diagnostics/experiences/release-reader-parity.sql)        | 190 windows and 1,644 entries, exact         | 190 windows and 1,654 entries, exact         |
| [Predecessor read permissions](../db/diagnostics/experiences/reader-permissions.sql)           | 3 eligible roles, 22 relations, zero missing | 3 eligible roles, 22 relations, zero missing |

The permissions query tests roles with existing full table access to the selected old readers. It cannot establish the deployed identity. Verify the application role through the reviewed runtime before routing. Preserve the active Bricks writer and use its existing activity source exclusively for bricks_build. All other release activity comes from the XP projection. The two sources are disjoint. This avoids stale imported Bricks data after another authorized bag log. Keep the legacy site view until Bricks moves. Preserve Chronicle additions and amendments. Historical review references use verified published citations and original ordinals. These readers do not turn native opinions into Chronicle references.

Use the [manual procedure](manual-migrations.md) with [149](../db/migrations/149_experience_trade_readers.sql), then only on success [record 149](../db/operations/149_record_applied.sql). Development first. Stop on any failure. The files add seven invoker views with security barriers, no grants, no changes to existing views and no writer decisions. Retain trade header counts, partner identity and snapshot sources. Only public active subjects and public unwithdrawn milestones enter trade dates. Processing notes stay excluded. The date row identifier is now an event UUID, used only for counting. Preserve received and archived completion semantics.

Run python3 scripts/experience-trade-readers-149.py --before for preflight SQL. Both branches passed 33 checks including duplicate-preserving comparisons for trade headers, milestones, traffic by trade and day, induction, Hall of Fame and partner summaries. Twelve SQL templates compiled and executed against candidate CTEs with null parameters in both branches. This checks query shape, not parameterized runtime coverage. After recording run node scripts/experience-launch-inspection.mjs --trades for readback SQL and use --trades for writer health. Require all 33 checks true and review new dependency edges before updating the inventory. Preserve the definitions used to generate 149.

Keep the prior deployment until readback, role verification, writer fencing, fresh reconciliation, protected review and release approval. Before switching, pause conflicting legacy ingestion and drain in-flight work. Recheck both directions after the drain. Abort on drift. While no new writes have occurred the existing deployment can continue using legacy views. After any native save, stop ingress and reconcile receipts and downstream reads before considering rollback. Never silently fall back to stale tables.

Before handoff both branch ledgers matched all 38 canonical files from 111 through 148, including algorithm, applied status, timestamp and absence of errors. Both 149 files passed offline PostgreSQL and PL/pgSQL parsing and the manual ledger check. A read-only simulation supplied all seven candidate definitions to the postcheck. Only the absent view catalog and 149 ledger flags failed as expected. This is not execution evidence. Verify actual grants, definitions and ledger after installation.

## Production 149 interruption and 150 recovery

Development recorded 149 and all 33 checks passed. Production stopped before view creation. No 149 entry or trade views existed there. SetCollector added header 1106 and snapshot 1303 after the earlier parity check. The import lacked the subject, canonical alias, card set relationship, origins and digests. The live activity view included one additional set observation. All trade comparisons passed.

Pause legacy collection changes during recovery. After Stop and ROLLBACK in the failed console, use this order. Each file has a separate transaction. Stop at any error and inspect committed state before resuming.

1. Development only runs [150](../db/migrations/150_experience_set_delta.sql) then [record 150](../db/operations/150_record_applied.sql). The development branch checks the applied 149 state without importing production data.
2. Production runs [150](../db/migrations/150_experience_set_delta.sql) first. This inserts only the missing XP facts for the two pinned source rows. The complete pre-149 comparison runs before commit. No source rows or previous ledgers change.
3. Production runs the unchanged [149](../db/migrations/149_experience_trade_readers.sql) then [record 149](../db/operations/149_record_applied.sql). Only then [record 150](../db/operations/150_record_applied.sql). The 149 history check excludes later ledger entries. Recording 150 early is also rejected by its own assertions. Never replay a successful 150 to address a later failure.

Offline parsing passed for both new files. Read-only production simulation using projected rows passed all 33 preconditions. Production inserts remain owner-run and untested until execution. Use node scripts/experience-launch-inspection.mjs --delta and the --delta writer health profile after both ledgers. Require all 34 flags. Keep both groups disabled.

## Recovery readback and application review

James reported completion in both environments. The post-150 inspection passed all 34 flags per branch, including the pinned production source and parity checks. All 40 files from 111 through 150 matched the two ledgers by exact name, SHA-256, algorithm, applied status, timestamp presence and absence of errors. No replay or further SQL is needed for this recovery.

- The [inventory](../db/diagnostics/experiences/launch-dependencies.json) matched across branches. Its 125 edges include six new dependencies on trade headers and six on set headers and snapshots. Keep these sources until replacement.
- The [expanded permissions query](../db/diagnostics/experiences/reader-permissions.sql) covered 34 relations per environment with no missing SELECT privileges for three eligible login roles. This catalog comparison does not identify the deployed application connection.
- All 190 release windows matched per branch. The comparison found no missing or extra activity among 1,644 development entries and 1,656 production entries after the production addition.
- Health reported six Experiences and three Collections operations disabled per branch, with zero sessions. Production Bricks and Relationships retained their enabled database controls. This inspection did not invoke any writer or verify a live save.

The two public aliases resolved to READY deployment dpl_AEkPwr7sz1TYbeBxgNYRTDbFQfsm at 4f3289b29156b751050fa3a11587b39e41eb0305. The complete guarded diff through 5ece046c adds exactly 40 migrations and hashes to 2697f86b44ca54dbbe72057ebcefeca961c2f9990ab111c018d33b8a5b1e1b6e. The merge preview against main 1d9664d1 had no conflicts or additional guarded changes. Recheck against the actual merged candidate and live baseline. This evidence grants no deployment or writer approval.

Keep legacy collection ingestion paused during the final reconciliation and promotion window. Any intervening saves require fresh comparisons. The pinned 150 inspection is a landing check and must not be used to infer drift-free continuous operation after new writes. Verify deployed access and reader behavior before accepting any grouped writes. Keep Bricks on its separate active source.
