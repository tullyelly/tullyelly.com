# Add a production automation operation

Bricks is the first implementation, not a generic database endpoint. Each new
operation needs explicit scope and approval. WU-1408 supplies future remote-client
context; it does not authorize implementation of another writer now.

1. Define the named versioned input/result, trusted caller and owner mapping,
   exact environment/records, allowed transitions and denial behavior. Reject
   unknown keys, SQL, credentials, identity assertions and target overrides.
2. Inventory effective PostgreSQL rights read-only, including PUBLIC, Neon defaults,
   memberships, default ACLs, native routines, schemas, columns, sequences, triggers
   and RLS. Use a separate NOINHERIT login per group and environment and non-login function
   owner, minimum grants, private storage, fixed search paths, no dynamic operation
   SQL and no PUBLIC execute. Preserve existing roles' effective access atomically.
   Separate exact supported platform defaults from application grants. Inventory
   both executable and denied native routines, managed database capabilities,
   schema/catalog ACLs and required definer dependencies. Pin the full reviewed
   sets and detect direct grants, changed code, grant options and memberships.
   Do not rewrite branch-wide PUBLIC/managed ACLs, depend on provider support,
   pretend a per-role revoke overrides PUBLIC, or blanket-ignore native categories.
   Prefer an application-scoped forward correction over changing applied history.
3. Prepare canonical SQL and its separate checksum/effect ledger. New operation
   namespaces and credentials must not expand an existing operation's rights.
   Use the same disabled-first rollout and owner-operated development proof.
4. Reuse the protected envelope, artifact/dependency/launcher verification,
   authenticated transport and effective-policy checks. Keep secrets and mutable
   enrollment outside the caller's identity/checkout. Pin the endpoint, verify TLS
   chain/hostname and enforce target identity on the actual connection. Reject
   ambient overrides, stale grants, unexpected role powers and self-enrollment.
5. Give a logical request a stable ID/fingerprint. Serialize relevant records,
   commit facts/immutable receipt/minimal durable audit atomically, return actual
   IDs and verify after commit. A lost reply requires receipt/fact reconciliation;
   only proven absence permits a bounded same-request retry. Separate optional
   follow-up editing from the transaction. Never repair editing by repeating a save.
6. Keep sanitized attempts/denials/failures in protected durable logging when the
   database is unavailable. Specify actor, outcome, relevant changes, retention
   and privacy. Exclude prompts, photos, credentials and unnecessary personal data.
   The client has no history-edit/erase operation. Review administrative retention.
7. Test valid transitions, bad input, concurrent requests, identical/conflicting
   replays, compare-and-replace, revoked/expired authority, wrong environment,
   certificate/hostname failures, excessive grants, tampered artifacts, rollback,
   lost replies, stale pooled sessions, credential rotation, redaction and emergency
   stop/resume. Use safe fixtures; leave live writing tests to the owner. Prove that
   the previous operation's rights, rows and recovery behavior are unchanged.
8. Consolidate each owner stage: exact files/actions, reason, expected state,
   stop condition and revocation. Human review, structural SQL/ledger, private
   enrollment and protected release approval stay explicit. Ordinary accepted
   requests require no recurring SQL, secret copying or second technical approval.
9. Enable only after development evidence and approved production readiness. Show
   one authorized real request, independently verified readback and safe replay.
   Track unproven modes as pending. New public surfaces, client tokens and remote
   audience/expiry limits require their own reviewed adapter, not generic SQL.

The shared components are the versioned envelope, protected runner/TLS checks,
minimal audit conventions and receipt recovery engine. Keep credentials isolated per group and environment. Business SQL,
permissions and approvals remain scoped per operation. Avoid a metadata-driven
SQL builder, universal admin credential or a new service unless the host requires
one. A new operation uses its own namespaces so an unrelated routine rollout does
not silently change the Bricks function set or existing approval manifest.

Routine policy fingerprints use reviewed exact LF and CRLF body variants for
Windows DataGrip transfer. Keep canonical migration byte checksums unchanged.
Share the variant helper between ledger generation and installed artifact checks;
never trim or strip code, accept arbitrary whitespace, or silently repin an
installed definition. Existing unrelated function policies keep their reviewed
exact encoding unless separately approved.

