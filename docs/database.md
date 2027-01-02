# Database boundaries

Prefer parameterized sql tagged templates from `@/lib/db`; use queryRows/queryOne
for dynamic query text with separate bound values. Never interpolate untrusted
identifiers. Prisma is only for NextAuth's auth schema, not domain migrations.

Use getPool from `@/db/pool` when a transaction, dedicated connection, or LISTEN
needs a raw client. A transaction must use one connected client for BEGIN, all
queries, COMMIT or ROLLBACK, and release in finally; independent sql calls are
not one transaction. See [snapshot handler](../app/api/tcdb/snapshot/route.ts).

[lib/db.ts](../lib/db.ts) blocks build-time reads.
[db/pool.ts](../db/pool.ts) checks local SKIP_DB and E2E_MODE before constructing
a real pool; the E2E pool only implements limited Scrolls/release-type reads and
returns empty rows for other queries. It is not an authz or domain DB substitute.
[Escape hatches](escape-hatches.md) explains production guards. Preserve URL
normalization and safety in db/assert-database-url.ts and migration safety checks.
The shared pool limits connection acquisition to five seconds so requests do not
wait indefinitely during a database outage. Analytics collectors additionally use
short session statement/lock timeouts on dedicated connections and destroy those
connections on release. Runtime fallback behavior must not hide unauthorized
writes or build-time queries.

[Migrations](migrations.md) owns the ledger procedure. Follow [manual preparation](manual-migrations.md); James executes writes.
Cipher must not run status/verify/apply; even status/verify initialize the ledger. Static tests do not prove a migration was applied to any database.

## Prisma authentication client

Prisma CLI, `@prisma/client` and `@prisma/adapter-pg` use matching exact 7.10.1
versions. The existing `prisma-client-js` generator and `@prisma/client` imports
remain for NextAuth v4 compatibility; this generator is supported but deprecated
in Prisma 7. It generates the Rust-free client through `engineType = "client"`.
The [v7 upgrade guide](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7)
and [generator reference](https://www.prisma.io/docs/orm/v7/prisma-schema/overview/generators)
explain the adapter/configuration changes and supported generator choices.

`prisma.config.ts` owns the CLI datasource URL and loads `.env` through dotenv.
`npm ci` and `npm run gen:prisma` only generate files and work without a database
URL. They do not apply schema changes. Auth models retain all existing `auth`
schema and table mappings; this dependency upgrade requires no SQL migration.

### Refresh local dependencies after pulling an upgrade

A Git pull or branch fast-forward updates `package.json` and `package-lock.json`,
but does not refresh `node_modules`. After pulling a Prisma dependency upgrade,
stop your local dev server, run `npm ci`, then restart `npm run dev:full` yourself.
The install also regenerates the Prisma client; no migration is needed.

If compilation reports `Cannot resolve @prisma/adapter-pg` or
`Can't resolve '@prisma/adapter-pg'`, check that the package is installed and that
Prisma CLI, client and adapter match the versions declared in `package.json`.
Restarting the server alone cannot install a missing package. Use the committed
lockfile rather than adding a different adapter version or running migration SQL.

`auth.ts` constructs one `PrismaPg` adapter with the configured `DATABASE_URL`,
explicit `auth` schema and five-second connection acquisition timeout, then reuses
the existing Prisma client lifecycle. Missing runtime configuration fails before
adapter construction. JWT sessions and the NextAuth persistence adapter are
unchanged. Production builds skip both adapter and client construction through
the existing build guard; tests mock both, so they do not initiate database writes.

## Audit events

[lib/audit/log.ts](../lib/audit/log.ts) writes action, actor_user_id, feature_key,
effect, and meta to dojo.audit_log. feature_key currently equals action and effect
is success. target_table and target_id are merged into meta, not standalone
columns; ts defaults in the database. The schema is
[migration 066](../db/migrations/066_create_audit_log.sql).
The helper does not populate target_user_id, request_id, or ip and does not
implement the old spike's retention proposal.

## Explicit LEGO logging

The [log-bricks skill](../.agents/skills/log-bricks/SKILL.md) permits only the
reviewed, enabled named operation for explicit requests. The
[secure operation guide](bricks-logging-operation.md) replaces the earlier
application/admin connection and same-user file model. The checkout never holds
the writer credential. A separate protected runner verifies TLS and target and
uses a PostgreSQL-restricted login to execute typed routines; facts, immutable
receipts and minimal existing audit entries commit atomically. Direct table SQL,
admin fallbacks, schema/grant changes and activation are not routine-log authority.

105 through 108 history is applied in both targets and immutable. Production
Bricks is owner-activated and demonstrated; WU-1409 is accepted/closed. Development
was subsequently reset from production and copied its binding; preserve that
state rather than replaying applied files. The staged guide records actual
acceptance, finite expiry and remaining unrun lifecycle drills.

## Explicit CardAttack membership updates

[WU-1469](cardattack-membership-operation.md) reuses the protected host,
transport, policy inventory and transaction/recovery engine with separate
CardAttack database and OS identities, namespaces, credentials and revocation.
Plain audits use fresh read-only inventories and the existing offline helper.
Only after separately approved setup/activation does an explicit production
update authorize the fixed additive membership operation. PostgreSQL rechecks
current identities and evidence shape under the existing identity guard; no
metadata edits, deletions, competing triggers or Bricks privilege expansion.

Prepared 109 disabled installation and separately approved 110 enrollment use
the canonical-then-ledger procedure. 110 includes a disposable initial password
before private Neon reset, preserving finite expiry and avoiding final secrets
in SQL history. No CardAttack SQL or activation is implied by implementation.
Native/platform and definer dependencies remain exactly inventoried and pinned;
no provider support, managed ACL or pg_catalog change is required.

## Homies snapshot acceptance

The directory posts to the [snapshot handler](../app/api/tcdb/snapshot/route.ts).
It binds the daily facts and actor audit on one connection. The database
trigger maintains rankings. Only a confirmed commit invalidates the rankings
and Homies tags. A 201 with delayed refresh is still a save.

James validates in development with the reviewed application and
[Homies permission](authz/AUTHZ-CONTRACT.md#homies-measurements). Choose a
real homie and a new measurement date. Save once in the directory, reload,
and check the count, rank and difference. Retry the same date. Expect a
conflict with inputs retained and no overwrite. Supply the homie ID and date
for independent read-only verification. Audit rollback and dropped responses
are simulated in tests, never induced on a connected database.

For a lost response, check the original homie and date before retrying. A
missing directory update alone cannot prove the insert failed. This read-only
check expects one row with one matching actor audit. Bind the original values.

```sql
SELECT s.id, s.card_count, s.ranking, s.difference, s.ranking_at,
       count(a.actor_user_id) AS audits
FROM dojo.homie_tcdb_snapshot s
LEFT JOIN dojo.audit_log a ON a.action = 'tcdb.snapshot.create'
 AND a.feature_key = a.action AND a.effect = 'success'
 AND a.meta->>'target_table' = 'dojo.homie_tcdb_snapshot'
 AND a.meta->>'target_id' = s.id::text
 AND a.actor_user_id = :actor_id
WHERE s.homie_id = :homie_id AND s.ranking_at = :measurement_date
GROUP BY s.id;
```
