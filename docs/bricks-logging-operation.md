# Secure Bricks automation; WU-1409

Status: development canonical 105 committed and disabled; its ledger recording
needs the line-ending repair below. Production and 106 remain unapplied. The revised WU-503/WU-1409 descriptions supersede
all previous instructions to enroll an application/admin URL or the old digest.
`bricks:configure` now rejects enrollment. Do not approve or enable the earlier
same-user implementation. WU-1408's remote clients, optional ratings and completion
history are not implemented here.

## Boundary and invocation

The checkout contains an unprivileged JSON adapter. It can preview MDX locally or
invoke exactly `/usr/local/sbin/tullyelly-bricks` through a restricted sudo rule.
It cannot read the runtime secret, write policy, installed program or audit file.
No SQL, URL, actor, environment or credential is accepted in a request. A complete
explicit log needs no second technical confirmation after activation. Missing
facts and conflicting daily totals still require a question.

The separate `tullyelly-bricks` OS identity has a locked shell and no admin group.
Its root-owned installed bundle, Node binary, dependency lock, launcher and policy
are outside the checkout. The kernel/sudo-authenticated original UID identifies
the owner; the database derives the actor from the isolated session login and
trusted enrollment, never from JSON. Root policy is re-read every call and before
commit. The installer refuses existing passwordless elevation; its narrow rule
accepts no arguments and disables cached general elevation. Root is a trusted
administrator, not an authority available to the adapter. The service group must
have no caller members. OS policy drift blocks operation.

| Principal                                    | Allowed                                                                                                | Denied                                                                                                              |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Checkout / model                             | Named JSON operations; draft MDX                                                                       | Secrets, policy editing, SQL, self-approval                                                                         |
| `bricks_runtime_dev` / `bricks_runtime_prod` | CONNECT to approved DB, API schema USAGE, four typed routines                                          | Direct tables/columns/sequences, DELETE, CREATE/TEMP, role membership, other databases, unrelated callable routines |
| `bricks_routine_owner`                       | NOLOGIN; narrow domain reads/inserts, bags update, lock columns, receipt insert, existing audit append | Admin flags, inherited memberships, domain table ownership, deletes, audit/receipt edits                            |
| Root installer / SQL owner                   | Reviewed installation, enrollment, revocation                                                          | Delegating unrestricted commands or exposing secrets to the agent                                                   |

Standard PostgreSQL catalog reads and safe native primitives support the protocol
and readiness inspection; they are not a general SQL tool. The approved effective
native routine set and server version are fingerprinted independently. Unexpected
native privileges, version changes, function bodies, owners, search paths, public
execute, target roles, RLS, triggers or direct grants stop the writer. The caller
never receives a database connection. No generic SQL fallback exists.

Named APIs are `health_v1`, `bricks_read_v1`, `bricks_save_v1`, and
`commit_check_v1`. The development role additionally receives a fixed rollback
probe; the production role cannot execute it. PostgreSQL grants are committed
atomically, functions have a trusted fixed search path, and runtime roles cannot
enter the private schema. The function owner locks rows but does not modify
curated header metadata. All operation data reaches the routine as bound values.

## TLS and artifact verification

The runner never uses the application pool. It constructs an explicit `pg.Client`
configuration from a root-owned structured secret. URL/query options and extra
fields are rejected. Certificate chain and hostname verification are mandatory,
with TLS 1.2 minimum and channel-binding support enabled. Ambient PG, Node, loader and CA overrides
are removed by the fixed launcher. The private host must match a SHA-256 pin for
the independently inspected endpoint or its approved pooled equivalent. Branch,
project mapping, database, restricted session login and owner binding are checked
on the connected client before any domain write and again before commit.

The artifact includes bundled dependencies, the launch code, a protected copy of
the existing trusted Node runtime and the lockfile. Its manifest is approved
outside the checkout; the installer rejects dirty-source artifacts. Installation
copies to root-controlled staging before checking hashes. A checkout edit, an
old same-user policy or a locally recomputed digest cannot approve new code.
Changes to the installed bytes or effective database policy stop execution.
Dependency/runtime upgrades require a new reviewed artifact; never silently repin.

## Durable history and automatic recovery

