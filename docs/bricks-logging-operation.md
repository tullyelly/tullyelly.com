# Bricks application-scoped automation; WU-1409

**Compatibility hold.** Keep callers paused pending [126 and host verification](experience-rehearsal.md#protected-dependency-repair-126). Earlier acceptance documents the previous installation.

Status: owner-operated migrations 105 through 108 are applied and independently
verified in both environments. Preserve every applied migration and its history;
never replay the credential bootstrap. Production is activated only through the
reviewed protected runner. James explicitly authorized that runner for his
explicit Bricks logging requests, including the 30732 acceptance reconciliation,
readback and identical replay. Generic SQL writes remain unauthorized. No Neon
support, managed database ACL change, pg_catalog grant or branch-wide PUBLIC
rewrite is required. James accepted/closed WU-1409 after PR #749 merged as
`19121d47941f816427f74857d9a1ad9a69e8f8bc`. WU-1408 features are deferred.

## December 25 demonstrated operation

James completed the separate SQL, private password-reset, protected installation,
credential and activation stages. Both restricted database enrollments retain
their March 25, 2027 Chicago expiry; the root policy expiry was not extended.
The ChatGPT Neon app now requires approval for writes; global defaults and OAuth
scopes are unchanged. Neither connector receives the runner credential.

Protected production readiness confirms `bricks_runtime_prod` on
`br-withered-snow-aea0yck6` / `tullyelly_db`, expected actor/project, zero policy
issues, control revision 3 and client revision 4. It uses the approved installed
artifact from source `df904d2dc1aa6fbc89fe0a8a98a9c853ef851594`, manifest
`c4d0f580244f7670c339937f457c0c7e53e52fc4797391a2337ebbcb0a418fdb`.
Documentation updates do not replace or reapprove that installed artifact.

Two owner-operated concurrent development proofs passed round-trip, decimal and
apostrophe handling, replay, conflicts, confirmed replacement, rollback and direct
application access denial. Independent inspection found exactly two success
audits, no fixture header or receipt, and unchanged hashes for all 9 headers and
11 days. Development proof access was disabled afterward. James subsequently reset
development from production; its earlier development binding/credential is no
longer current. Preserve copied state and applied history; production Bricks
remains enabled. WU-1469 setup does not repair that separate reset state.

The authorized production request was LEGO 30732, December 13, finished, one bag,
7.9/10. The protected save reused existing header 11 and day 12, preserved curated
metadata, committed a durable receipt and verified readback. An identical replay
returned the identical receipt. Independent read-only inspection confirms one
matching header, day, receipt and success audit; it created no duplicate build.

- Request: `189b110a-17ca-8e1c-989f-5129e0cc9075`.
- Payload fingerprint:
  `473c0533532ad51855073da533a2b2c94a5f42752e8ee8be08a61b1435764f4c`.
- Outcome: `reused`; bags `1`; score `7.90`; completion remains narrative only.
- Chronicle: exact-date selection resolves to `content/chronicles/brickhead.mdx`.
  Its existing `unclejimmy` / `bricks="30732"` section, authored text and
  `alex.webp` were preserved. Public `/shaolin/brickhead` returned HTTP 200 and
  contains the set name, authored bee narrative and photo. No duplicate section,
  content edit or publication was needed.

Normal complete explicit logs now use the protected typed runner without per-log
DataGrip work. Revocation, rotation and emergency termination remain supported
controls with offline coverage; separate live lifecycle/fault-injection exercises
have not been performed. The demonstrated run did not merge or deploy the site; James subsequently merged PR #749.

WU-1469 now reuses the shared runner conventions under its separate
[CardAttack scope](cardattack-membership-operation.md). Its identities, protected
files, manifest and approval are independent; no Bricks reinstall or expanded
Bricks permissions are part of that setup. WU-1408 remains deferred.

## Application boundary and reviewed platform permissions

The caller submits only versioned typed JSON through `bricks:log` or the stdio
MCP adapter. Unknown fields, SQL, targets, credentials and claimed identities are
rejected. Preview never opens the runner. The adapter cannot read the writer
credential or change policy. It launches one fixed, argument-free sudo command
as the separate locked `tullyelly-bricks` OS identity. No unrestricted SQL tool,
application/admin credential or alternate pool is a logging fallback.

| Principal              | Application privileges                                                                                                                            | Boundary                                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Checkout / assistant   | Named operations, preview and separate MDX editing                                                                                                | No runtime secret, root policy, installation or self-enrollment                                                        |
| Environment login      | API schema USAGE and four fixed typed routines; development additionally receives one fixed proof routine                                         | No direct application table/column/sequence rights, application CREATE, role escalation or unrelated application calls |
| `bricks_routine_owner` | NOLOGIN; minimum Bricks reads/inserts, bags update, lock columns, receipt insert and existing audit append; auth owner lookup reads only id/email | Owns no application table, cannot delete or edit receipts/audit, has no outgoing membership or admin role flags        |
| Owner / operator       | Reviewed structural SQL, private credentials, root installation and activation                                                                    | Independent approvals; existing admin authority is not delegated to the caller                                         |

Neon retains PUBLIC database CONNECT/TEMP and native routines that a customer
cannot remove. These are platform capabilities, not permission to read or modify
application tables. They are inventoried and pinned, not blanket-ignored:

- [Exact native inventory](../deployment/bricks/native-permissions.txt): 3,330
  pg_catalog/information_schema signatures, 3,268 PUBLIC-executable. The fingerprint
  includes executable and denied entries, owners, bodies, signatures, return
  types, security mode, PostgreSQL major version, grant options and unexpected direct grants.
- Minor provider patch versions alone do not require re-enrollment; exact routine
  definitions and effective privileges remain pinned. A changed capability or
  major version fails closed.
- The same snapshot pins exact CONNECT/TEMP/CREATE bits for every connectable
  database, the three native/public schema permission sets, catalog relation and
  column ACLs. A duplicate explicit CONNECT to the approved application database
  is the one reviewed direct database grant. Any other direct native grant fails. Shared object-dependency checks also reject
  explicit authority on unapproved object classes, including types, default ACLs,
  tablespaces and parameters; unrelated foreign-server access is denied.
- `postgres` has PUBLIC CONNECT/TEMP, `template1` CONNECT, and `tullyelly_db`
  CONNECT/TEMP on the inspected targets. None has PUBLIC CREATE. The fixed runner
  cannot choose another database or submit TEMP/native SQL.
- Only the current backend temporary namespace inherits CREATE from the reviewed
  TEMP permission. Explicit grants or unexpected owned objects are still rejected;
  other temporary namespaces are not blanket-exempt.
- Inherited capabilities include large-object creation, notifications, advisory
  locks, session settings and SQL-accepting XML/text-search helpers. They are not
  exposed by any JSON operation. PostgreSQL's object/role checks still apply.
  The runtime cannot use them to bypass application table or role denial.
- [Separate definer dependency inventory](../deployment/bricks/definer-dependencies.txt)
  pins all 73 existing dojo/auth helpers the NOLOGIN owner can reach because it
  needs those schemas for its narrow table grants. Invoker helpers confer no
  extra table rights. The only two elevated helpers return `trigger`, which
  PostgreSQL will not call as ordinary functions. Every signature/body/security
  mode is pinned; a new helper or changed dependency fails readiness. An arbitrary-SQL compromise of the function-owner context could attach a
  helper to a temporary trigger; trigger-only is not a universal sandbox. That
  owner cannot log in, runtime cannot SET it, and its fixed routines execute no
  caller SQL. The owner-operated proof checks that runtime cannot attach the
  helper even though native TEMP is available. Runtime logins cannot enter
  dojo/auth at all. This is an application dependency review,
  separate from the native baseline.

The documented provider behavior is in [Neon database access](https://neon.com/docs/manage/database-access#built-in-function-privileges).
The complete read-only predicates were run independently on both live targets:
no direct application rights, no extra schema/sequence rights, no definer column
or table drift, no unexpected callable application routine. Native and definer
fingerprints match both environments. Owner-applied SQL and the demonstrated
restricted runtime provide live implementation evidence; future provider or
privilege drift remains fail-closed.

## Destination, credentials and authorization

The root-owned installed artifact includes the bundled driver, trusted Node,
launcher, dependency lock and ACL guard. Root approves its manifest outside the
checkout; dirty-source artifacts are rejected. Files, ancestors, groups, modes,
symlinks and ACLs are checked. The caller must not share the service group or have
passwordless general elevation. Only the fixed command may act as the service.

Protected paths are `/opt/tullyelly-automation/bricks`,
`/etc/tullyelly-automation/bricks.json`,
`/etc/tullyelly-automation/bricks-secret.json` and
`/var/log/tullyelly-automation/bricks.jsonl`. No secret is stored in Git, chat,
arguments, fixtures or logs. The runtime constructs a strict pg configuration;
certificate chain and hostname verification, TLS 1.2 minimum, channel binding,
endpoint pins and connection timeouts are mandatory. It clears ambient overrides
and fixes search_path before inspection. It never uses the application pool.

Each connection checks manifest-pinned routine code before invoking a definer,
including language, volatility, parallel and leakproof settings so authorization
cannot become a cached immutable result; then native and definer-dependency
fingerprints, actual branch/database/login,
actor binding and application permissions. Fresh root authorization and database
revocation are checked per call and before commit. The owner identity derives
from kernel/sudo UID and the trusted database login enrollment, never JSON.

Known observed correction: development currently contains production enrollment
metadata and a disabled production login. 106 creates the missing disabled
`bricks_runtime_dev`, binds control/client to the actual development branch and
leaves the stale production client disabled. Production keeps its own login.
No role rename/delete, endpoint change, credential provisioning or data reset is
required. Any unexpected applied history, code, actor or privilege stops the file.

## Integrity, audit and recovery

Facts, immutable request receipt and minimal existing `dojo.audit_log` append use
one transaction. Requests carry a stable UUID and canonical payload fingerprint;
same identity/different facts is rejected. Locks serialize requests and sets.
Existing curated metadata and other dates survive. Same-day bags replacements
require the locked expected old value; bags are never added automatically.
Completion remains narrative; no optional-rating/completion feature is added.

After a lost COMMIT reply, a fresh authorized connection reconciles receipt and
facts. A matching receipt finishes without another save; authoritative absence
allows one same-request retry. Unavailable/conflicting reads stop. Credentials
reload per connection, allowing rotation without a pool or stale fallback.
Protected fsynced attempt/error/outcome logs cover failures outside PostgreSQL;
missing durable audit blocks writes. Caller operations cannot erase history.
Root-operated retention/rotation is separate maintenance; keep receipts while
replay is supported and minimal failure evidence for 90 days or incident review.

MDX remains separate: exact public set/date, matching Chronicle, preserved author
text and one owned section, or pasteable output. Never repeat a successful save
to repair editing. If 30732 was manually recorded already, reconcile it before
acceptance; do not claim a manual insert proves the protected writer works.

## Approval stages; owner actions only

### Stage 1; disabled development policy repair (complete)

1. Review PR #749. In the existing development table-owner DataGrip connection,
   run `db/migrations/106_bricks_application_policy.sql` completely.
2. Only after success run `db/operations/106_record_applied.sql`. Expected: matching
   105 preserved, 106 ledger recorded, development identity/binding corrected,
   zero revised policy issues, all logins/clients/controls still disabled. STOP on
   failure; never replay successful canonical SQL to repair its ledger. Cipher
   checks exact routine hashes, effective rights and preserved data read-only.

106 replaces only issues_v1 and authorize_v1 and grants the existing typed API to
the correct login. It briefly uses an operator-granted function-owner membership,
uses only a transaction-local metadata snapshot, restores all original grantor/options exactly, and never touches managed or PUBLIC
ACLs. Scope is additive application policy repair; no domain facts/receipts change.

### Stage 2; separately approved development enrollment and proof (complete)

Before activation, restrict the separate ChatGPT Neon app's generic write path.
Permission inspection found read/write/* OAuth scope with the inherited
"Allow low-risk actions" setting; that is not read-only authorization. Use
ChatGPT Settings > Apps > Neon > permissions > **Allow read actions** to require
explicit approval for generic writes, or authorize Cipher to apply that exact
plugin override. This does not change global app settings or Neon ACLs. Keep the
existing read-only Neon MCP connection for engineering inspection. Never approve
a generic write as a fallback for logging; only the protected typed route is the
standing Bricks write authority. The owner-approved Neon-only override was applied and verified during enablement.

1. After 106 verification, explicitly approve database enrollment. Run
   `db/migrations/107_bricks_runtime_enrollment.sql`, then only after success
   `db/operations/107_record_applied.sql` in the existing development connection.
   Expected: only its development login/client enrolled for 90 days; existing
   protected OS writer remains disabled. No password/build is created.
2. Before initial private credential enrollment, review and execute
   `db/migrations/108_bricks_credential_bootstrap.sql`, then only on success
   `db/operations/108_record_applied.sql` in existing development DataGrip. The
   SQL-created role has no initial password; Neon cannot reset it through the
   Console until SQL sets one. 108 sets only a random disposable value, records
   one minimal audit receipt atomically, and preserves every grant, flag and
   expiry. It refuses an already committed bootstrap or used writer; it never
   reads pg_authid or returns a password. Do not use it to rotate an active writer.
   Stop on failure; successful canonical execution must never be replayed for a
   ledger repair. No final secret, build or writer activation is created.
3. Privately select the existing development branch and `bricks_runtime_dev` in
   Neon Console > Postgres database > Roles > Reset password. Wait for completion.
   The generated final password must stay outside chat, SQL, arguments and logs.
   This reset preserves LOGIN, VALID UNTIL, connection limits, memberships and
   grants. Never create a new Console role, reuse an admin URL, or remove expiry.
   See [Neon's first-password/reset procedure](https://neon.com/docs/manage/roles#set-a-first-password-on-a-role-created-with-sql).
   Cipher verifies non-secret policy and later typed TLS readiness; the operator
   cannot inspect password verifiers, so the 108 ledger proves its atomic audit
   receipt and unchanged policy, not possession of the final credential.
4. Review `.cache/bricks-artifact/review.json`: exact source revision,
   sourceDirty=false, manifest and installer SHA-256. Copy the reviewed installer
   to `/root/tullyelly-bricks-install.py`, verify its checksum there before running
   it, then use `sudo python3 /root/tullyelly-bricks-install.py
/home/giannis/shaolin/tullyelly/.cache/bricks-artifact REVIEWED_MANIFEST_SHA`.
   The installer creates the locked OS identity and fixed sudo rule with all
   policy switches false. It refuses broad passwordless elevation or an existing
   installation; do not bypass a refusal or change unrelated sudo rules.
5. Privately fill `/etc/tullyelly-automation/bricks-secret.json` using
   `deployment/bricks/secret.example.json` as shape. File owner root, mode 0640,
   group tullyelly-bricks; directory root/service group mode 0750. Set protected
   policy environment development, readEnabled=true, developmentProofEnabled=true,
   writeEnabled=false. Keep the installer-approved manifest hash and owner mapping.
6. James runs `npm run --silent bricks:log -- ready </dev/null`, then
   `npm run --silent bricks:log -- development-verify </dev/null`.
   Older checkout adapters read stdin until EOF and require this redirection.
   The shared adapter now accepts these no-input terminal operations directly.
   Two concurrent bounded
   proofs deny direct tables, app CREATE, role switching and SQL-wrapper reads;
   round-trip/apostrophe/decimal/replay/conflict/replacement fixtures roll back;
   only sanitized proof audits commit. PUBLIC TEMP is a reviewed platform capability,
   not a false denial assertion. Cipher verifies audits/unchanged data read-only.
   Disable developmentProofEnabled afterwards. These write-producing proofs
   remain owner-operated and unrun by Cipher.

### Stage 3; approved production and acceptance (complete; owner-accepted)

1. After development proof and fresh review, approve production structural SQL.
   **105 is already applied in production; do not rerun it.** Execute production
   canonical 106 then ledger 106, verify read-only, and separately approve canonical
   107 then ledger 107, and the initial 108 bootstrap/ledger before private password
   reset. Preserve PR review and protected release gates; no merge or
   deployment is implicit in this guide.
2. Privately enroll a separate production restricted credential and protected
   production policy, leaving write false. Cipher verifies actual target/permissions,
   read readiness and the exact pending 30732/day/receipt. Refresh artifact approval
   for any source or policy change; no admin fallback.
3. Owner explicitly authorizes the narrow named-operation exception to the current
   read-only agent boundary, activates only this protected writer, and authorizes the real
   LEGO 30732 / 2026-12-13 / finished / one bag / 7.9 request. Cipher saves or
   reconciles existing records, verifies both IDs and durable receipt, proves same
   request replay and confirms Chronicle placement. Record the demonstrated protected operation and Chronicle result as acceptance
   evidence. James owns final acceptance and closure. Normal complete logs
   thereafter need one message.

## Release preparation

Both public aliases were independently observed at READY deployment
`dpl_DuXCm4Y8oWqxBqCxxqKsQeN9zbqk`, source
`2ebc0e9229056a95a81592795fde74a75cfa2f3c`, on December 25. The complete guarded
schema diff contains only added 105, 106, 107 and 108; no existing migration, schema
mirror or Prisma schema changes. The live 105 application and unchanged site
columns support an application-only compatibility proposal. SQL execution and
the protected local artifact remain separate from a site deployment.

The exact candidate record and guarded diff digest are prepared in
[evidence](evidence/wu-1409-supported-neon-readonly.json), under
`releasePreparation.proposedCompatibilityRecord`. The protected
`releases/deferred-schema.json` is unchanged. Its current binding does not cover
this diff; owner approval of the candidate is required before updating that
record for an actual release. Refresh aliases, source and digest if any advances.
This review is not merge, deployment, SQL or activation authorization.

## Residual risks, expiry and revocation

Native PUBLIC capabilities cannot be removed per role on this managed platform.
If the isolated credential or root/service runtime or a trusted definer routine were compromised, native
resource use, owned large objects, temporary objects and managed-database sessions
would remain possible. Direct application ACL denial still holds. Root is trusted;
operator administration is separate authority. Assistant-facing database reads use the existing read-only MCP connection.
The separate write-capable app has the explicit generic-write consent
restriction above; code alone cannot revoke its independent OAuth authority.
Neither connector receives the isolated runner credential or acts as a logging
fallback.
The supported control is secret isolation plus fixed typed code, pinned platform
and application policy, connection/time limits, audit and independent revocation;
no claim of a universal SQL sandbox is made.

The existing 90-day root/database enrollment expiry is retained, as directed on
December 25. Periodic owner renewal is separate from routine builds; normal logs
require no recurring DataGrip steps. Do not auto-renew or remove expiry.

Root can set writeEnabled=false while retaining reads for recovery, disable read
as well, remove the narrow sudo rule, or stop the one-shot process for immediate
abort. Independently, the owner can disable the DB client/control or set the
isolated login NOLOGIN without touching app credentials. Existing sessions check
revocation before commit; a commit already completed is reconciled, not undone.
Rotation replaces only the protected secret; failures stop without stale/admin
fallback. Re-enablement requires fresh readiness and receipt reconciliation.

Application mocks, SQL grammar/bundle checks and live read-only policy predicates
are engineering evidence. Owner-operated migration execution, protected OS
installation, verified-TLS restricted-login readiness, concurrent development
proofs, authorized production reconciliation/readback and identical replay are
now demonstrated. Live emergency termination, credential rotation and independent
revocation exercises remain unrun; final acceptance belongs to James. See [the reusable checklist](automation/adding-an-operation.md).
