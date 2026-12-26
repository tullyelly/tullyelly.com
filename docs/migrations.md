# SQL Migrations

Explicit existing-schema [log-bricks](log-bricks.md) requests are the approved
direct-data-write exception. Routine header/day logging creates no migration or
ledger files; schema, access and unrelated database work retain this procedure.

The [November 29 reference refresh](homie-clan-audit-2026-11-29.md) records
migration 104 applied and ledgered in both existing targets. All 147 direct
memberships and exact evidence passed independent read-only checks. All 18
recorded migration checksums per target match the canonical repository files;
this does not retroactively establish execution of historical pre-ledger SQL.
The [evidence](evidence/wu-1301-applied-readonly.json) and
[application compatibility review](schema-compatibility-review.md) document the
current production baseline and release limitations. Do not replay 104.

SQL migrations live in `db/migrations` and run through a small ledger-backed
runner. The runner keeps the repo as the source of truth without switching the
app to Prisma migrations.

The focused [analytics migration-file handoff](analytics-migration-handoff.md)
provides exact DataGrip files, checksums, independent target observations and
existing-development-first manual instructions. It records only individually justified 076/077 execution.

## Bricks automation application policy; WU-1409

[105](../db/migrations/105_bricks_automation_boundary.sql) is applied in both
targets; never edit or replay it. 105 through 108 history is applied in both existing targets; preserve all bytes
and history. Production Bricks was owner-activated and demonstrated, then WU-1409
was accepted/closed. Development was reset from production afterward; copied
bindings are not permission to replay migrations. See the
[actual operation evidence](bricks-logging-operation.md).

## CardAttack membership automation; WU-1469