Each versioned request has a stable UUID and canonical-payload fingerprint. The
adapter derives an ID for ordinary requests; an explicit `requestId` can resume
an existing logical request. The database serializes by request and set, validates
typed fields again, preserves existing unique keys and inserts the receipt plus
an append-only entry in existing `dojo.audit_log` in the same transaction as facts.
Failures roll back all domain/receipt changes and record sanitized failure audit
separately. Receipts are private and immutable to the caller. Same ID/different
facts is rejected. Same confirmed facts under a new ID reuse the existing rows.
Status is narrative only; no completion field or unrated feature was added.

Only a missing header/day insert or a confirmed same-day bags replacement is
allowed. `replace.expectedBags` must match the locked previous value. Never add
bags automatically. Header name/case, tag, pieces, score and other dates survive.
An identical request returns its original receipt; verification checks current
facts too and reports a consequential later change for reconciliation.

One connected transaction uses bounded statement/lock/connect timeouts. If a
commit reply is lost, the runner opens a fresh authenticated connection and reads
the exact receipt and facts. A matching receipt finishes recovery without another
save. A verified absence permits at most one retry with the same request. An
unavailable or conflicting read stops; it never blindly retries or changes IDs.
Credentials are reloaded on each connection and no client pool survives the
request. Current role/enrollment checks also reject revoked pooled sessions.

A separately protected append-only application interface to a durable local audit
file records attempts, denials, errors and verified outcomes, including failures
that cannot reach PostgreSQL. Each append is flushed before success is reported;
missing/unwritable audit storage blocks writes. The directory denies service-user
rename/deletion; the fixed runner offers no history-edit operation. Root remains
the trusted retention administrator. Database audit and receipts remain the source
of committed changes. Keep receipts while replay is supported; do not automatically
expire them. Retain minimal failure records for 90 days or until incident review;
root-operated rotation/retention needs its own reviewed maintenance. Never retain
photos, OCR, prompts, credentials or unnecessary personal data in audit records.

MDX remains separate. The result contains actual IDs, stored score/activity,
outcome and copy-ready escaped text. The assistant uses the skill's
`requestDate`/`selectChronicle`, re-reads the matching draft, preserves authored
sections and places one owned block. Missing/ambiguous/unwritable drafts produce
pasteable MDX. Resume only editing after a successful save; never replay a write
to repair MDX. Preview bypasses the runner and has no database/audit side effect.

## Observed blockers; December 13, 2026

Read-only inspection of both existing targets confirmed migration numbers 105/106
are unused, the proposed roles/schemas are absent, and 30732 is not recorded at
inspection. Existing development is `br-crimson-fog-ae22ws22`; production is
`br-withered-snow-aea0yck6`, project `rough-bush-94516855`, DB `tullyelly_db`.

Both targets expose PUBLIC CONNECT on managed `postgres`/`template1` and PUBLIC
mutating native routines. The inspected `neondb_owner` connection has no grant
option on those managed databases or on the application-owned Bricks/audit
tables; 105 therefore requires the existing table-owner connection. Revoking a grant from a single new role cannot
override PUBLIC. NOINHERIT alone is insufficient. This is a concrete provider
blocker, not permission to weaken readiness, reuse admin credentials, create a
new database or change unrelated access.

105 installs disabled roles/routines and preserves existing effective database
rights while restricting application-owned defaults. 106 preflights the additional
managed grant authority, materializes existing roles' effective rights, removes
PUBLIC exposure and asserts preservation before enrollment. It fails atomically
without that authority. New/automation roles receive none of the preserved broad
rights. Structural dynamic DDL uses only quoted catalog identifiers; operational
routines contain no dynamic SQL. Future role/database creation must explicitly
review grants and may make readiness fail closed.

## Approval stages; owner actions only

Development canonical 105 is **applied**, its ledger entry is **not recorded**;
106 and all production SQL remain **prepared, not applied**. No credentials, installation,
activation, migration or real build are authorized by the ticket itself. Cipher
owns read-only checks, evidence, resumption and subsequent file preparation.
No new DataGrip connection is requested.

### Stage 1; review and disabled development installation

1. Review PR #749 and the two-file package. In the existing development DataGrip
   connection as the existing table-owning `tullyelly_admin`, run
   `db/migrations/105_bricks_automation_boundary.sql` completely.
2. Only after success run `db/operations/105_record_applied.sql`. Expected: matching
   ledger, private schemas, NOLOGIN restricted role, disabled controls, no build
   inserted. STOP on either failure; do not replay a successful migration to fix
   its ledger. Cipher verifies catalog definitions, hashes and permissions read-only.

