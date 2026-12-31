# Documentation index

See the [shared skill index](skills.md) to find the procedure and capabilities
for an everyday request in ChatGPT, Owen or Cipher.

## Current contracts and procedures

See [experience schema preparation](experience-schema.md) for WU-1633.
See [experience discovery review](experience-explorer.md) for WU-1661.
See [protected rehearsal evidence](experience-rehearsal.md) for WU-1662.

| Topic                                                         | Canonical home                                                                                                   |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Agent entry point / human orientation / contribution workflow | [AGENTS](../AGENTS.md), [README](../README.md), [CONTRIBUTING](../CONTRIBUTING.md)                               |
| Validation, tests, hooks, CI                                  | [Validation](validation.md), [coverage policy](coverage-guard.md)                                                |
| Chronicle and static page authoring                           | [Authoring](authoring.md), [inference](contentlayer-inference.md)                                                |
| Chronicle publishing                                          | [Short operator procedure](chronicle-publishing.md), [performance evidence](chronicle-publishing-performance.md) |
| Images / generated output                                     | [Images](images.md), [generated files](generated-files.md)                                                       |
| UI / deterministic dates                                      | [UI](ui.md), [hydration](hydration.md), [typography](typography.md)                                              |
| Database and audit events                                     | [Database](database.md), [migrations](migrations.md)                                                             |
| Authorization and navigation                                  | [Contract](authz/AUTHZ-CONTRACT.md), [workflow](authz/WORKFLOW.md), [menu](menu.md)                              |
| Cache freshness                                               | [Caching](caching.md), [TCDB refresh](tcdb-refresh-strategy.md)                                                  |
| Analytics SQL operations                                      | [Reviewed DataGrip execution and ledger reconciliation](analytics-neon-setup.md)                                 |
| Analytics archive                                             | [Rollout and collection contract](analytics-rollout.md)                                                          |
| Analytics monitoring                                          | [Owner setup, notification checks and recovery limits](analytics-monitoring.md)                                  |
| Analytics validation                                          | [Owner development checks](analytics-validation.md), [production handoff](analytics-production-handoff.md)       |
| Category owned-card counts                                    | [Category snapshots and manual setup](card-category-counts.md)                                                   |
| Tag graph                                                     | [Tag relationships](tag-relationships-view.md), [typed edge contract](typed-tag-relationships.md)                |
| Debug/legacy bypasses                                         | [Escape hatches](escape-hatches.md)                                                                              |
| Acknowledgments                                               | [Flowers naming](naming.md)                                                                                      |

[Same-person alias resolution](tag-alias-resolution.md) covers runtime consumers,
cache freshness and the prepared rename migration.

[Collection motivations](collection-motivations.md) owns direct readers and
reason maintenance without membership or Chronicle inheritance.

[Collection relationship sections](collection-relationship-sections.md) owns
page semantics, individual snapshot counts and safe visual evidence.

[Reviewed relationship seeds](reviewed-relationship-seeds.md) owns the small
102 batch, per-usage content corrections, exclusions and current manual handoff.

[Protected CardAttack updates](cardattack-membership-operation.md) owns WU-1469 setup, explicit update authority and verification; ordinary audits remain read-only.

[Homie/clan audits](homie-clan-audit-2026-11-15.md) records the reusable skill, initial research coverage and prepared repairs.

[Production release policy](production-releases.md) owns the protected approval
gate, exact release binding and recovery procedure.
[Credential maintenance](credential-maintenance.md) owns the separate protected
password replacement path; it does not execute analytics migrations.

The [Jira workflow](jira-workflow.md) owns isolated review branches and commit
attribution. [Manual migrations](manual-migrations.md) owns new DataGrip packages
and the [handoff template](templates/manual-migration-handoff.md).

## Historical decisions and proposals

[Static-page v2](archive/static-page-template-v2.md) preserves targets and an
unimplemented roadmap. Archived WU-375 spike material:
[contract](archive/authz-AUTHZ-CONTRACT.md), [policy](archive/authz-POLICY.md),
[capabilities](archive/authz-CAPABILITIES.md), [schema](archive/authz-SCHEMA-DRAFT.md),
[seeds](archive/authz-SEEDS-PLAN.md), [invalidation](archive/authz-INVALIDATION.md),
[audit](archive/authz-AUDIT.md). These documents are historical, not current rules.
[Changelog](changelog.md) preserves the existing release note.
[Context audit](context-audit.md) records this cleanup and static task walkthroughs.

[October analytics recovery](archive/analytics-october-recovery.md) and
[October setup](archive/analytics-october-setup.md) preserve superseded instructions
and dated results; use the current analytics guides for operations.

## Reference material

schema-notes.md is an older pg_dump, not the migration ledger or current schema.
The SQL verification files (tcdb_ranking_rt_verification.sql and
homie_ranking_rt_verification.sql) are operator tools, not automatic CI checks.
contracts/tcdb-snapshot.http is a manual request reference.
BookmarkBreadcrumb.mdx, palette-demo.html, youtube-music-ts-api-notes.md, and
share/ are examples, visual references, integration notes, and share copy;
verify implementations before using them as a contract. The page-local
[Scrolls README](../app/mark2/shaolin-scrolls/_components/README.md) describes that UI.

- [Dedicated release App setup](release-app-setup.md) covers account setup and the harmless approval gate test.

- [Vercel Git disconnect and release bootstrap proposal](vercel-bootstrap-change.md) records the completed bootstrap execution reference; the release policy owns current readiness.
