# Protected CardAttack membership updates; WU-1469

**Compatibility hold.** Keep callers paused pending [126 and host verification](experience-rehearsal.md#protected-dependency-repair-126). Earlier acceptance documents the previous installation.

Status: the owner-activated production workflow is demonstrated. James completed
109/110 and both ledgers in both environments, private password resets, disabled
host installation, private reads, the development proof and production activation.
Cipher used only the protected CardAttack runner for the explicitly authorized
Webber/Kings acceptance: relationship `710`, independent readback, identical replay
with no duplicate relationship/receipt/audit, and a zero-addition post-save plan.
[Acceptance evidence](evidence/wu-1469-cardattack-acceptance.json) records the scope,
receipt, preservation checks and owner authorization. Database enrollment expires
March 26, 2027; normal expiry/revocation boundaries remain. Bricks stays healthy
and authorized. WU-1469 remains In Progress for James's final acceptance/closure.
No merge or deployment is implied.

## Ordinary requests

- **Audit the clans and homies** reads fresh inventories from the existing
  production and development targets and uses the existing audit helper. It
  researches discrepancies, reports scope and coverage, and performs no writes.
- **Audit the clans and homies and update production** additionally submits only
  researched, eligible missing direct homie-to-clan `member_of` pairs through
  the activated protected CardAttack runner. Each bounded batch has a stable
  request/fingerprint, atomic additions/receipt/audit and verified readback.
  Identical replay adds no relationship or duplicate database success audit;
  protected attempt logs retain each invocation. Existing pairs and
  their metadata remain unchanged. A later batch failure is reported alongside
  already verified batches; it never causes blind replay or rollback of them.
- An exact current homie or clan restricts findings. A phrase such as “the Kings”
  resolves only when one current identity matches; ambiguity requires a choice.
  Named zero-card subjects remain included. Missing tags, legacy ownership,
  conflicting identities, unsupported evidence, edits and deletions stay held.

The existing [audit skill](../.agents/skills/audit-homie-clan-relationships/SKILL.md)
owns intake and research. No new skill, daemon, service or remote client is added.
The offline command remains usable:

```sh
node scripts/audit-homie-clan-relationships.mjs INVENTORY REVIEWED
node scripts/audit-homie-clan-relationships.mjs INVENTORY REVIEWED --clan light-the-beam --plan
```

Planning returns coverage, held findings and batches of at most 20 claims. It does
not fetch research or contact a database. A dated positive-evidence file alone
does not establish current identities, exhaustive careers or a clean audit.
Research each proposed addition using official sports or publisher records.
Claims require source URL, review date, participation, playing/comic basis and
scope; comics additionally require character identity and continuity. New claims
older than 90 days or dated in the future are rejected. Historical exact receipts
remain readable/replayable while authorization remains valid. Research truth is
the trusted reviewer's responsibility; SQL revalidates provenance shape and the
current database identities, not the external web page's meaning.

## Shared mechanics, separate authority

The shared host, typed stdio transport, verified TLS/endpoint mapping, exact
native and helper fingerprints, artifact guard and transaction/recovery engine
are the existing Bricks implementation. Two fixed code profiles select their
own constants; callers cannot supply SQL, credentials, targets, config paths or
claimed actors. The Bricks installed artifact is not replaced by these source
changes. CardAttack uses its own manifest and nine pinned routines, including the
existing audit trigger; Bricks retains its original approved eight-routine set.

| Boundary                | Bricks                                                        | CardAttack                                                     |
| ----------------------- | ------------------------------------------------------------- | -------------------------------------------------------------- |
| Database schemas        | `automation_api`, `automation_private`                        | `cardattack_api`, `cardattack_private`                         |
| Restricted identities   | `bricks_runtime_dev`, `bricks_runtime_prod`                   | `cardattack_runtime_dev`, `cardattack_runtime_prod`            |
| NOLOGIN function owner  | `bricks_routine_owner`                                        | `cardattack_routine_owner`                                     |
| OS identity / artifact  | `tullyelly-bricks`; `/opt/tullyelly-automation/bricks`        | `tullyelly-cardattack`; `/opt/tullyelly-automation/cardattack` |
| Private config / secret | `/etc/tullyelly-automation/bricks.json`; `bricks-secret.json` | `/etc/tullyelly-cardattack/policy.json`; `secret.json`         |
| Durable attempt log     | `/var/log/tullyelly-automation/bricks.jsonl`                  | `/var/log/tullyelly-cardattack/attempts.jsonl`                 |

CardAttack cannot traverse the Bricks secret directory. Neither service group is
shared with the caller or the other service. Installation permits only the exact
independently protected argument-free sudo commands; broad passwordless elevation
is refused. It preserves the other installation, policy, secret and sudo rule.
Root approval, private credentials and activation remain owner-operated.

The CardAttack login has only CONNECT, API USAGE and execution of four fixed
typed routines; development additionally receives one bounded proof routine. It
has no direct application table/column/sequence access or application CREATE,
cannot SET either function-owner role, and cannot invoke Bricks operations.
Its NOLOGIN owner has these exact application rights:

- SELECT tags and relationships; selected homie/clan identity columns; auth id
  and email for the existing trusted actor lookup.
- SELECT only squad `slug`, `href`, `kind`, required by the existing invoker
  family/alias guards. These are internal dependencies, not returned inventory.
- INSERT only relationship source/target/type/meta, receipt rows and the existing
  six audit columns; USAGE only on relationship/audit ID sequences.
- SELECT its own control/client/receipt rows and UPDATE only revision columns
  for locking. It cannot enable itself, alter domain facts or edit history.

Only fixed typed SQL inserts `member_of`. It takes 098/100's existing
`cipher:homie-tag-identity` advisory lock at READ COMMITTED before reading identity
state. All current IDs, slugs, names, unique ownership, CardAttack metadata,
canonical endpoints and family reservations are rechecked. One INSERT statement
per batch retains existing global statement guards; no competing trigger is
installed. Existing pairs use DO NOTHING and retain every metadata field.

The exact native/PUBLIC baseline and all 73 existing dojo/auth helper dependencies
are pinned separately from application grants. Trigger topology is pinned too.
No managed ACL rewrite, pg_catalog grant, category exemption or provider support
is required. Native resource/TEMP/large-object capabilities and trusted
root/operator authority remain documented residuals, as in Bricks.

## Current target reconciliation

James reset development from production during preparation. The earlier snapshot
of 53 development clans is obsolete. Fresh independent inventories now each have
2,402 homies, 57 clans, 573 tags and 691 stored edges. Their native/helper/trigger
fingerprints match. Development copied Bricks' production binding and lacks
`bricks_runtime_dev`; this pre-existing reset state is preserved, not repaired by
replaying 105 through 108. Production Bricks remains healthy.

The [fresh NBA evidence](../db/audits/2026-12-25-cardattack-memberships.json)
supports Chris Webber `104` / `timeout` / tag `83` and Sacramento Kings `56` /
`light-the-beam` / tag `676`. The direct pair is currently absent in both targets.
The source describes his Sacramento playing seasons; draft rights or coaching
are not used. Acceptance must requery and preserve the pair if it appears before
execution. Development proof rolls its temporary relationship and receipts back;
only sanitized proof success audits persist. Sequence gaps from rollback are
normal and are not reset.

The first development 109 attempt failed at its temporary self-grant with
PostgreSQL `0LP01`; it did not commit, and independent inspection found no
CardAttack roles, schemas or ledger history in either environment. The corrected
package follows applied Bricks 106: borrow only INHERIT/SET without a circular
ADMIN grant, then revoke that exact temporary grant. After stopping DataGrip's
failed script, issue `ROLLBACK;` in the same console before opening and executing
the corrected complete canonical file. Do not run its ledger after a failure.

The next attempt reached function grants but failed with `42501`: temporary
owner access had been revoked too early. Keep that access until all API and
private diagnostic grants complete, then revoke the exact temporary grant before
policy/preservation assertions. Only `tullyelly_admin` and `neondb_owner` receive
EXECUTE on private `issues_v1(name)` for these read-only checks; `neondb_owner`
receives private schema USAGE, with no direct private table or mutator grants.
Exact ACL assertions allow only these diagnostic grants. Runtime permissions and
final owner memberships stay unchanged. Neither failed attempt committed.

## Owner stages

1. **Disabled database installation; complete in both targets.** James ran
   `db/migrations/109_cardattack_membership_boundary.sql`, then
   `db/operations/109_record_applied.sql` in development and production.
   Independent inspection confirms matching checksums, exact routines and
   privileges, preserved domain/Bricks state and no membership additions.
   Preserve applied files and history; never rerun these canonical files.
2. **Database enrollment; complete in both targets.** At James's explicit paired
   gate, 110 canonical and ledger enabled restricted LOGIN and database-side
   read/write authorization for 90 days, with an unknown disposable initial
   password and one bootstrap audit per environment. Independent verification
   found clean policy checks and correct expiry. Host activation remains separate;
   the older development-proof-before-production-enrollment note is superseded
   by this owner-directed sequence. Do not replay 110 or Bricks 107/108.
3. **Private credential and protected host; complete.** James reports
   private password resets of existing `cardattack_runtime_dev` and
   `cardattack_runtime_prod` complete; independent checks confirm the restricted
   permissions and expiry remain intact. Keep secrets out of chat, SQL, arguments,
   environment and logs. Install once on the shared host using the reviewed
   `.cache/cardattack-artifact/review.json` checksum/manifest; all host switches
   start false. It preserves the Bricks installation. Populate only protected
   `secret.json` (root:service 0640), enable development reads and verify typed
   readiness. The root directory is 0750. Preserve expiry.
4. **Owner-operated development proof; complete.** Keep writeEnabled=false. Temporarily
   enable developmentProofEnabled and run `npm run --silent cardattack:memberships
-- development-verify </dev/null` from the reviewed checkout. Two bounded
   concurrent proofs test direct/Bricks access denial, insert, replay, conflict,
   stale identity rejection and rollback. Disable proof access afterward. Cipher
   verifies audits and unchanged data read-only; it does not initiate this proof.
5. **Approved production host setup; complete.** After development proof and fresh review,
   enroll the separately saved production credential in the protected host and
   select its production read policy with writes/proofs false. Database SQL and
   password resets are already complete; do not repeat them. Cipher verifies
   actual target, permissions, expiry and the exact pair read-only.
6. **Explicit activation and real acceptance; demonstrated.** Owner enables only CardAttack's
   protected writer and authorizes its named-operation exception for explicit
   update requests. Run the Chris Webber/Kings example if still applicable, verify
   receipt and actual pair independently, replay the identical envelope and rerun
   comparison. Existing pairs stay unchanged. James owns final acceptance/closure.

Stop on either SQL file failure. Roll back a failed transaction; never run its
ledger or automatically replay a successful canonical file for a ledger problem.
No new DataGrip connection, environment file, restore environment or recurring
per-log SQL is required. The engineering read-only connection is `neondb_owner`;
the SQL package intentionally requires the existing `tullyelly_admin` operator,
whose table/column grant authority was independently verified. Do not broaden
the inspection connection to bypass that separation.

## Recovery, revocation and validation

Lost replies are reconciled through exact receipt and pair readback before any
bounded retry. A changed/deleted pair or unavailable readback returns unverified;
never change the ID or submit generic SQL as a fallback. Rotate only CardAttack's
protected secret; no credential cache or Bricks fallback is used. Root can disable
CardAttack writes/reads or remove only its sudo rule; the owner can independently
disable its client/control or login. Checks repeat before commit. Existing
90-day expiry requires periodic owner renewal; no automatic renewal is added.

Safe mocks and full application validation passed, followed by owner-operated
SQL/private enrollment and actual development write/denial/concurrency/rollback
proofs. Authorized production save, independent readback, exact replay and audit
recomparison now pass. Real outage/rotation/emergency-revocation fault injection
beyond mocks remains unrun; native capability and trusted operator/root residuals
remain documented. The research coverage is one acceptance pair, not an exhaustive
career audit. Merge, deployment, protected compatibility-record changes and final
closure retain their separate approval boundaries. WU-1408 remains out of scope.

The initial host install stopped before creating CardAttack state because
`sudo -l` canonicalized the existing Bricks tags as `NOSETENV: NOPASSWD:`.
The installer accepts either order of exactly those two tags, while requiring
the same service identity, fixed launcher and empty argument list. Other tags,
commands, run-as identities and argument access remain rejected. Do not change
sudo permissions to resolve a formatting mismatch; use the corrected reviewed
installer and artifact hashes.
