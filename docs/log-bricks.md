# Log a LEGO build

Use the [log-bricks skill](../.agents/skills/log-bricks/SKILL.md) for an explicit
LEGO request. Read the [secure operation and staged owner handoff](bricks-logging-operation.md)
first. The earlier admin URL and same-user file/digest setup are superseded and
must never be enabled. WU-1409 production logging is owner-activated through
the protected runner for explicit Bricks requests. Verified save/readback/replay
and Chronicle evidence are recorded in the operation guide; James retains final
acceptance and closure. Generic SQL writes remain unauthorized.

Read the public set number from packaging as text, not a barcode or numbered
inner bag. Read existing metadata through the exact lookup operation and preserve
curated name/case, tag, pieces and score. Verify missing metadata from LEGO or a
trustworthy listing. Do not infer completion from a photograph. When absent ask
exactly: **“Is the set finished or still in progress?”** Bundle missing identity,
daily activity and a required new-header 1–10 score into the same question.

Use the requested date, otherwise capture today's Chicago date once with
`requestDate` from `scripts/generate-snapshots.mjs`. Record only that day's
confirmed bags/activity. Use `1` for a confirmed one-bag set completed in one
sitting; printed bag numbers are never daily totals. For another session clarify
increment versus replacement and obtain the final daily value. The existing
schema requires a new-header rating; never invent or zero-fill one. Existing
scores survive. Status remains narrative until WU-1408.

After activation, invoke the typed named operation with complete facts. It uses
bound values and an isolated, restricted PostgreSQL login through a separately
protected runner. The checkout cannot read its credential or modify its policy.
Never use Neon `run_sql`/`run_sql_transaction` for writes, an application/admin
connection, manual quoting, an environment override or a generic SQL fallback.
An explicit log authorizes only the reviewed routine's facts, receipt and minimal
audit; it grants no schema, credential, release or cross-domain authority.

A stable request ID and payload fingerprint identify each logical request. The
protected operation serializes, rolls back on failure, retains a durable receipt,
verifies committed facts and reconciles lost replies automatically. Identical
requests do not add bags or rows. Reused IDs with different facts are rejected.
Different same-day activity requires confirmed compare-and-replace against the
observed old value. If recovery cannot verify state, stop with an unverified
result. Do not change IDs or resubmit blindly. Readiness, revoked authorization,
TLS failures and unexpected grants fail closed. Previews and MDX-only requests
never save or invoke the protected writer.

## Chronicle placement

Reuse `requestDate` and `selectChronicle` from `scripts/generate-snapshots.mjs` to
match the literal frontmatter date in `content/chronicles/*.mdx`, including local
drafts. Remote readers apply the same rule at the intended ref and disclose
inaccessible drafts. Do not run snapshot apply mode, create a new post or include
a photo unless requested.

On exactly one writable match, read the source immediately before editing and
insert brief factual MDX. Preserve James's writing and other sets. Mark a new
owned section with `{/* log-bricks:30732:2026-12-13 */}` using actual set/date.
Unchanged reruns add nothing. Update only a block whose text still matches this
session's generated source. Preserve edited/ambiguous/authored blocks and provide
the snippet for placement instead. Missing or unwritable files produce complete
pasteable MDX; multiple matches require a file choice. A saved database request
is never replayed just because editing failed.

```mdx
<ReleaseSection alterEgo="unclejimmy" bricks="30732">
  Alex's Campfire Conflict; one bag built on 2026-12-13. The set is finished.
</ReleaseSection>
```

Use literal `alterEgo="unclejimmy"` and the actual text `bricks` ID; no imports,
release, review, trade, USPS or LCS props. Escape extracted text and never invent
image paths. Mention the effective build date because the feed joins it with the
set number. If James explicitly chooses a later Chronicle for an earlier build,
add literal `bricksDate="YYYY-MM-DD"` and select the destination by its own date.
Preserve its publication date. The override only associates narrative; it never
writes a build day.

Report database and MDX outcomes separately: public ID/date, actual header/day
IDs, request receipt, persisted or unverified outcome, confirmed narrative status
and edited path or complete snippet. Missing access means **Database not saved**;
uncertain commit means **Database outcome unverified** until readback. Label unsaved
MDX draft. Do not claim structured completion, deployment or wider assistant access.
No automatic commit, Jira closure, publication or release accompanies logging.

Routine logs require no per-build migration or DataGrip action. Structural setup
and privilege changes follow the established canonical-then-ledger procedure;
Cipher prepares and verifies read-only, James executes. The skill alone grants no
provider permissions or activation authority.