Prepared [109 disabled installation](../db/migrations/109_cardattack_membership_boundary.sql)
and [its ledger](../db/operations/109_record_applied.sql) create separate scoped
CardAttack permissions and preserve existing domain/Bricks state. Separate
[110 enrollment](../db/migrations/110_cardattack_runtime_enrollment.sql) and
[ledger](../db/operations/110_record_applied.sql) require owner approval, retain
90-day expiry and supply only a disposable first password before private Neon
Console reset. No final secret enters SQL history. James executes existing
development first, then approved production after proof. No prepared file is
applied or activated by Cipher. Normal accepted explicit additions later use the
protected typed operation without per-run SQL. See the
[owner stages and boundaries](cardattack-membership-operation.md#owner-stages).

## Ledger

The runner creates `dojo.schema_migration` automatically before it reads or
applies migrations. The table tracks:

- `filename`
- `checksum` and `checksum_algorithm`
- `status`, either `applied` or `failed`
- `applied_at`
- `attempted_at`
- `execution_ms`
- `error_message`

Applied checksums are immutable from the runner's point of view. If an applied
SQL file changes later, `status` and `verify` report `checksum_mismatch`, and
`apply` refuses to continue.

## Approved production releases

Production operations require the concrete review and human protected approval in
[production releases](production-releases.md). The owner-operated
[DataGrip procedure](analytics-neon-setup.md) covers individually reviewed files,
historical analytics execution details; new changes use the two-file procedure. It does not
change application deployment or authorize SQL through code-only approval.
The legacy commands below remain non-production tools; do not use apply-all or
manual SQL to bypass approval or run concurrently with a release executor.
Historical ledger reconciliation requires its own reviewed scope.

## Current analytics database policy

James executes reviewed SQL manually through existing DataGrip connections,
development first and production only after development validation and fresh
production checks. Cipher and delegated agents stay read-only through all routes.
No branch, connection, URL or environment-file changes are permitted. Preserve
write-suite guards and leave database-writing tests unrun; James operates feature
checks. See the full [operating boundary](analytics-neon-setup.md#analytics-database-operating-boundary-wu-1205-amendment).
Application release and human approvals remain unchanged; no analytics SQL
executor is dispatched and no mandatory new recovery environment is introduced.

## Commands

Use npm only:

```bash
npm run db:migrate:status
npm run db:migrate:apply
npm run db:migrate:verify
```

The scripts load `.env.local` by default. To target a different local env file,
set `DOTENV_CONFIG_PATH`:

```bash
DOTENV_CONFIG_PATH=.env.test npm run db:migrate:status
```

The runner reads `DATABASE_URL` first, then `TEST_DATABASE_URL`. It honors
`SKIP_DB=true`, refuses database access during a Next production build, rejects
prod-looking URLs outside `NODE_ENV=production`, and keeps the production
`neondb_owner/neondb` guard.

## Daily workflow

Follow [manual preparation and execution](manual-migrations.md) for every new
change. Cipher prepares and inspects read-only; James runs the complete canonical
migration, then its separate ledger file only after success, development first. Runner status/verify/apply
are legacy write-producing tools and are not agent inspection commands. The
commands above describe implementation, not authorization to execute them.

The domain-specific sections below preserve historical execution records and
legacy handoffs; they are not the default procedure for future changes. Never
replay them or reconcile their ledgers without separately reviewed exact-file
execution evidence. Preserve applied files and checksums.

## Clan slug and tag creation

[079_remove_clan_tag_slug.sql](../db/migrations/079_remove_clan_tag_slug.sql)
supersedes migration 078's dependency on the unused `dojo.clan.tag_slug` column.
Run the complete SQL transaction manually after reviewing it; no provider tooling
is required. Existing applied migration files remain unchanged.

`dojo.clan.slug` is the sole clan identifier. Inserts and updates of `name` or
`slug` create missing `dojo.tags` records: `slug` and `name` use the clan slug,
`display_name` uses the trimmed, lowercase clan name, `href` is
`/cardattack/clans/{slug}`, `href_kind` is `clan`, and `is_clickable` is true.
The migration backfills all missing clan tags using that same helper. Existing
tag labels, routes, metadata and audit fields are preserved. Changing a clan
slug creates its missing tag but does not delete the old tag.

Migration 079 replaces both affected views and the old trigger, then drops
`dojo.clan.tag_slug` and its column constraints. The snapshot view no longer
exposes `clan_tag_slug`; its owner, grants and view options are retained. The
trade-partner content-tag view joins clan tags using `clan.slug`. Unexpected
populated legacy values or unknown dependent database objects stop the entire
transaction; the migration does not use cascading drops.

The matching application changes remove clan reads of the retired column and use
`slug` for ranking metadata, snapshots and trade-partner tag links. They work
before and after migration 079, so the application can be released first.
Homie `tag_slug` fields and aliases representing `dojo.tags.slug` remain valid.
Historical 079 ledger reconciliation requires separate exact-execution evidence;
future changes use the two-file handoff in [manual migrations](manual-migrations.md).

[079_clan_slug_test.sql](../db/tests/079_clan_slug_test.sql) supplies rollback-only
SQL assertions for a non-production database after applying the migration. It
replaces the older migration 078 fixture, which required the retired column.

## Player and clan memberships

Player-to-team identity data is covered by
[080_populate_player_clan_memberships.sql](../db/migrations/080_populate_player_clan_memberships.sql).
The [production comparison and evidence](player-clan-membership-backfill.md)
records its reviewed scope, missing homie tag identities, career/college
memberships and records deliberately held for review. The SQL is prepared for
manual execution; production was queried read-only and no migration was applied.

[081_add_lakers_player_memberships.sql](../db/migrations/081_add_lakers_player_memberships.sql)
adds only the reviewed memberships for the new Lakers clan `purple-and-gold`.
The [Lakers comparison and evidence](lakers-membership-backfill.md) records all
20 pairs and the refreshed development/production endpoint checks. Existing
identities and relationships remain unchanged; no player or clan rows are created.

[082_add_celtics_player_memberships.sql](../db/migrations/082_add_celtics_player_memberships.sql)
adds the reviewed Boston playing-career memberships to the new `green-beer` clan.
The [Celtics comparison and evidence](celtics-membership-backfill.md) records all
22 pairs and both branch checks. It changes only relationships and preserves
existing metadata when a pair already exists.

[087_add_marquette_player_memberships.sql](../db/migrations/087_add_marquette_player_memberships.sql)
adds college playing memberships for Dwyane Wade (`flash`), Jimmy Butler
(`playoff-jimmy`) and Wes Matthews (`wes-matthews`) to `golden-eagles`.
Read-only production inspection on 2026-10-25 checked the named homie inventory,
confirmed all required tag endpoints and found none of these three relationships.
Wes Matthews has draft year 2009 in production, identifying Wesley Matthews
rather than his father. Primary Marquette evidence URLs are recorded per seed.
The migration checks identities, resolves IDs at runtime and preserves existing
relationship metadata on reruns. No production writes were performed.
[Read-only postflight assertions](../db/tests/087_marquette_memberships_test.sql)
check the pairs and college evidence metadata after an approved application;
they have not been run against an applied database.

[089_add_raptors_player_memberships.sql](../db/migrations/089_add_raptors_player_memberships.sql)
adds 16 reviewed Toronto Raptors playing-career memberships to `raptors`.
The [Raptors evidence and manual handoff](raptors-membership-backfill.md) records
all pairs, read-only endpoint checks and exclusions. Existing tags and relationship
metadata are preserved. James reports successful execution in development and
production; read-only postflight passed in both. The same handoff documents the
missing 089 ledger rows and guarded manual reconciliation; Cipher performed no writes.

[097_add_spurs_player_memberships.sql](../db/migrations/097_add_spurs_player_memberships.sql)
adds 21 reviewed professional playing-career memberships to San Antonio Spurs
clan `the-monastery`, including Tracy McGrady's playoff appearances.
The [Spurs evidence and manual handoff](spurs-membership-backfill.md) records
both databases' read-only preflight and the development-first execution steps.
The migration preserves existing identities and relationship metadata.
Run [097_record_applied.sql](../db/operations/097_record_applied.sql) only after
successful application and read-only postflight. James confirmed application of
the edited `moses` alias version in both databases; all 21 relationships passed
read-only postflight. James also executed the guarded
[checksum repair](../db/operations/097_repair_recorded_checksum.sql); read-only
inspection confirmed both applied ledgers now match the executed file.
Cipher has performed no database writes.

## Homie snapshot differences

[088_enforce_homie_tcdb_snapshot_difference_sign.sql](../db/migrations/088_enforce_homie_tcdb_snapshot_difference_sign.sql)
corrects existing difference signs and adds a check constraint in one transaction.
Ranking 1 requires a nonnegative difference; every other ranking requires a
strictly negative difference. Incorrect signs are flipped without changing their
magnitude; zero for a non-first ranking becomes `-1`. Audit and realtime refresh
triggers remain active. A first-place difference of `-2147483648` cannot be
represented positively as an integer and aborts the transaction for review.
The migration takes an exclusive table lock. Local application validation does
not execute it. Read-only inspection on October 30, 2026 found its exact validated
constraint and zero violating rows in existing development and production, but
no 088 ledger row. This establishes effective schema compatibility, not execution
of the exact migration file. Do not replay 088 or insert an applied ledger row
based solely on this observation. See the
[compatibility review and DataGrip checks](schema-compatibility-review.md).

## Existing Databases

A database that predates this ledger has no migration history recorded, so
`status` will show repo migrations as pending until that database is brought
under ledger control. Use read-only assessment first; for analytics James validates reviewed SQL
manually on existing development under the operating policy above.
For production or any long-lived shared database, verify the schema state before
choosing whether to apply pending files or backfill ledger rows manually.

The runner does not wrap SQL files in an extra transaction because several
existing migrations already contain their own `BEGIN` and `COMMIT` blocks.

For the analytics archive on a manually migrated Neon database, use the
[Neon/DataGrip setup and reconciliation guide](analytics-neon-setup.md). Its
initial catalog inspection uses explicit read-only transactions and does not
initialize the ledger. An unrecorded migration is not proof of missing schema;
review each file before any baseline or replay.

## Category counts

Apply reviewed migration [083](../db/migrations/083_card_category_snapshots.sql),
then [084](../db/migrations/084_card_category_access_and_menu.sql), then
[085](../db/migrations/085_card_category_rankings.sql), then
[086](../db/migrations/086_card_category_difference_and_trends.sql) manually before
using category counts, optional TCDb rankings, signed differences and full trends.
085/086 extend the already delivered schema; 083/084/085 remain unchanged. [Category setup](card-category-counts.md) owns prerequisites,
read-only preflight/postflight SQL, rollback-only manual fixtures and recovery.
These migrations have not been applied by application validation.

## Homie/clan identity reconciliation

[090_restore_homie_alias_memberships.sql](../db/migrations/090_restore_homie_alias_memberships.sql)
restores twelve reviewed memberships on six current homie aliases while keeping
old tags, relationships and evidence. Then
[091_complete_homie_clan_memberships.sql](../db/migrations/091_complete_homie_clan_memberships.sql)
adds eighteen verified career memberships, including nine Memphis/Vancouver pairs.
The [read-only comparison and manual handoff](homie-clan-reconciliation.md)
records production findings, exclusions and development-first execution.
All reviewed tags already exist; these files only insert missing relationships.
James reports both migrations installed in development and production; Cipher
verified all 30 pairs and evidence read-only. Exact-checksum ledger handoffs are
[090_record_applied.sql](../db/operations/090_record_applied.sql) and
[091_record_applied.sql](../db/operations/091_record_applied.sql); James executes
them manually. Other historical ledger gaps remain separate.

[092_add_michigan_and_restore_traylor_memberships.sql](../db/migrations/092_add_michigan_and_restore_traylor_memberships.sql)
adds seven reviewed Michigan college playing memberships to `fab-five` and
restores the Bucks membership on Tractor Traylor's current `tractor` alias.
Run its [ledger handoff](../db/operations/092_record_applied.sql) only after
successful application. The [Michigan follow-up](homie-clan-reconciliation.md#michigan-follow-up-migration-092)
records all eight pairs, sources, checksums and read-only postflight. Cipher has
not applied either file.

[093_add_jazz_player_memberships.sql](../db/migrations/093_add_jazz_player_memberships.sql)
adds twelve reviewed professional playing-career memberships to the Utah Jazz
clan `jazz`. Its [evidence and manual handoff](jazz-membership-backfill.md)
records both databases' read-only preflight, exclusions and postflight queries.
Run [093_record_applied.sql](../db/operations/093_record_applied.sql) only after
successful migration application; Cipher has executed neither file.

## Homie identity protection; prepared migration 098

[098_protect_homie_tag_identity.sql](../db/migrations/098_protect_homie_tag_identity.sql)
is the directly executable transaction. After success, James runs
[098_record_applied.sql](../db/operations/098_record_applied.sql), which verifies
required effects and records the canonical ledger checksum. Repeat development
then approved production. [The short handoff](wu-1260-handoff.md) records failure
handling and engineering evidence; [the feature contract](homie-tag-synchronization.md)
explains unchanged cleanup/synchronization behavior. No agent has applied 098.
