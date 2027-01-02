# Permanent Stone addresses

WU-1717 prepares an empty, owner-only registry. No application role receives a grant.
No activation, backfill, public listing, writer or first gift is selected.
Existing editorial picks and printed QR links keep their routes.

## Development handoff

On January 2, 2027, read-only Neon inspection found migration 150 applied with
the repository checksum on development and production, no Stone table, integer
tag IDs and bigint Scroll IDs. WU-1663 remains blocked. Its live review also
ended at 150. This establishes no Experiences cutover or publication parity.
Recheck competing numbers and the target before running. James runs these
whole files in his existing development DataGrip connection only.

1. `db/migrations/151_infinity_stone.sql`
2. Only after success, `db/operations/151_record_applied.sql`

Stop on failure. Roll back an aborted transaction. Investigate an uncertain
commit read-only. If recording fails after success, repair ledger recording
without replaying the migration. Preserve existing history. Both files reject
production. Keep the route disabled and retain the table if readers regress.
No destructive rollback has been tested.

After application, verify the effects, effective privileges and matching ledger
read-only. WU-1733 remains separate. Before production, verify current backup
coverage, recovery limits, deployment baseline, complete guarded schema diff,
release compatibility, branch and ledger, then prepare a separately approved
target-specific pair without editing applied history. No production readiness
is claimed.

## Identity

A random UUID without hyphens identifies the printed link. A separate serial
identifies the collectible. Both stay reserved. Only drafts can be authored.
Issue by explicitly selecting public or unlisted with an issuance timestamp.
Withdraw visibility or retire permanently, clearing featured in the same
change. Multiple gifts can share a tag or destination. A missing label is valid.
Use a stable section key, lost thread and act, trade ID or approved public page.
Store the kind separately from the remaining resolver fields. Repair resolution
in the owning publication system and append one review reference to the
history array. The trigger stamps actor and time. Never repoint an issued
identity to a different story. A replacement needs its own gift.