### Failed 105 execution; catalog privilege check

The first development attempt failed with SQLSTATE 42809 because PostgreSQL
reordered an `AND` predicate and evaluated `has_sequence_privilege` on a TOAST
relation. The corrected file guards all type-specific sequence/table/column
privilege calls inside `CASE`; it does not weaken the privilege policy.
Read-only inspection after that attempt found no committed automation schemas,
roles or 105/106 ledger entries in either target. Read-only scans of all catalog
rows with the corrected expressions succeeded on both existing targets using the
inspection login; this is not proof of restricted-role grants or full migration
success. Dependent assertions, predecessor checks and ledger checksums are rebuilt.

A subsequent attempt reached the final definer-role check and failed with
SQLSTATE 42702: the local `r` record collided with a SQL relation alias. The
runtime-role record now has a distinct `v_runtime_role` name. All SQL blocks were
reviewed for local/alias collisions, with a regression check across both packages.
Read-only inspection again found no committed automation objects or ledger rows.
Full PostgreSQL routine execution remains unverified until the owner retry.

For either failed attempt, select **Stop** in DataGrip and execute `ROLLBACK;` in
that same console to clear its failed transaction. Then run the entire updated
canonical 105 file from disk, not the old console copy or only its final SELECT.
Only after complete success run its updated separate ledger file. Stop on a new
error and leave the ledger unrun; never automatically replay a committed migration.
DataGrip's editor inspection warnings are distinct from server execution errors.

### 105 ledger failure after successful migration; line endings

The owner subsequently completed canonical 105 in development. Read-only catalog
inspection confirmed all seven routines exist with expected owners, signatures,
security-definer policy and search paths. Their bodies exactly match the canonical
file with whole-body CRLF encoding from Windows DataGrip. The raw LF-only hashes
caused the ledger effect checks to reject them. The migration is already committed;
**do not rerun canonical 105** or alter its applied source/checksum.

The ledger generator and reviewed artifact now pin exactly two complete body
encodings: LF and CRLF. They still reject code changes, trimming, other whitespace
and mixed line endings; no broad normalization or comparison bypass is used.
The existing unrelated trigger retains its original single exact hash. Errors name
the mismatching routine. Regression coverage exercises both approved encodings
and rejects edits. Read-only execution of all seven corrected match predicates
passed on development, together with disabled controls, disabled clients, NOLOGIN
and absence of PUBLIC execution. No ledger row exists yet.

For this ledger failure: select **Stop**, execute `ROLLBACK;` in the same DataGrip
console, then run only the entire updated `db/operations/105_record_applied.sql`
from disk. Expected: one applied ledger row with canonical checksum
`efef0a337369779f6f9fec2fbabd594516757ec11960dcd17382be63b492fec3`.
Stop on a new error. Cipher verifies the recorded row read-only afterwards.

### Stage 2; managed grant authority and development enrollment

1. Obtain Neon-owner authorization for the exact scoped hardening in
   `db/migrations/106_bricks_runtime_enrollment.sql` through the existing provider
   support/owner channel. The current DataGrip role cannot alter all managed ACLs.
   Do not request an unrestricted runtime role or a new connection. The provider
   must supply reviewed execution/grant authority, preserving current roles' rights.
2. With that authority in the existing development connection, run 106 completely,
   then only after success `db/operations/106_record_applied.sql`. Expected: zero
   security issues, existing roles' access preserved, isolated development login
   enrolled for 90 days. No password or build is written by these files. STOP on
   missing authority, preservation failure, drift or either file failing.
3. Privately provision a distinct development credential for that restricted login
   using the existing trusted provider. Do not reuse an app/admin URL, retrieve a
   credential through Cipher or paste it into chat. This private provisioning is
   an owner approval boundary; tracked SQL never contains a password.

### Stage 3; protected local host and development proof

1. Cipher prepares `.cache/bricks-artifact/` with `npm run bricks:artifact` after
   the source is committed. Review `review.json`, manifest SHA, installer SHA and
   source revision. The artifact must say `sourceDirty: false`. The owner copies
   `install.py` to `/root/tullyelly-bricks-install.py`, verifies its SHA against the
   reviewed result **before executing it**, then runs:
   `sudo python3 /root/tullyelly-bricks-install.py /home/giannis/shaolin/tullyelly/.cache/bricks-artifact REVIEWED_MANIFEST_SHA`.
   This installs a locked service account and fixed sudo command, with both policy
   switches false. It provisions no secret. Existing broad passwordless elevation
   or service-group membership is a STOP condition; the installer preserves those
   rules and refuses isolation rather than altering unrelated access.