Keep policy repair disabled and enroll only at the separately approved stage.
Check actual environment binding, including a development database copied from
production. Preserve all other client/role state, domain rows and immutable
receipts. Verify each new predicate read-only against both targets before handing
off SQL. Actual write/denial/concurrency proofs remain owner-operated. Account
for grantor-specific role memberships when temporarily replacing narrowly owned
routines; preserve managed grants and restore operator options exactly. Keep
temporary INHERIT/SET membership through every runtime and diagnostic function
grant; revoke only that temporary grant afterwards, before final delegation
assertions. An operator calling a private policy diagnostic after revocation needs
an explicit, narrowly allowlisted EXECUTE grant; no private mutator authority.

Do not silently remove a delegated expiry to claim maintenance-free operation.
Document any renewal requirement and obtain explicit review for standing access.

For SQL-created Neon identities, prepare first-password bootstrap before private
Console/API reset: a passwordless role cannot be reset directly. Never put the
final credential in SQL history. Bricks 108 is a bounded initial-enrollment
example using only a disposable value and an atomic existing audit receipt; no
new generic operation or privileged runtime path is exposed. Preserve finite
expiry and require separate owner approval and actual private TLS readiness.

WU-1469 is the second fixed profile: [CardAttack memberships](../cardattack-membership-operation.md).
It reuses `host.ts`, `transport.ts`, the verified-write engine, fingerprints and
artifact preparation while separating database/OS identities, namespaces and
private files. An installed Bricks manifest is not silently replaced when shared
source changes. A new service cannot traverse Bricks' existing 0750 directory;
use a separate private directory instead of broadening its group or mode. The
single owner installer recognizes only the two exact protected sudo commands
and preserves the other operation. No new service or skill is needed.

## Grouped writers (WU-1648)

Use the [versioned registry](../../scripts/automation/writer-groups.ts) and [grouped rehearsal](../experience-rehearsal.md). Experiences covers LCS, meals, Golden Age, USPS, Save Point and Crates. Collections covers trades, sets and explicit snapshot links. Relationships retains only the installed membership writer. Target at most six group logins across two environments. Bricks stays isolated until an independently approved WU-1659 successor. Never broaden a legacy profile.

Membership is planning scope. Only the two development pilot operations appear in the executable allowlist. Add each new operation disabled, with its own envelope, receipt, caller checks, stop, narrowly owned routines and policy tests. Review the combined rights available to a stolen group credential. Ship sibling support together in the reviewed group artifact and use independent approvals without a new private install or renewal. Any isolation exception needs documented risk and owner approval.

## Experience conformance (WU-1648)

The compiled [allowlist](../../scripts/automation/profiles.ts) supplies host paths, fixed entry points, namespace and byte limits. The independent installer allowlist and argument-free sudo rule must agree. A collection name, artifact field or runtime option cannot add a service. The development-only [fixture adapter](../../scripts/automation/experience-fixture.ts) is deliberately absent from both lists. Its three static query names are modeled only in memory. There is no installed fixture endpoint, SQL change, credential or database test operation.

Run this offline proof from the repository root.

```sh
node --import tsx --test tests/bricks-logging.test.ts tests/cardattack-memberships.test.ts tests/experience-operation.test.ts
```

Before adding a collection in 04 through 06, record these results per environment.

- Verify the skill, strict input and output, fixed parameterized statement, stable UUID and normalized payload digest. Serialize the request and affected subjects in stable order. Compare expected revision under lock before append or correction. Require one transaction for fact, immutable receipt, minimal audit and final policy check. No update on conflict. A changed payload must fail.
- Review the static runner, installed profile, transport schema, entry point, installer paths, service account, caller binding, distinct environment login and host, TLS chain, branch ID and app/native/definer pins. Existing enrollments, receipts, replay and artifact hashes must survive. Never share logins or private files across groups or environments. Do not repin from an observed failure.
- Owner installs disabled after SQL pairs and disabled-policy proof. Record enrollment, expiry within 90 days, owner approval and activation independently. Rotation fences writes, drains clients, revokes the old login and replaces private credentials outside the checkout. Test old login denial and fresh health before reopening. Emergency stop disables host and database policy independently. Test stopped and stale sessions including revocation before commit.
- Test drift, wrong target, wrong caller, extra rights, duplicate races, stale revisions, audit failure, lost response and unavailable independent read. Require only one replay after proven absence. Compare saved facts as well as receipt, then test later MDX generation. Capture sanitized results and owner sign-off. The offline proof cannot establish installed behavior.

### WU-1662 development recovery

The [one-time Experiences recovery](../experience-rehearsal.md#one-time-development-recovery) is owner-only and restricted to the disabled post-136 development enrollment. Only James may replace this group credential through the single encrypted handoff. Keep onboarding, renewal and operation activation separate. Neither a denied login nor a copied ledger authorizes recovery. Do not reuse the exchange for another role or deployment.
