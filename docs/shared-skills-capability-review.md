# Shared skill capability review; WU-1396

This is a December 12, 2026 review of first-party workflow entry points and their
linked guides/helpers. The [index](skills.md) provides discovery; procedures stay
in their existing skills. Tabletop comparisons below are Cipher's review, not
observed ChatGPT or Owen runs.

## Files reviewed and decisions

| Workflow source                                          | Referenced implementation/data inspected                                                                                  | Finding and change                                                                                                                                                        |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.agents/skills/jira-issue-creation/SKILL.md`            | `docs/jira-creation-examples.md`; live WU-1389, WU-1287 and WU-1388                                                       | GitHub-readable rules already distinguish draft, preview, create and readback. Retained.                                                                                  |
| `.agents/skills/jira-workflow/SKILL.md`                  | `docs/jira-workflow.md`, `scripts/jira-workflow.mjs`, `.jira/active-epic.json`                                            | Plan works remotely; checkout/session context only for execution. Retained guard and ownership rules.                                                                     |
| `.agents/skills/cipher-says/SKILL.md`                    | `scripts/generate-snapshots.mjs` release lookup, `lib/alterEgo.ts`, `docs/authoring.md`, `docs/contentlayer-inference.md` | Explicit release snippet already skips file/database lookup. Added capability handoff for missing MDX or release lookup.                                                  |
| `.agents/skills/generate-snapshots/SKILL.md`             | `scripts/generate-snapshots.mjs`, source selection/hash/production identity checks; authoring guide                       | Generator and unpublished draft require checkout. Added remote-reader handoff before local commands; no historical-query behavior changes. WU-1391 remains outside scope. |
| `.agents/skills/audit-homie-clan-relationships/SKILL.md` | `inventory.sql`, `scripts/audit-homie-clan-relationships.mjs`, reviewed membership JSON, graph guide                      | Needs both live inventories, offline comparison and evidence research. Added explicit partial-audit handoff; no clean claim from missing targets.                         |
| `.agents/skills/content-images/SKILL.md`                 | `docs/images.md`, `docs/generated-files.md`, `scripts/images-optimus.mjs`, authoring/inference                            | Draft guidance can be remote; optimization requires source assets and scripts. Added boundary; preserve processed-input removal warning.                                  |
| `.agents/skills/database-migrations/SKILL.md`            | `docs/database.md`, `docs/manual-migrations.md`, `scripts/manual-migration.mjs`, handoff template                         | Supplied SQL review cannot prove live readiness. Added review/preparation distinction and missing-target handoff. Two-file manual execution unchanged.                    |
| `.agents/skills/delivery-requests/SKILL.md`              | `docs/release-app-setup.md`, `scripts/release-app-publish.ts`, `scripts/release-app-draft.ts`, `.husky/pre-push`          | Remote review is useful; actual publication needs owning checkout, hooks and verified App. Added handoff; no human-identity fallback.                                     |
| `.agents/skills/authorization-features/SKILL.md`         | `docs/authz/AUTHZ-CONTRACT.md`, `docs/authz/WORKFLOW.md`                                                                  | Existing contract/validation guidance retained; shared handoff applies to remote review. No implementation requested.                                                     |

Vendor Neon, Next, Vercel, React and web-design skills remain unchanged. Their
capabilities never override AGENTS.md's read-only database and manual release
boundaries. No credentials, new connections, plugins or sync mechanisms added.
Index entries were checked against actual paths; the index now links this review
and states the common handoff fields rather than duplicating every procedure.

## Same request, different capabilities; tabletop results

| Fixture request and inputs                                        | Checkout decision                                                                                               | Remote-only decision                                                                                            | Reviewed result                                                                           |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Paste a recap of a supplied completed docs change, release ID 194 | Return import-free MDX; no file search or DB query                                                              | Same fragment from supplied facts/ID                                                                            | Pass; explicit ID needs guidance only                                                     |
| Edit today's unpublished Chronicle, available only as local draft | Read current literal date/content and preserve existing prose before editing                                    | Request current source/path or hand off to owning checkout; do not infer draft from GitHub main                 | Pass; local draft unavailable, not clean/absent                                           |
| Generate snapshots for supplied date with uncommitted draft       | Run existing `--request YYYY-MM-DD`, read-only exact-target query, guarded `--apply` after identity/hash checks | Handoff exact date/path and command to owning checkout; don't fetch unrelated data or manufacture a source hash | Pass; no command claimed in remote view                                                   |
| Preview WU story but Jira disconnected                            | Draft desired outcome; duplicate/metadata/live hierarchy unverified                                             | Same limitation, even with GitHub rules readable                                                                | Pass; no saved/verified claim, handoff Jira reads                                         |
| Jira available but GitHub disconnected and rules not supplied     | Identify source unavailable; do not claim current repository procedure read                                     | Same                                                                                                            | Pass; request access/source at intended ref, preserve read-only preview                   |
| Review supplied migration with no live production read access     | Static findings possible; two-file readiness blocked on target/history/effect checks                            | Same static review; no complete readiness claim or invented hashes                                              | Pass; James still executes canonical then ledger in development, then approved production |
| Publish PR but App or shell unavailable                           | Preserve commits and report exact blocker                                                                       | Review remote diff and checks; hand publication to owning checkout with App                                     | Pass; no human-owned replacement PR or bypass                                             |

Successful snippet fixture (release ID supplied; facts limited to this example):

```mdx
<ReleaseSection alterEgo="tullyelly" releaseId="194">
  <CipherSays>
    The repository now explains how to find the shared workflow skills.
  </CipherSays>
</ReleaseSection>
```

Migration handoff fixture: outcome is a review of supplied SQL; source is the
supplied file/ref and manual procedure; verified progress is static review only;
missing capability is current production read-only inspection; next step is that
inspection in an authorized session, then finalized canonical/ledger paths for
James. No migration or ledger executed, and placeholder paths are not deliverables.

Unavailable-access fixtures deliberately supply no live results. No database
integration suite, snapshot generation, optimizer or release was run for these
walkthroughs. Documentation/static checks validate repository changes; they do
not prove an assistant connection or live mutation readiness.