2. Enroll the development secret privately at
   `/etc/tullyelly-automation/bricks-secret.json`, root-owned mode `0640`, group
   `tullyelly-bricks`, using `deployment/bricks/secret.example.json` only as shape.
   Set `/etc/tullyelly-automation/bricks.json` `readEnabled: true`,
   `developmentProofEnabled: true`, environment `development`; keep write false.
   The private directory is root-owned `0750`, group service; audit is
   `/var/log/tullyelly-automation/bricks.jsonl`, service-owned `0600` in a
   root-owned `0750` directory. No general agent account may read these files.
3. James runs `npm run --silent bricks:log -- ready`, then
   `npm run --silent bricks:log -- development-verify`. The latter runs two bounded
   concurrent development probes. Expected: direct table/column/schema/role
   attempts denied; apostrophe/decimal round-trip, replay, conflict and replacement
   pass; fixture rows/receipts fully rolled back; only sanitized proof audits
   committed. No real existing set is a fixture. Sequence gaps are expected.
   Cipher reads and verifies committed proof audits and unchanged domain facts.
   Disable developmentProofEnabled afterwards. These database-writing probes are
   owner-operated and remain unrun by Cipher.

### Stage 4; production rollout and real acceptance

1. After development evidence and fresh review, approve the production structural
   change. Run canonical 105 then ledger 105 in the existing production connection;
   after provider authority is resolved run canonical 106 then ledger 106. Stop on
   failure, never replay successful SQL, and let Cipher verify read-only. Preserve
   any required protected release approval; no merge/deploy is implicit.
2. Privately enroll a distinct production restricted credential and root policy
   for the production endpoint/role/environment. Renew the approved artifact if
   needed; never copy an admin credential. Leave write false until read-only
   readiness and exact 30732/day lookup pass. Root approval changes only the
   protected policy's write switch; an agent cannot enable itself.
3. After explicit activation, authorize the real pending **30732, 2026-12-13,
   finished, one bag, 7.9** once. Cipher saves, verifies committed receipt and both
   rows, proves safe replay with the same IDs, and places or reconciles the Chronicle
   section. If already logged, reconcile first. Only this demonstration can close
   WU-1409. Subsequent complete in-scope logs need one message, not per-build SQL,
   credential copying or a second technical approval.

## Emergency stop, revocation and renewal

Root sets `readEnabled`/`writeEnabled` false in the protected policy; changes are
checked per call and before commit. To disable only writes, leave read true for
recovery. Stop any active service-owned one-shot process if an immediate abort is
needed; do not kill the site or reset data. Owner/provider revocation of the isolated
login is independent of app credentials. NOLOGIN is checked even on existing
pooled sessions. Remove the narrow sudo rule to revoke local client access.
These administrative actions require the owner's existing authorization procedure;
Cipher never executes them automatically. Re-enablement requires fresh readiness
and receipt reconciliation, not a new request ID or replay of applied migrations.

Credential rotation updates only the root-protected secret through the trusted
provider. New connections load it fresh; failure produces a sanitized error,
protected audit and unsaved/unverified MDX result. No stale credential or admin
fallback is attempted. Enrollment expires after 90 days; renewal/revocation are
owner-controlled lifecycle work, never steps per build. Review policy changes
and preserve other operations' independently revocable identities.

## Verification and future operations

`npm run test:bricks` exercises safe protocol/transaction fixtures, stable request
identity, replay, uncertainty recovery, disabled/stale/tampered targets, TLS option
rejection, redaction, MDX recovery and the real stdio subprocess. Static SQL and
manual-migration bundle checks run offline. Catalog-dependent function semantics,
actual grants, OS isolation, TLS handshakes, emergency termination, credential
rotation, concurrent PostgreSQL behavior and live acceptance remain unproven until
owner-operated development and approved production observations. A mocked pass or
schema ledger alone does not establish working production logging.

Use [the next-operation checklist](automation/adding-an-operation.md). Share the
versioned envelope, protected artifact/TLS checks, audit conventions and receipt
recovery pattern; keep each domain's SQL, login, grants, namespace and approval
separate. No CardAttack/TCDB writer, public endpoint, remote client, optional rating
or persisted completion feature is included. See WU-1408 for those future adapters.
