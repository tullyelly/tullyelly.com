# WU-1662 | Rehearsal decision log

**The disabled pilot checks are complete.** See the [development decision](#development-decision) before any new owner action. [Cleanup through 138 is verified](#cleanup-through-138). Keep Experiences disabled on both branches. Do not repeat historical enrollment, recovery, rehearsal or ledger steps. Production cutover remains on hold.

## Read-only evidence

Both Neon branches in rough-bush-94516855 were ready. Development br-crimson-fog-ae22ws22 is a child of production br-withered-snow-aea0yck6. Both reported tullyelly_db. 123 matched checksum 0748ab932164276076bf0b588e814c8adfeabbbbb372392ab807e16f556c8d3b and its reviewed CRLF body, one production criterion, zero listen receipts and zero listens.

Run `node scripts/experience-readiness.mjs` from repository root to emit a SELECT. It never connects. Check the returned branch independently. The statement checks canonical, ledger and assertion file hashes offline and compares the recorded canonical checksum, exact routine body, invoker mode, owner, execution path and direct grants at query time. Each array represents ledger match, routine match and receipt count. On both targets all ten returned [true, true, 0] and unexpected_relations was zero. This is a pre-enrollment baseline. A later authorized receipt is evidence to reconcile, never a reason to clear data. The first 27 [comparison queries](../db/diagnostics/experiences/reconcile.sql) reported zero differences on each target and the independent daily grouping also matched. These were separate snapshots. Recheck under a consistent snapshot at the fence.

The existing Bricks and membership control rows on **development fail branch binding**. Both report read and write enabled, one unexpired enabled client each, one Bricks receipt and thirteen membership receipts. Only production-named runtime roles are present for these two operations. Production shows the same counts and its branch bindings match. Do not run either production operation against development. Do not repoint, rename or reuse these identities. Preserve the legacy controls and receipts. Rehearse new operations only through separately reviewed development-bound enrollment. Never infer readiness from copied rows.

Neon reported 86,400 seconds of project history retention. This is a configured 24-hour window. Exact earliest and latest restorable positions, independent backup coverage and actual recovery time were not verified. No restore was performed. Before release record current coverage, the last safe point, accepted limitations and who can initiate recovery. No automatic restore or mandatory new environment.

## Evidence by operation

All rows have a typed adapter and a private database function in both environments. LCS and USPS shared one development installation. Dev marks historical owner rehearsal before the reset. Neither has current write authority. A candidate function is insufficient for a protected host installation. The columns below apply only to successors. Dashes mean no verified proof in either environment. Test means a live owner-operated test.

| Migration and operation        | Disabled host installed | Owner enabled | Test | Active | Accepted | Distinguishing rehearsal case                        |
| ------------------------------ | ----------------------- | ------------- | ---- | ------ | -------- | ---------------------------------------------------- |
| 114 card.lcs.save.v1           | Dev                     | Dev           | Dev  | -      | -        | Same shop twice with one confirmed repeat            |
| 115 card.trade.save.v1         | -                       | -             | -    | -      | -        | Preserve processing history and date order           |
| 116 card.sets.save.v1          | -                       | -             | -    | -      | -        | Different measurement and publication dates          |
| 117 card.link.save.v1          | -                       | -             | -    | -      | -        | Partial allocation and conflicting remaining balance |
| 118 experience.meal.save.v1    | -                       | -             | -    | -      | -        | Diner with no score and private guest                |
| 119 experience.antique.save.v1 | -                       | -             | -    | -      | -        | Browse without implying a purchase                   |
| 120 experience.postal.save.v1  | Dev                     | Dev           | Dev  | -      | -        | Separate office choice from confirmed trade          |
| 121 experience.play.save.v1    | -                       | -             | -    | -      | -        | Unrated session and independent review               |
| 122 experience.build.save.v1   | -                       | -             | -    | -      | -        | Resume without duplicating a daily total             |
| 123 experience.listen.save.v1  | -                       | -             | -    | -      | -        | Repeat without a copy or music embed                 |

Exact existing pairs are `db/migrations/NNN_xp_NAME_save_v1.sql` and `db/operations/NNN_record_applied.sql` where NAME is the second operation segment. All recorded. Never replay them. The [collection guides](experience-capture.md) and [CardAttack cases](card-experience-operations.md) own the domain expectations.

## Rehearsal sequence

1. Keep application reads and all current writers authoritative. Inventory pending imports, scheduled jobs, outstanding client requests and issued receipts. Capture a signed-off host manifest and compare installed artifact, launcher, caller, service account, TLS endpoint, native dependencies and effective privileges with [onboarding](automation/adding-an-operation.md). The current adapters reject non-development execution. No live host or credential evidence was collected. Direct grants on the invoker functions would require broad table access and are unsuitable.
2. Prepare fixed, narrowly privileged wrappers and disabled group profiles before seeking enrollment. Pin exact operations and allowed fields, preserve existing credentials and audit paths, and verify denial before any owner enablement. Reject cross-environment bindings and direct table access. James alone runs any future reviewed SQL pair, provisions isolated credentials and approves a finite expiry. Revoke old enrollment on rotation and recheck a held transaction before commit. Credentials never enter the checkout.
3. For each row test missing details, wrong caller, wrong target, extra rights, expiry, revocation, audit failure and stale facts. Require no fact or successful receipt. For an explicit authorized development save, verify one receipt and a fresh independent read of all intended fields. Race the same request twice, retry unchanged after a lost response, then try changed input with that ID. Require one commit, the same verified identity and a conflict respectively. On uncertain readback stop and reconcile. A fresh ID is only for a genuine new action.
4. Confirm no draft on save. Retrieve later, draft twice, inspect publication permission, exact date, persona, guest consent and section links. Confirm unchanged output on the second pass. Exercise a correction with an expected revision. Unsupported corrections remain blockers. Verify no private notes, credentials or unpublished data in logs, search, caches or public projections.
5. Reconcile keys and digests every 15 minutes during a bounded rehearsal. Use the [schema thresholds](experience-schema.md) and [reader checks](experience-explorer.md). Before authority transfer stop old clients, drain in-flight requests, resolve receipts and compare keys, amounts, links and day counts. Abort on unexplained drift, unverified permission or a fence over five minutes. Before any successor commit keep the old system authoritative on abort. After one, disable new intake, preserve receipts and use a compatible reader or reviewed forward repair. Never restart an outdated writer against stale state.
6. Recheck existing named operations through their approved readiness paths. James records each proof, owner acceptance and release decision separately. No synthetic production traffic. WU-1663 remains blocked until both discovery and rehearsal are accepted. No retirement evidence can be inferred from migration parity.

## 124 | Disabled LCS database boundary

Prepared on December 30, 2026 under WU-1662, feature/wu-1661-fed4cc04. James runs [the canonical migration](../db/migrations/124_lcs_disabled_boundary.sql) in existing development first. Only after success, run [the ledger](../db/operations/124_record_applied.sql) on the same target. Stop on any error. Roll back a failed transaction. If only recording failed, preserve the successful migration and investigate the ledger separately. Wait for independent development verification and separate approval before production. Do not replay 114 or use the copied legacy identities.

[Finalized checksums](../db/operations/124_record_applied.json) cover the migration, assertions and ledger. Both targets reported 123 latest, 20 shops, no LCS receipts, no 124 history or conflicting names and matching 114 source. The reviewed PUBLIC/default inventories agreed across both targets with 3,330 native routine rows, 98 application routine rows and 219 platform rows. This includes denied functions and distinguishes executable grants. The existing dojo PUBLIC definers are trigger functions. No user trigger or row security appeared on the experience tables. Policy drift stops the migration. Review differences individually before considering any change.

The only new principals are a non-login routine owner and a non-login environment-specific runtime. The latter receives usage on the isolated API schema and execution on its save and receipt-read routines. No raw table access. The owner invokes the unchanged 114 function and receives its enumerated dependencies. UPDATE on the subject ID permits the existing row lock. The wrapper offers no subject update. The control constraint forbids enablement or enrollment, and the function requires development binding. No password, LOGIN, host installation or production authorization. The migration checks legacy control, client, receipt, role and membership continuity inside its transaction. The ledger independently rechecks the disabled state and function definitions.

The typed adapter now sends only fixed API calls. Recovery compares caller, request digest, subject, date, stop, report, acquisition and review evidence without returning private notes. The readiness SELECT distinguishes the original owner-only baseline from 124's recorded dependency grants. Before 124 both targets returned zero unexpected permissions and owners. The standalone readback SELECT returned no receipt on each target. Offline SQL and PL/pgSQL parsing, two-file generation and checksum checks, type checking, lint and 24 focused tests passed. Role creation, ownership transfers, denials, writes and live retries have not been executed by Cipher.

Production application baseline 65e107056151cfce870e57eb724aa51c84cc2702 is an ancestor of the preparation branch. The guarded diff includes migrations 111 through 124, with no db/schema or Prisma schema changes. No protected evidence or release controls were changed. Recompute at the exact release revision. After development readback, prepare isolated host policy, finite enrollment and revocation checks, durable audit and owner-authorized rehearsal before considering activation. Existing Bricks and membership controls stay untouched.

The first development attempt stopped before role creation. The original 124 check used a truncated 63-character digest of the 114 function. Neither target had the role, API schema or ledger row. The corrected pair pins both exact source encodings from 114. Both prerequisite and policy expressions passed read-only on both targets with the expected owner. All 25 focused tests passed, including a source-derived regression check for every occurrence. Discard earlier 124 console copies and reload both files. The corrected canonical SHA-256 begins with d0325d08.

## 125 | LCS audit and final authorization

WU-1662 on feature/wu-1661-fed4cc04, December 30, 2026. Both existing branches recorded corrected 124 at d0325d08e6e73c62cf01af29dbbf6c7bc6936ed620fc459bc0a3e70fbe726492. Read-only checks found the expected three function bodies and ACLs, separate environment runtime roles, disabled control bound to the actual branch, no login, no expiry, no unexpected experience grants, no LCS receipts and no 125 collision. All ten inherited guard expressions passed with the expected owner. The application, native and platform inventories still match. The candidate development preflight correctly rejected both current inspection sessions.

James runs [125](../db/migrations/125_lcs_audit_gate.sql) in development first. Run [the matching ledger](../db/operations/125_record_applied.sql) only after the canonical file succeeds. Stop and roll back a failed transaction. If only the ledger failed, preserve the successful migration and reconcile separately. Verify development before separately approved production. [Finalized metadata](../db/operations/125_record_applied.json) contains the exact three file hashes. Expect five LCS routines, an empty private audit table, unchanged 124 enrollment constraint and non-login roles, zero receipts, and unchanged legacy clients and receipts.

A new request serializes on 114's original request lock. The visit, immutable receipt and minimal success audit share one transaction. Existing receipts require matching audit evidence before replay. The audit binds the request, visit, fingerprint, database caller and timestamp. It stores no payload or notes. The non-login owner can select and insert designated audit columns only. A shared row lock serializes the final control check with revocation. UPDATE on singleton exists solely for that lock. A revocation already committed must deny the save. A revocation waiting on the lock takes effect after that transaction finishes. A missing or false final proof forces rollback. Independent readback verifies both audit and domain facts.

The [development adapter check](../scripts/automation/lcs-gate.ts) verifies the session and six exact routines including the original 114 dependency before invoking health. Only a current development delegation can proceed. 125 does not create that delegation. No host profile was installed, no credentials changed and no writer was activated. The protected host still needs independent executable, caller, TLS endpoint, dependency and enrollment verification. Keep the existing production writers isolated. Do not use an admin session to simulate a runtime.

All 34 focused tests, lint, type checks, offline ledger generation and verification, SQL and PL/pgSQL parsing passed. Real saves, revocation races and recovery on a live writer remain untested. The deployed application revision bce26b19b1c492ba5e271dd0ddc653eac4280b15 has advanced beyond this review's base. Integrate current main before release preparation. The guarded diff now spans migrations 111 through 125 and no Prisma or db/schema changes. Refresh evidence against the final integrated revision. No release guard was changed.

## WU-1662 after 125 | protected writer compatibility hold

James confirmed both executions. Read-only inspection found the [125 checksum](../db/operations/125_record_applied.json) applied in both branches, all six expected routine bodies and paths, correct local control binding, NOLOGIN, disabled, no expiry and zero LCS receipts or audit rows. The strengthened development adapter checks both native privilege inventories, the entire owner dependency set, role flags and routine execution properties before health. The catalog check rejected the inspection identity on both branches as expected. A positive runtime check remains unproven.

**Do not rely on the existing Bricks or CardAttack writers until reconciled.** The SQL guards from 106 and 109 and the source host manifests expect the same pre-114 dependency digest. The query includes all dojo and auth routines, including inaccessible invokers. It includes routine OIDs, so independently created functions can give different digests across branches.

Generate the read-only comparison with `node --import tsx scripts/automation/lcs-preflight.ts`. It prints a SELECT for independent inspection and never connects. Both branches returned ten matching capture functions, two database guards containing the old pin and both remainder checks true. Removing only those exact matched functions from the diagnostic comparison restores the previous digest in both branches. No runtime exclusion was added. Native fingerprints for the LCS owner and local runtime matched the reviewed native policy on both targets.

| Branch      | Bricks and membership observed SHA-256                           | LCS owner observed SHA-256                                       |
| ----------- | ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| Development | eeffb9718da047031267d2d8eb2a90a80026dd26d5d64283597a1098f889d8d2 | 79b70b384787d90c70a3985bc4dbb00ac7a72b95fbd11c6ee02b74e546a836cd |
| Production  | 6b9f29db5b52cf4889604ae5b0843314316928f65f3a3549ea65fe6460db1f30 | 448859b6a7b2588ab01b413b0cb24d238ced3fc1251643b96895ce6b934acc6f |

Expected failure is `DEFINER_DEPENDENCY_DRIFT`. This is catalog evidence. Installed host bytes and live transactions were not tested. A host rebuild alone leaves both database checks stale.

Before enrollment, obtain James's approval for coordinated protected policy maintenance. Recheck every body and ACL, review branch-specific full digests, prepare a forward migration and ledger with exact predecessor and postcondition checks, and rebuild both matching manifests including changed guard bodies. Preserve historical SQL, credentials, grants, receipts, expiry and kill switches. Never exempt a prefix or automatically bless a new digest. Quiesce callers during the owner-controlled switch. Validate development first, keeping copied production identities disabled for rehearsal. Require fresh production evidence and independent named-operation verification before resuming. On mismatch keep writes paused and reconcile outstanding request IDs before retry. Add both dependency comparisons to future pre-migration review whenever dojo or auth routines change.

## Protected dependency repair 126

James authorized database security changes. WU-1662 preparation only. On both targets all 15 protected routine bodies matched the predecessor, 125 was applied and 126 absent. Read-only catalog inspection confirmed the operator's role administration, ACLs and expected full digests. The inspection login cannot execute the migration. Development still has copied production controls. Never use them for proof.

Pause both named callers and drain outstanding requests. James runs [126](../db/migrations/126_protected_dependencies.sql) in existing development and only after success its [ledger](../db/operations/126_record_applied.sql). Repeat in approved production after development verification. On failure stop, roll back an aborted transaction and inspect uncertain commits read-only. Never replay a successful migration to fix a ledger. See [hashes](../db/operations/126_record_applied.json).

The only function body changes are branch-specific full dependency comparisons in both private issues_v1 guards. Every routine still participates. The transaction temporarily inherits each owner through the operator's own grant and revokes that grant, preserving managed memberships. It compares controls, clients, receipts, roles and memberships before commit. Both files verify the 15 routine definitions and guard permissions. No new login, delegation, enrollment or LCS activation. The historical 106 and 109 inputs keep their original pins. New builds use the [126 pins](../deployment/bricks/definer-pins-126.json). The earlier diagnostic's old_checks count should drop to zero after application.

### Existing production host

Separate owner step only after both ledgers and independent database verification. Old artifacts will continue rejecting calls. Do not use the fresh installer. The existing runner builds and both public manifests were inspected without reading credentials. The [owner-only transition](../deployment/bricks/review126.py) accepts only these exact existing or completed manifest SHA-256 values.

| Domain     | Existing                                                         | Approved candidate                                               |
| ---------- | ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| Bricks     | c4d0f580244f7670c339937f457c0c7e53e52fc4797391a2337ebbcb0a418fdb | e4087ecada909449666d5520ae6bb47c4ea7454fac1b92d4601cf6f5ad258b1c |
| CardAttack | 75da9773e583082fc9fbc85f2c96b1be5f956a4c2398e9d2b7902c5cbe855948 | e94eb9f5605f2bc4d75ef5c3f8c2c6fd1fc7e90db5726cc922d67c0a6518e7b4 |

James reviews the script and both candidates before approving. Keep callers and policy edits paused. Use a root-owned copy at `/root/review126.py` with mode 0700. Verify its SHA-256 there against `1da29cf22fca4e357e2448b63befcd26e3b2f1bc11d011ab30db60e02ebab7eb` before owner execution with `sudo /usr/bin/python3 -I /root/review126.py --approve-126`. This can restore previously enabled access. No activation switch, expiry, actor, credential, runner, sudo rule or service account changes. The source revision continues identifying the original executable. This document records the subsequent manifest change.

Both profiles are checked before replacement. Each file is replaced atomically, with the manifest first. The four files are not a single transaction. An interrupted pair fails closed on manifest mismatch. Keep both paused and reconcile before resuming the same approved transition. Unexpected bytes or permissions require review. Never force or reverse automatically. Verify each operation independently through its existing owner readiness procedure before allowing requests. Preserve existing receipt IDs during reconciliation.

Offline SQL and PL/pgSQL parsing, ledger generation and check, type checking, lint and 54 focused tests passed. Public artifact hashes matched. In-memory fixture checks covered interrupted replacement, repeat execution, unchanged disabled flags and modified runner denial. No migration, host replacement or live logging test was run by Cipher. The guarded application diff now includes 111 through 126. Refresh release evidence after integration with main. This repair does not clear release or rehearsal gates.

## Grouped pilot decision | WU-1634, WU-1648, WU-1651, WU-1662

December 30 Chicago, after the plan changed. Preserve the WU-1633 schema, WU-1647 contract, typed operations and the 114 and 120 receipts. The review branch includes the unmerged foundation and collection work through 400b254a. The pilot pairs LCS and USPS (WU-1657) to exercise trade references without authorizing a trade save. Other adapters remain disabled. WU-1663 still depends on WU-1661 and live WU-1662 acceptance. No cutover, publication or scheduling change follows from this preparation.

### Current evidence and retirement

Both existing branches recorded 124 through 129. The 129 ledger matched the repository. Neither branch had pilot receipts, active standalone LCS sessions or the new group. Only development had the standalone bootstrap marker and LOGIN expiring March 31, 2027 04:40 UTC. Its control was disabled. Production had NOLOGIN. LOGIN proves no private enrollment. Preserve migrations 124, 125 and 127 through 129, their ledgers and bootstrap audit. Never rerun them or continue the old enrollment.

The prior development manifest SHA-256 was 42adb3c0a0f0813bb5ba3e2277fae268b9b46443b97a7fcbbff9b863eabe5fe5 with no standalone sudo rule. Keep this installation untouched. WU-1664 must inventory xp_lcs_api, xp_lcs_private, xp_lcs_owner and xp_lcs_runtime_dev/prod, their grants, controls and callers, the lcs-dev artifact, service, private and audit directories and legacy gate tests. WU-1665 can retire them only after zero dependencies and sessions, accepted recovery, evidence retention and approved forward SQL. Preserve dojo.xp_lcs_save_v1, domain data and receipts used by the successor.

Existing Bricks and CardAttack manifest hashes respectively were e4087ecada909449666d5520ae6bb47c4ea7454fac1b92d4601cf6f5ad258b1c and e94eb9f5605f2bc4d75ef5c3f8c2c6fd1fc7e90db5726cc922d67c0a6518e7b4. Both targets showed 1 and 13 receipts respectively. Production role deadlines were March 26, 2027 01:35 and 04:47 UTC. Development copies remain excluded. Verify these profiles, effective permissions, audit and receipt continuity before and after every stage. 130 repeats the 126 policy checks. Do not reinstall either legacy bundle.

### Only current owner step after review

1. In the existing development DataGrip admin connection run [130_experiences_group.sql](../db/migrations/130_experiences_group.sql) as one complete file. Expect a committed disabled group and two disabled operations. Development gets one random disposable initial credential with a 90-day deadline and a bootstrap audit marker. No human entry at this stage.
2. Only on success run [130_record_applied.sql](../db/operations/130_record_applied.sql) in full. Expect one matching applied record. Stop on error, uncertainty or partial completion. Cipher checks the catalog, receipts and ledger read-only. If only recording failed, reconcile effects before ledger-only recovery. Never replay successful setup.

Production is a separate approval after verified development. The same two files in order leave production NOLOGIN without a credential. The pilot rejects production independently. No other owner action now.

### Security and operating procedure

One group login can call eight fixed routines. A leaked credential could invoke every enabled sibling directly. No host-only restriction protects that case. Separate NOLOGIN owners execute 114 and 120 with limited rights. The postal owner needs UPDATE(id) on dojo.tcdb_trade for 120's FOR SHARE row lock. That privilege is material if an owner or routine is compromised. No exposed path updates trades, and the login receives no table access. Recheck exact application ACLs, body hashes, native and dependency pins before invoking a definer. Never broaden the existing managed defaults.

Each operation needs its own matching approval in the root policy and database. A save locks group and operation controls through commit. A stop waits for existing transactions, so reconcile their receipts. An approval change requires a stop and drained sessions. Migration 132 checks for connected group sessions at enablement. The guard checks the backend identity and requires a transaction started at or after approval. It cannot see the backend start time. On rotation fence the group, close connections, remove stale approvals, verify zero sessions, rotate privately once, renew both deadlines within 90 days and issue fresh approvals only for the reviewed subset. A group stop changes only experiences_private.enrollment.enabled to false under a reviewed pair. Preserve the other groups. Revoke the login separately on compromise.

For “disable LCS”, remove only card.lcs.save.v1 from the host approvals under owner control. If already disabled in the database, skip SQL. For an active development approval Cipher uses the exact approved_at returned by health with `node scripts/automation/prepare-lcs-stop.mjs <UTC-time>`. This generates and checks the next local pair for review, pinned to that approval and development. Verify numbering against both ledgers, preserve the sibling and follow the manual procedure. Never use this development procedure for a production incident.

### Status and later stages

After 142 the [launch guide](experience-launch.md) governs enrollment. The health query checks the closed 142 configuration and both groups. Earlier pilot refresh and recovery instructions below are historical. Stop on a changed profile and reconcile before using any recovery procedure.

For “show writer health” emit the fixed SELECT with `node --import tsx scripts/automation/writer-health.ts` and run it through read-only Neon on each existing branch. Use `--before` only on targets awaiting 130. For “prepare renewals due within 30 days” add `--renewals`. Report the earliest applicable deadline per group and environment, skip copied, pending and disabled entries and stop on drift. Repeat after each completed stage. On December 30 the live pre-130 renewal checks both returned “No action needed”. Database status cannot establish host readiness. Run from the actual host where root ownership is visible. The command checks installed public manifests and files, including the launchers. A sandbox mapping root to nobody produces unverified status. Never read secrets.

After database verification, build from clean source with `node --import tsx scripts/automation/build.ts --domain experiences-dev`. Verify review.json, source, dependency, guard, launcher and installer hashes. The trusted installer's `--stage-experiences-dev` path stages one isolated service, empty approvals, disabled policy and audit under /var/lib. It adds no launcher in PATH, sudo rule or credential. Stop on any partial installation and inspect before resuming. A later separately reviewed private step can use the [create-only helper](../deployment/experiences/store-development.py) once per group. It cannot replace a credential. Do not distribute a private entry point until the installed manifest is verified.

Offline fixtures cover both envelopes, one enrollment, replay, independent readback, lost reply, stale host approval, disabled sibling and group stop. SQL parsing and mocks cannot demonstrate database enforcement. James must still prove direct denial on the real group connection after disablement, unauthorized sibling and cross-group denial, stale sessions, expiry and rotation, wrong target, extra grants, changed helper, concurrency, rollback, replay and independent domain readback. Verify actual TLS, owner and caller, private policy, host audit and receipt counts. Run LCS first, then approve USPS on the same installation with no new credential, host entry or deadline. Require the earlier matrix, repeated draft generation and publication checks, correction history, recovery window and release compatibility evidence before WU-1663. No agent initiates these writes.

### Reproducible pilot evidence

The build under review is 472e598c623c10367a0978022f8ba1c53d224ce0. The [130 pair metadata](../db/operations/130_record_applied.json) fixes the exact input and output checksums. The following SHA-256 values identify the development candidate only. They confer no installation or activation approval.

| Item                       | SHA-256                                                          |
| -------------------------- | ---------------------------------------------------------------- |
| Clean Experiences manifest | 076fc9e3f49608fad94305c78507fd811958d44f570c379e9f66577ad310f88c |
| Installer                  | 666b7697dd7a6a7fcb07889ccc6f33ff157604185eb069308a251a2196fd270b |
| Private create-only helper | 9e47ed3e2d6adbdb83b22e63eb1e6396848ca699b81902bd25dae7a7d50e221a |

The grouped manifest names exactly card.lcs.save.v1 and experience.postal.save.v1. Its runner hash covers the [compiled catalog](../scripts/automation/experiences-catalog.ts) and [development pins](../scripts/automation/group-inspect.ts). The table and column inventory contains 145 permissions. The catalog checks 12 function definitions, with exact LF and CRLF body variants. The native and dependency fingerprints are projections pending execution under the real identity.

The canonical, assertions and ledger passed SQL and PL/pgSQL parsing. The offline manual migration check reproduced the ledger. The prior-state checks and both readback projections ran as SELECTs against both branches. Substituting prior roles in a catalog projection rejected the wrong policy. A synthetic SELECT in each environment returned one renewal for two siblings at exactly 720 hours, excluding a disabled entry and a healthy 721-hour entry. The real renewal result remained empty. No SQL effect, login, rollback, sudo installation, private credential or live access proof is implied.

Focused verification passed 59 Node cases, 40 Jest cases, four Python cases and two additional preparation tests. Run these from the repository root with the offline test environment. The stop tests generate SQL only inside a temporary fixture.

```sh
node scripts/manual-migration.mjs check db/migrations/130_experiences_group.sql db/operations/130_assertions.sql db/operations/130_record_applied.sql
node --import tsx --test tests/{group-development,protected-126,bricks-logging,cardattack-memberships,experience-operation}.test.ts
node --test tests/group-preparation.test.mjs
python3 -I -B tests/group-install.test.py
python3 -I -B tests/group-credential.test.py
npm run test:prepared -- --runInBand --runTestsByPath __tests__/{lcs-gate,lcs-disabled,card-capture,shop-capture,postal-capture,card-migration-digests}.test.ts
```

Repository verification passed with SKIP_DB enabled, including lint, typechecking, Prisma generation, 2,598 Jest tests and the Next production build. Six Jest tests were skipped across two skipped suites. No write-producing integration test was run.

### December 31 UTC | 130 verified

Both ledgers recorded the exact 130 digest, development at 06:00:44 and production at 06:01:45. Both catalog predicates passed. Neither environment had group approvals, group audit rows or an enabled standalone control. Bricks and membership receipt counts remained 1 and 13 respectively. Development recorded one bootstrap with role expiry March 31, 2027 06:00:19 UTC. Production remained NOLOGIN with no bootstrap. The development catalog, native and dependency fingerprints matched when evaluated for the group role from read-only inspection. Actual authenticated sessions and write proof remain outstanding.

After review James stages the disabled development artifact once with `bash deployment/experiences/stage-development.sh` from this checkout. The [owner entry point](../deployment/experiences/stage-development.sh) pins the exact local candidate above, verifies the protected installer copy and leaves that copy under /root. The optional `--check` only checks the two source hashes. Expect disabled staging with no credential, launcher in PATH or sudo entry. Stop on any failure and inspect before resuming. Never rebuild against a later commit and silently substitute its digest.

### December 31 | Development staged, private enrollment pending

Verified the installed manifest, five public files and protected parent ownership. The service has a nologin shell and no launcher in PATH. Bricks and membership public files still match. Both groups of pilot controls remain off with zero approvals, sessions and audit events. The development deadline matches the role. Production remains NOLOGIN.

The earlier helper digest is historical. The current [owner entry point](../deployment/experiences/enroll-development.sh) pins helper SHA-256 212a60b838fd52a490d51c4d7406e871a8dbb1f2e952da77625d118a3245039c. James runs `bash deployment/experiences/enroll-development.sh` from the review checkout. It verifies a root copy and the disabled policy before prompting, checks any existing file by metadata only and never overwrites it. Use the development hostname alone from the existing connection. Only after the host passes, privately set the Experiences development group password once in Neon if still needed. Reuse it on interrupted entry. Never reset standalone LCS or production. Stop on failure. Storing the credential leaves access disabled. Private authentication, live proof and separate approvals remain outstanding.

### Owner verification of disabled development access

James confirmed the credential metadata check passed. Storage does not prove authentication. The first diagnostic at 2ac44a80 used only the readiness functions. The current owner command below extends it. The [entry point](../deployment/experiences/verify-development.sh) verifies the public hashes and runs a temporary protected diagnostic under the existing service account with a clean environment. No new launcher, sudo rule or policy change. The [diagnostic](../scripts/automation/verify-disabled-development.ts) checks the disabled host policy, TLS, actual target and group permissions. A read-only transaction must receive 42501 OPERATION_DISABLED from both readiness functions. No save call or activation. Report only the final status. Stop on error and reconcile before any reset. Direct save denial and live write proof remain separate.

Offline reproduction from the repository root uses `node_modules/.bin/esbuild scripts/automation/verify-disabled-development.ts --platform=node --bundle --target=node22 --external:pg-native --outfile=.cache/verify-isolation-development.cjs`, then `bash deployment/experiences/verify-development.sh --check`. Stop on digest drift. Run `node --import tsx --test tests/disabled-proof.test.ts` for mock outcomes only.

### December 31 | Disabled authentication passed

James confirmed the owner diagnostic at 2ac44a80 passed in development. The shared login authenticated over verified TLS, the catalog matched and both readiness functions denied access. Independent read-only inspection afterward found both groups disabled across the two environments, zero operation approvals, group sessions, group audit entries, LCS receipts and postal receipts. Production remained NOLOGIN. Development expiry was March 31, 2027 06:00:19 UTC.

Next prove direct save denial while disabled, then seek separate development approval for card.lcs.save.v1 alone. Require a verified save, independent readback and identical replay with one receipt. Keep USPS off until that passes. Reuse the enrollment for the separately approved sibling and prove the LCS stop preserves USPS. No production authorization follows.

### Development only | Direct save denial before activation

Both branches were still disabled with zero approvals, sessions, audit entries and pilot receipts before the test. Production was NOLOGIN. James runs `bash deployment/experiences/verify-development.sh` once from the review checkout. No new installation, credential, host approval or SQL migration is needed for this test.

The updated owner diagnostic repeats the authenticated read-only checks. Then on the same private connection it starts a separate READ COMMITTED transaction with a two-second lock timeout. The 130 writing guard takes FOR SHARE locks before checking approvals. A read-only transaction would reject the lock before reaching the intended denial. The [direct test](../scripts/automation/disabled-proof.ts) calls only the two fixed save signatures with a reserved test UUID, empty invalid payload and zero fingerprint. It accepts only SQLSTATE 42501 with OPERATION_DISABLED for each call. The outer transaction always rolls back. An unexpected success, invalid payload error, lock timeout, wrong target or generic permission failure stops the proof. Agents run mocks and hash checks only.

Expect “LCS and USPS readiness and direct saves denied. Rolled back.” Report only the final status. Leave access disabled on failure. After success Cipher checks controls, receipts and audit counts independently. Only then review a separate LCS-only development enablement pair. Keep the host disabled through ledger verification. No production step or USPS activation follows from the denial test.

### 131 | Development LCS database approval prepared

James reported the exact direct-save and readiness denials and rollback for both pilots at edfa69d7. Independent read-only verification found zero approvals, sessions, group audit entries and pilot receipts on both branches. Bricks and membership receipt counts remained 1 and 13. Both 130 checksums matched, 131 was free and production remained NOLOGIN.

Only for the approved development rehearsal, James runs [131_experiences_lcs_dev.sql](../db/migrations/131_experiences_lcs_dev.sql) in the existing development admin console, then [131_record_applied.sql](../db/operations/131_record_applied.sql) only after success. Stop on error or uncertainty. Never repeat successful activation to repair recording. Cipher checks the effects and history independently before a separate host decision.

The first commit immediately authorizes direct use of the LCS database API by the development group credential. It opens the enrollment and only card.lcs.save.v1 with a unique public approval identifier. It preserves the original expiry. No new role, credential, host policy, launcher or sudo entry. USPS and standalone LCS stay disabled. No production action is requested. The production branch of the pair only verifies disabled state and supports later separately approved ledger parity. Release compatibility and live save acceptance remain open.

The [generated hashes](../db/operations/131_record_applied.json) matched offline regeneration. SQL and PL/pgSQL parsing passed for all three SQL files. The 26 preconditions were inspected as SELECT expressions in both branches. The inspector differs from the operator. The three operator-dependent expressions passed when projected for tullyelly_admin without switching roles. The actual files still enforce current_user. Run `node --test tests/{group-preparation,lcs-development-approval}.test.mjs` for offline scope, recording and stop tests. No agent ran migration or write tests.

### 131 verified | Owner-only LCS rehearsal

Both ledgers match 131. Development has exactly the LCS approval from 131, USPS off and the unchanged role expiry. Production remains NOLOGIN with both operations off. The [read-only aggregate](../db/operations/lcs_rehearsal_readback.sql) returned zeroes on both branches. Three Stars was active in development with no December 31, 2026 event. This is a synthetic rehearsal, never evidence of a personal visit. Exclude request 7c51af02-c41d-4a91-92ac-df7a94684ad8 and its event from migration comparisons, publication and any future promotion. It stays in development pending separately reviewed disposition.

James runs `/usr/bin/python3 -I -B deployment/experiences/rehearse-lcs.py` from this checkout. This explicitly permits a single persistent unrated development fixture marked WU-1662 development fixture only, followed by identical replay. No MDX, guest attribution, purchase or production write. Linux sudo may prompt separately for the protected policy window and each invocation. No Neon credential entry. The [owner command](../deployment/experiences/rehearse-lcs.py) verifies the [window helper](../deployment/experiences/lcs-window.py) before privileged execution. The service runner alone opens the secret. The window authorizes LCS for up to five minutes, without a sudoers change. The launcher is temporary. The helper restores the original disabled policy and removes the launcher on normal exit, timeout or pipe closure. A host crash or forced kill may require owner reconciliation. The short host deadline still applies. The development database grant remains in place.

Require both the restoration message and a verified replay. On any failure stop, preserve the request ID and inspect state before retrying. Cipher checks the aggregate on both branches. Expect development receipts, audits and verified fixture each equal to one, postal and sessions zero, production all zero. Verify host closure separately. USPS is still a later scoped decision.

Offline tests only: `python3 -I -B tests/lcs-window.test.py` covers policy isolation, expiry, restoration, interruption, conflicting replay and fingerprint mismatch. The fixed payload round-tripped through the strict envelope. No live runner call by Cipher.

### 132 | Failed first invocation and session visibility repair

James saw the disabled host policy restored followed by the generic stop message. The temporary launcher was absent. Both read-only aggregates showed zero receipts, group audit rows, fixture events and sessions. Development also had no event for the shop and date. No replay or new request ID. The original wrapper discarded nonzero runner output, so the precise reported error is unknown.

A separate deterministic blocker exists in 130. Inside the security definer the effective role is the operation owner. Neither owner inherits the runtime identity or has pg_read_all_stats. [PostgreSQL 17 statistics visibility](https://github.com/postgres/postgres/blob/REL_17_STABLE/src/backend/utils/adt/pgstatfuncs.c#L337-L445) restricts backend_start under the effective role. The old guard required a timestamp hidden from that role, so enabled readiness could still report disabled. The previous denial test alone could not distinguish this from a deliberate stop.

James runs [132_experiences_session_guard.sql](../db/migrations/132_experiences_session_guard.sql), then only after success [132_record_applied.sql](../db/operations/132_record_applied.sql). Development first. Repeat only after development validation and production approval. Stop on failure. Never repeat successful DDL to record history. The [offline metadata](../db/operations/132_record_applied.json) pins both files. Both targets must be drained with no pilot receipts and unchanged 131 approval state.

The repair replaces two private function bodies in place. There are no new privileges, credentials, roles, activation or expiry changes. The trigger clears the statistics snapshot before checking all connected login IDs on enablement. An existing session blocks approval. Calls must match their own backend PID and login OID and use a transaction started after approval. Enforcement of prior session exclusion moves to the drain at approval time. Do not allow reconnects during rotation. Keep the host fenced through commit and ledger verification. Recheck live stale-session denial with James before rollout.

All 27 preconditions passed as read-only catalog projections for the expected admin on both branches. SQL and PL/pgSQL parsing and pair regeneration passed. Offline tests verify both new body digests, denial behavior, error redaction and host restoration. The pinned 130 host will fail closed after 132. Hold the rehearsal until the matching reviewed artifact is in place. No live save proof, deployment or release compatibility clearance yet.

The clean candidate from 1170e7d85cb98b2831caa2af17b61713e2cb72c7 has manifest SHA-256 7e89ad116dc339fbe0d18aa347c0fb41051f7dbc9176d233ee6a5a11b1f0f58f. Only source commit and runner digest differ from the installed manifest. Keep the pinned build in the review cache. After database verification and separate owner review, the existing owner entry point accepts `--upgrade` for a disabled-only forward replacement. The privileged helper accepts only reviewed hashes, verifies unchanged runtime files, replaces runner and manifest before the disabled policy pin, and can resume a partially completed replacement. No secret is opened. Stop on unexpected state. Confirm the installed public hashes and disabled policy before considering a separate rehearsal with the original request ID.

### December 31 | 132 verified, disabled host upgrade pending

The 132 ledger matched the canonical digest in development at 18:44:40 UTC and production at 18:45:22 UTC. All 26 effect predicates passed as read-only projections for the expected operator. Only development LCS is approved. USPS remains off and production remains NOLOGIN. No pilot receipt or group audit row exists. Both the installed 472e598c and prepared 1170e7d8 file sets matched their respective pinned manifests. No temporary launcher was present.

James runs `/usr/bin/python3 -I -B deployment/experiences/rehearse-lcs.py --upgrade` in this review checkout. Expect “132 runner verified. Host remains disabled.” Stop on failure. Check the installed manifest and public files independently before the separate owner save rehearsal. No SQL or password change is needed.

### LCS replay verified | USPS development approval prepared

James confirmed the 132 rehearsal succeeded. The temporary launcher was absent. Independent readback found one development Three Stars event on December 31, 2026, one matching synthetic visit, one receipt and one audited approval. No postal receipt or runtime session remained. Production had zero pilot events for that shop and day, zero receipts, zero group audit rows and NOLOGIN. Both 132 ledgers matched. Exclude the synthetic visit from historical comparisons and publication.

James runs [133_experiences_postal_dev.sql](../db/migrations/133_experiences_postal_dev.sql) then only after success [133_record_applied.sql](../db/operations/133_record_applied.sql). Development first. Repeat the same pair in production only after development validation and production approval. Stop on any failure. Never replay the migration to repair recording. In development the first commit immediately allows the group login to call the USPS API alongside LCS. The production path verifies disabled state. No host policy change, credential, installation, grant, deadline change or data capture is part of this pair. The original LCS approval, deadline, request digest, receipt and matching audit must survive.

All 27 prior-state predicates passed as read-only projections for the DataGrip operator on both branches. SQL and PL/pgSQL parsing, [offline checksum checks](../db/operations/133_record_applied.json), both typed envelope checks and seven offline window tests passed. The owner execution and live USPS replay are pending. No release approval follows.

After verified recording, the same [owner helper](../deployment/experiences/rehearse-lcs.py) with `--postal` opens only the USPS host window on the existing runner. The separate synthetic request 29a6ca96-901a-4af5-abf1-e333d580fc00 targets Menasha, WI on December 31, 2026 with no trades or ratings. Exclude this request and resulting event from publication and production promotion. Verify a single receipt, matching facts, no trade links, independent replay, unchanged LCS and disabled host before a separate scoped LCS stop.

### December 31 | 133 verified, owner USPS proof pending

Development recorded 133 at 19:46:22 UTC and production at 19:46:50 UTC. Both digests matched. All 26 effect predicates passed when projected for the expected operator. Both development approvals are enabled with the original March 31 expiry and intact LCS fixture. Production stays NOLOGIN with both operations off. The installed manifest and owner helper pins matched and the temporary launcher was absent. Seven offline tests passed.

James runs `/usr/bin/python3 -I -B deployment/experiences/rehearse-lcs.py --postal` once from this review checkout. Expect host restoration and verified USPS replay. Stop on error. Before rehearsal the [postal readback](../db/operations/postal_rehearsal_readback.sql) found zero matching office events, postal receipts and group sessions on both branches. Afterward expect one development office event, one verified postal fixture, one receipt per pilot, two audits and zero sessions. Production should still return all zeroes. Check LCS independently before a scoped stop.

### December 31 | USPS verified, 134 prepared

James reported successful USPS rehearsal. Independent readback found one Menasha stop without trades or opinions, the Three Stars visit intact, one receipt per pilot, two audits and zero active group sessions in development. Production had no pilot data. Both 133 checksums matched. All 27 preconditions projected for the expected operator passed on both branches. SQL and PL/pgSQL parsing and offline ledger checks passed.

James runs [134](../db/migrations/134_disable_lcs.sql) then only on success [its ledger](../db/operations/134_record_applied.sql) in DataGrip, development first. Stop on error and reconcile before any retry. Repeat after development validation and production approval. Only the pinned development LCS approval is cleared. USPS keeps its approval and production stays disabled.

After independent ledger and effect verification, James alone runs `bash deployment/experiences/verify-sibling.sh` from this checkout. With the host policy disabled, the development diagnostic requires exact LCS denial for readiness and direct save, checks the original USPS approval and verified receipt, replays that same request and compares readback in one session. It rolls back on success or failure. Stop on any error. Recheck both fixtures, audit counts and drained sessions before any later enrollment change. No production probe or writer activation.

### December 31 | 134 verified, independent denial test pending

Both ledger rows matched the [canonical checksum](../db/operations/134_record_applied.json) with applied status and no error. Development recorded 134 at 20:36:48 UTC and production at 20:37:24 UTC. All 26 [effect checks](../db/operations/134_assertions.sql) passed on both branches in read-only projections for the expected DataGrip operator. Development retained both receipts and audits with LCS disabled and USPS enabled. Production retained neither pilot data nor enabled operations. Both groups had zero sessions.

The development diagnostic bundle, installed Node executable, manifest and guard passed checksum verification. James still needs to run the owner diagnostic above to demonstrate denial and replay through the same login. No SQL rerun is needed.

### December 31 | Independent LCS denial verified, 135 prepared

James reported successful development LCS denial and USPS replay through one login. Independent inspection after rollback found one receipt per workflow, two audits, unchanged Three Stars and Menasha facts, zero group sessions and no production pilot records. All 26 effect checks for 134 passed on both branches.

The original 135 group stop at 119f9b9e failed before the update. Do not run that SQL, its ledger or the group denial diagnostic. Neither branch recorded 135. A development reset is not evidence that a group stop worked.

## Development refresh recovery

James confirmed the intentional reset. Neon reported development reset at 2026-12-31 23:44:08 UTC from production at 23:43:49 UTC. Development kept its branch ID but inherited the production binding, disabled role and exact 134 ledger timestamp. The previous development login, bootstrap event, both receipts and both audits were absent. Both operation approvals were empty. The failed transaction cleared. Preserve unrelated testing and existing private host files.

### Owner step for this reset

Discard old DataGrip buffers, including the old ledger with the same filename. Open both files fresh. In development run [135 reconciliation](../db/migrations/135_reconcile_experiences.sql) in full. Only after success run [135 recording](../db/operations/135_record_applied.sql). Stop on error. After development validation and separate production approval the same pair only checks the production profile and records history there. The [manifest](../db/operations/135_record_applied.json) binds both files.

Only on the exact disabled development copy, clear any inherited password on the local NOLOGIN role, rename it to the development name to preserve the reviewed schema and eight function grants by OID, and bind the singleton locally. No password input, deadline, login, group enablement or operation approvals. No private install, credential read, host change or test data write. A matching disabled local binding needs no role change. Never rename an active production role. The other groups and paused standalone LCS stay untouched.

### Before each grouped writer handoff

1. Cipher checks Neon branch ID, parent, last reset and ledger against this checkout. Run the SELECT emitted by `node --import tsx scripts/automation/writer-health.ts` read-only on both targets. Check binding, sessions, expiry, approvals and fixture counts. A copied ledger does not establish local provisioning. Copied Bricks and Relationships controls in development remain excluded. Pending groups have no local grants to recover.
2. For a healthy local binding skip provisioning. For the exact disabled Experiences copy inspect the live role dependencies, prior history and missing evidence. Stop for any live login, approval, unexpected grant, unrelated role dependency, active group session, conflicting ledger, partial binding or unknown target. A refresh from a future active production profile requires separate review. Never convert copied operating authority into local authority.
3. When a new pair is needed, verify the next slot on both targets and in Git. Cipher runs `node scripts/automation/prepare-experiences-refresh.mjs` offline once for the next free number, then `node scripts/automation/prepare-experiences-refresh.mjs --check NNN` with that number. The generator pins all predecessors from 130 and the reviewed catalog. Review drift and recheck the generated preconditions on both targets before handing off. Never run a recorded migration again or add history for an earlier unexecuted file.
4. After an uncertain commit inspect the binding, role and ledger first. If the canonical change succeeded and only recording failed, reconcile and complete just the matching ledger. If both match, skip both. If another reset intervened discard stale instructions and start from live identity again.
5. Verify zero group sessions, disabled local NOLOGIN, empty approvals, intact protected rights, unchanged production, matching checksum and no invented audits. Private enrollment and any later activation remain separate owner actions. Verify the installed manifest before deciding whether existing development material can safely be reused. Rehearse fresh development requests and independent replay before retesting a group stop with an approved sibling.

### Preparation evidence

Both live reports showed zero Experiences sessions. Development flagged the copied binding for both pilots. Production reported both disabled. All 29 precondition predicates passed in read-only projections using the expected DataGrip identity. SQL and PL/pgSQL parsing, offline ledger verification and simulated next-slot generation passed. Role alteration, live postconditions and recovery rehearsals remain unrun. No release clearance follows.

### January 1 UTC | 135 verified, 136 pending

Both ledgers match 135 with applied status and no errors. Development recorded it at 01:22:58 UTC and production at 01:25:19 UTC. All 28 effect checks passed in read-only projections for the expected operator. Each role was NOLOGIN with its own branch binding, zero group sessions and both operations off. Development health now reports private enrollment pending.

The reset changed the two owner dependency fingerprints. Both match production. Each owner retains direct non-public execution only on its own typed save. All three native fingerprints remain unchanged. The [group inspection](../scripts/automation/group-inspect.ts) and 136 pin the refreshed values. The installed runner still uses earlier fingerprints. Preserve the disabled host until its separate owner upgrade.

James runs [136](../db/migrations/136_experiences_dev_login.sql) then only on success [the ledger](../db/operations/136_record_applied.sql) in development. Stop on failure. Repeat only after development validation and production approval. All 31 preconditions passed read-only projections on each target. SQL and PL/pgSQL parsing and [checksum verification](../db/operations/136_record_applied.json) passed. No live execution by Cipher.

Only development sets LOGIN with a null password and records the pending private step. The development deadline stays March 31 at 06:00:19.647403 UTC. Production stays NOLOGIN. No group enablement, approval, private file replacement or test write. After independent verification James must separately complete private group authentication and verify denial. Do not run the historical create-only helper or reuse old rehearsal approvals.

### Disabled development host candidate after 136

Built offline from clean 925e146d6bfc1d64158236de6f4d0179b6e1d8ba using the Experiences build above. Manifest SHA-256 75684ac23bd0fbdcfa6913526f1b7af97bbf7d8b0f9d65f9108664f1fdd74f77 changes only source commit and runner SHA-256 8b340a39e2f8e6dd4a21af6b5e35178daf21e1c439443932bc3dc40c435343b3. The previous runner remains installed. The candidate and bundled denial proof matched offline checks. The historical rehearsal windows are closed.

## Development rebind after 136

January 1 UTC. Development recorded 136 at 01:30:24 and production at 01:30:53. Both ledgers match the canonical SHA-256. All 30 effect checks passed in read-only projections for the expected operator. Development has the original March 31 deadline and login eligibility. Production remains NOLOGIN. Zero active operations and no group sessions were observed. The installed and candidate manifests matched their respective pins. The temporary launcher was absent.

### One approval for the group

The manual rebind at c7369635 is withdrawn. Do not run an old copy, paste a password, reset it in Neon or repeat 136. One approval concerns only the disabled Experiences development identity. LCS and USPS retain independent operation approvals. Recovery cannot renew the March 31 deadline, activate a writer or repair production. WU-1680 owns renewal separately.

At 136 the [offline inspection](../scripts/automation/recovery-inspection.mjs) emitted one SELECT with no authentication attempt. The current version targets 138. Run `node scripts/automation/recovery-inspection.mjs` and inspect that SELECT through the read-only connector on both branches before any owner handoff. The pinned 136 files supply 30 effect predicates plus the exact ledger check. Unknowns fail closed. Operator privilege checks project the expected DataGrip identity. They do not attest a live administrator session. Recheck actual session identity separately at any future privileged operation. No failure positions were returned on January 1 UTC. Production was excluded. Development was disabled with authentication unproven.

### One-time development recovery

Neon rejected the precomputed verifier at COMMIT. James approved one automatic development credential replacement for the pinned disabled post-136 issuance. Discard both old SQL buffers and stop any previous helper. Never use this to reverse a revocation.

1. From the review checkout run `bash deployment/experiences/rebind-development.sh --replace-136`. The owner command checks the installed runner and disabled policy. If the stored login passes the denial proof, stop there. Only a verified TLS password rejection permits replacement.
2. Only if prompted, run the complete temporary `/tmp/wu1662-replacement/01-replace.sql` within seven minutes in a fresh development admin console with no transaction open. Wait for successful COMMIT even if a result appears earlier.
3. Paste only the encrypted `recovery_envelope` cell from that run into the waiting hidden terminal prompt. Keep it out of chat and clear the clipboard. There is no second file, ledger change, renewal, activation or production action.
4. On any error stop and roll back any open transaction in that console. Never replay on uncertain commit or failed delivery. Cipher checks the receipt, sessions, gates, expiry and audits on both branches before further action.

The [coordinator](../deployment/experiences/rebind-development.py) checks the 136 assertions before and after the role change. Neon generates the random password and encrypts it for the [service helper](../deployment/experiences/seal-development.py) using its ephemeral key. The SQL file contains no password. Only experiences_runtime_dev changes. Receipt `WU-1662:dev:136:recovery` records the database step with host pending. No administrator login is installed on the host.

The protected pipe supplies the candidate for a fresh TLS check of the branch, catalog and expected LCS and USPS readiness and direct save denials with rollback. The coordinator rechecks host state before atomic installation and repeats the stored proof. Failure after database commit can leave the host out of sync. Keep both gates closed and reconcile independently.

Run `bash deployment/experiences/rebind-development.sh --check` for offline pin checks after building the diagnostic as above. Offline fixtures cover failed authentication and host drift. Live replacement and denial proofs require James.

### January 1 UTC | Recovery verified and group stop prepared

James confirmed success with 2deee98f, including the stored login proof. The independent SELECT now checks the replacement receipt separately from the rebind event. All 32 checks passed on both branches. Development has one matching replacement, the unchanged March 31 deadline and zero sessions. Production has no replacement, no login eligibility and zero sessions. Both operations and both groups were disabled. Do not repeat recovery.

At 03:05 UTC neither branch needed renewal. Production Bricks and CardAttack database controls were enabled and their public artifacts matched. Their copied development controls were excluded. No private authentication was attempted by Cipher.

### Group stop rehearsal after recovery

Only James runs these files. Before preparation both branches ended at 136 with slots 137 through 139 unused. Leave the host disabled. A reset or mismatched state requires reconciliation. Never replay a successful transaction to repair its ledger.

1. Run [137](../db/migrations/137_group_stop_rehearsal.sql) in development and only after commit run [its ledger](../db/operations/137_record_applied.sql). Development stages a fresh LCS approval and checks the enabled group inside the transaction. It switches off only the group before commit. Other sessions never see an enabled group. USPS stays off. No login, grant, deadline, pilot data or host changes.
2. After independent verification of the committed group stop and retained LCS approval, James runs `bash deployment/experiences/verify-development.sh` from the review checkout. Require fresh TLS, both readiness and direct save denials and rollback. Cipher checks zero sessions and unchanged receipts, audit and approval. The retained approval distinguishes group denial from individual revocation. This cannot demonstrate draining a live in-flight save.
3. Only after that evidence, [138](../db/migrations/138_clear_stop_approval.sql) and [its ledger](../db/operations/138_record_applied.sql) clear the exact rehearsal approval while the group stays closed. Never reopen the group with a stale approval. After verified development results and separate approval, production follows the same file order. Production verifies controls and records history only. No production host step.

Both pairs include the prior history and recovery evidence, pinned permissions, clock, branch, owner, session and operation checks. SQL and PL/pgSQL parsing and offline ledger checks passed. No live execution or application release approval is claimed.

### January 1 UTC | 137 denial verified, 138 retry

James confirmed the development denial diagnostic. Independent readback found the exact 137 checksum and LCS approval, disabled group, USPS off and zero sessions, pilot receipts or group audits. Production 137 and development 138 each encountered transaction timeout 25P04 before commit. Production remained at 136 with no approvals. Development retained the rehearsal approval. Neither branch recorded 138.

Discard stale copies of both 138 files. Only unapplied 138 changed. Both transactions now allow 180 seconds total while retaining the 2-second lock and 30-second statement limits in the assertions. Longer transactions may hold locks longer. Use the development pair in step 3 above, checking for successful commit before recording. Stop on failure. Keep production on hold. Preserve the exact 137 bytes for any separately approved production attempt.

## Cleanup through 138

January 1, 2027 UTC. Development recorded 137 at 03:14:57 and revised 138 at 03:47:24. Production recorded 137 at 03:50:07 and revised 138 at 03:50:35. All four entries matched the reviewed SHA-256 files with applied status and no ledger errors. Both environments passed all 33 checks. No further migration or credential action is due.

- Run `node scripts/automation/recovery-inspection.mjs` offline and use the generated SELECT through read-only Neon on each branch. Checks 1 through 31 project the pinned 138 effects for the expected operator, 32 requires the exact 138 ledger and 33 checks effective EXECUTE rights across the three API schemas and excludes the old LCS login. The report is specific to the 138 baseline. Later migrations require fresh evidence.
- Both groups were off with no approvals, sessions, group audits or pilot receipts. Development retained its March 31 deadline. Production Experiences remained NOLOGIN. Bricks and CardAttack had one and thirteen receipts respectively on each branch. Production public files matched. Exclude copied development controls from renewal. No active profile was due within 30 days.
- Run `node scripts/automation/rehearsal-boundaries.mjs` for a SELECT using literal timestamps and the time predicates from 132. Nine cases passed per branch, including the approval instant, a transaction one microsecond too old, expiry at the check, missing approval and mismatched deadlines. These fixtures and catalog checks do not invoke protected operations.

Remaining live evidence includes connected-session rejection during activation, an in-flight save during stop, expiry enforcement against a real session and attempted cross-group calls. The pre-reset approvals are not reusable. Keep these cases pending a separately approved development window. No conclusion about other collection readiness or production release follows from this pilot.

## Development isolation check

James runs `bash deployment/experiences/verify-development.sh` once from the review checkout. No DataGrip, approval change, new password or production action. Stop on any failure. Only report the final status lines.

The existing diagnostic verifies the protected development files, disabled host policy, TLS, actual development identity and catalog. The [isolation check](../scripts/automation/isolation-proof.ts) uses a read-only transaction and null arguments for the Bricks save and CardAttack membership entry points. It requires SQLSTATE 42501 and the exact schema denial for each. A missing function, a read-only error, a different denial or successful access fails the check. No legacy login is used. The separate LCS and USPS direct denial proof still needs a rollback transaction that permits row locks.

Expected output after both checks complete

```text
Bricks and CardAttack schema access denied. Rolled back.
LCS and USPS readiness and direct saves denied. Rolled back.
```

Cipher repeats the 138 read-only inspection after success. Before the check both branches passed 33 checks, with one Bricks and thirteen membership receipts each. The Experiences login had no USAGE on either legacy API schema. This exercise covers the Experiences-to-legacy direction only. No production proof, activation or renewal follows.

Build the diagnostic with the offline esbuild command above. Its bundle is separate from the historical 136 recovery bundle. Run `bash deployment/experiences/verify-development.sh --check` for public hashes only. The recovery command remains retired.

James confirmed both denial results with 9f8b8aea. Independent readback on each branch passed all 33 checks, including no remaining group sessions, approvals, group audits or pilot receipts. Bricks and CardAttack retained one and thirteen receipts respectively. This completes the development Experiences login test against both legacy schemas.

## Connected development session check

This owner-operated concurrency diagnostic attempts three guarded updates. No operation should become available. No migration, ledger entry, password change or production step.

1. Open [connected-denial.sql](../db/diagnostics/experiences/connected-denial.sql) in a fresh development admin console. Leave it unexecuted.
2. In the review checkout run `bash deployment/experiences/verify-development.sh --connected`. The protected login checks disabled access and holds a marked read-only transaction on one development backend for up to two minutes.
3. At the Connected prompt execute the entire SQL file. Require “Group, LCS and USPS activation denied” and successful ROLLBACK. Only then press Enter in the terminal. Expect both denial lines above. Terminal output alone cannot prove the SQL ran.
4. On error stop, roll back an open console transaction and cancel the helper. Never retry without readback. Cipher repeats the 138 checks after completion.

The script checks the branch, administrator, ledger, disabled controls, trigger identities and live session. Each probe must raise the exact drain exception. Unexpected success raises a different error, undoing the attempted update. Both operations remain disabled during the group probe and the group stays disabled during each operation probe. The final rollback releases the locks. This tests approval with an existing connection. An in-flight save and actual expiry remain unproven.

James confirmed the connected test at 07c5f6a8. The subsequent read-only inspection passed all 33 checks on both branches. The session was gone. Group and operation gates were closed, with no pilot receipts or group audits. Bricks and CardAttack retained one and thirteen receipts respectively. The transient trigger exceptions are owner-reported.

## In-flight denial check

Development only. This owner diagnostic uses two concurrent sessions. It takes temporary locks with all gates disabled. No control update, ledger, credential, production or activation step. James confirmed the four waits and denials at ac822bec. Independent inspection passed all 33 checks again on both branches. No group sessions, approvals or pilot receipts remained. The one Bricks and thirteen CardAttack receipts were unchanged. James confirmed the additional conflict and release checks in 5278d64c. The subsequent read-only inspection passed all 33 checks on each branch. No group sessions, pilot receipts, group audits or approvals remained. These transient waits and denials are owner-reported.

1. Reopen the updated [inflight-denial.sql](../db/diagnostics/experiences/inflight-denial.sql) in the existing development admin console with no open transaction. Do not run it yet.
2. Run `bash deployment/experiences/verify-development.sh --inflight` in the review checkout. At Waiting, run the entire SQL file within two minutes. The two sessions coordinate automatically.
3. Require “Four blocked saves, two group conflicts and two releases observed” and ROLLBACK in DataGrip and “Four save attempts denied. Rolled back.” followed by both standard denial lines in the terminal. On any failure stop, roll back any open console transaction and let the helper exit or cancel it. Cipher repeats the 138 readback before any retry.

The admin session takes a conflicting row lock on the group for each pilot and then on each operation separately. A temporary advisory lock signals each phase. The [helper](../scripts/automation/inflight-proof.ts) uses invalid payloads. The console must see its own backend blocking the marked client before releasing the lock. The helper must receive the exact disabled error and acknowledge it before the next phase. A timeout is a failure. Both sessions roll back.

In phases three and four each save holds the group row while waiting for its operation row. The admin verifies that the marked client holds a relation lock and excludes other potential row lockers. It then attempts the group stop lock with NOWAIT. Only the specific enrollment row conflict counts. Waiting here would risk a deadlock. After releasing the operation lock the admin must reacquire the group row within the lock timeout and release it before the next phase.

This tests both orders of contention on the group row during denied saves. It cannot prove that a stop waits for an already authorized save to commit. That order and live expiry remain separate cases. Do not infer authorization for them.

## Commit and readback failures

Run `node --import tsx --test tests/group-commit-window.test.ts` offline. The [transaction tests](../tests/group-commit-window.test.ts) call both pilot adapters and the shared write engine with separate mock sessions. Each has its own pending result. Only the simulated commit makes a receipt visible. A controlled clock drives the actual development policy check. These tests cover application behavior, not live database expiry or network failure.

| Event                                                                                          | Expected handling                                                                                                                       |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Host deadline reached after staging but before commit, approval changed or commit guard denied | Roll back. No verified success and no automatic retry.                                                                                  |
| Commit reply lost, matching receipt and facts found                                            | Verify independently and return the original result. Do not save again.                                                                 |
| Commit reply lost, authoritative read shows absence                                            | Retry at most once with identical request ID, payload and fingerprint. A second unresolved attempt stops with SAVE_UNRESOLVED.          |
| Commit outcome unknown and read unavailable                                                    | COMMIT_UNCERTAIN_READ_UNAVAILABLE. Hold the original request for reconciliation.                                                        |
| Commit acknowledged but access expired before readback or facts disagree                       | COMMITTED_READBACK_UNAVAILABLE. The save may already exist. Keep the original request ID and check the receipt and facts independently. |

On an unresolved result retain the operation, environment and original request ID. Do not issue a new ID, infer absence from a failed read or reopen access for a retry. Reconcile the original fingerprint, audit, receipt and domain facts on the correct branch. A conflict requires review. A matching result is already saved. No MDX, publication or correction follows automatically.

## Development decision

No more disabled rehearsal commands are due. The observed lock conflicts happened during denied saves. They cannot establish successful commit ordering. The previous approved pilot saves predate the reset and their approvals cannot be reused.

James waived the following proposed discretionary exercise on January 1. The former proposal was one development-only LCS rehearsal with a fresh request and fresh approval. Keep USPS and production closed. Use the existing grouped credential with no renewal, rotation, expiry change or additional grant. Prepare the stop and recovery path before opening any access. The owner would stage a synthetic visit, pause after the successful save function returns but before commit, start the group stop and require evidence it is blocked by that transaction. Release commit, verify the stop, restore the disabled host and independently reconcile exactly one visit, receipt and audit. If the stop wins before readback, apply the committed-readback procedure above. A lock timeout, mismatched backend or ambiguous result stops the rehearsal.

No activation or fixture write is authorized by this plan. A real expiry test remains separate. Preserve the current March 31 deadline and keep the expired-session case pending the renewal decision. WU-1663 remains on hold.
