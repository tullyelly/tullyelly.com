---
punctuation: allowed
---

# Shared assistant repository context

## Start here

This is tullyelly.com: Next.js App Router, TypeScript, Tailwind, Chronicle MDX
through Contentlayer, static MDX routes, and Postgres-backed persona tools.
NextAuth uses Google and Prisma only for the `auth` schema; domain SQL uses
`lib/db.ts` and `db/pool.ts`. Production builds must not query the database.

ChatGPT, Owen and Cipher use this repository as the shared workflow source.
Start with the [skill index](docs/skills.md) for ordinary requests and access
requirements. Read the relevant complete skill and guide at the intended ref.
Remote readers can use GitHub and live service evidence without a checkout;
report local drafts and unavailable checks as unverified.

For checkout work, inspect current files and applicable nested AGENTS.md files
before editing. Checkout commands and validation below apply when performing
those steps; reading a skill does not require a shell or authorize execution.
Read only relevant context below; implementation and tests establish current
behavior. Historical proposals and generated dumps are not current contracts.
Update the owning documentation when behavior, commands, or procedures change.
Orientation: [README](README.md). Workflow: [CONTRIBUTING](CONTRIBUTING.md).

## Shared Jira workflows

For requests to file a ticket, create an epic/story, add a sub-task or turn a plan
into issues, read [Jira creation](.agents/skills/jira-issue-creation/SKILL.md).
Previews and plans stay read-only; this procedure is usable through GitHub.

Follow [.agents/skills/jira-workflow/SKILL.md](.agents/skills/jira-workflow/SKILL.md)
and [the Jira workflow](docs/jira-workflow.md) for Plan, Execute and Resume.
Plans stay read-only. For checkout execution, follow branch/session rules on
start/resume and before commits.
Use one shared daily epic branch for James and Cipher, including supplied-key
Chronicles. Attribute each commit to its actual verified child item; preserve
session-specific context and serialize Git/index mutations. No separate story,
author or agent branches. Jira attribution does not authorize release or SQL.

For ordinary “commit this,” “open/update a PR,” or “deploy this” requests, follow
[delivery requests](.agents/skills/delivery-requests/SKILL.md). Use the existing
profile tooling automatically; James need not choose a lane or special prompt.
Review PRs must be authored by the configured GitHub App, not the human approver
`tullyelly`; follow the delivery skill's identity checks before creating one.

## Universal rules

- Use npm. Do not start the dev server; the user handles it locally.
- Preserve unrelated working-tree changes. Keep changes focused.
- Never commit secrets or real `.env*` files. Production migrations and deployments
  require a concrete reviewed release and human approval through the protected
  workflow in [production releases](docs/production-releases.md). Preparation,
  policy edits, branch pushes, and MCP access are not production authorization.
  Only the coordinator may initiate an approved release; never approve its gate
  on the user's behalf. Honor URL safety checks and environment guards; do not
  bypass them. Never automatically restore/reset production or reverse migrations.
- Preserve server authorization and dynamic behavior. Do not put sessions or
  request capabilities in a global cache. Menu visibility is not permission.
- Do not change licensing, branding, palettes, persona names, or public URLs;
  renaming `tullyelly`/`shaolin` identifiers requires an approved ticket.
- Strict TypeScript; new `any` requires a TODO and ticket. Use existing ESLint,
  Prettier, UI primitives, Radix dialog wrappers, and design tokens.
- User-visible MD/MDX and JSX text prohibits em dashes; use semicolons.
  Tests/vendor and annotated quotes (`// punctuation-allowed` or frontmatter
  `punctuation: allowed`) are exceptions.
- Use FlowersInline for section acknowledgments; at most one Flowers call per
  section, with matching items surfaced on `/credits`.

## Analytics database operating boundary; WU-1205 amendment

James executes reviewed migration, repair, grant and migration-ledger SQL manually
through his existing DataGrip connections: existing development first, then
existing production after development validation and fresh checks embedded in
the production execution files.
Except for the approved log-bricks case below, Cipher and every delegated agent
have read-only access to both databases through
all routes, including scripts, tests, APIs, browser actions and workflows. They
must not trigger migration executors, seeds, cleanup, rollback fixtures,
authentication/session writes, collection or import. Runner status/verify can
initialize the ledger and are not read-only inspection tools.

Do not create/reset/rename/delete/promote/restore Neon branches or change default
branches, endpoints, roles, database URLs or environment files. Do not request a
new DataGrip connection or configure `.env.analytics-test.local`. Use existing
authorized read-only access; if unavailable, give James read-only SQL and report
the limitation. Never retrieve or expose credentials. Preserve disposable-test
guards; do not spoof metadata or redirect the write suite at existing development.
Run safe mocks; label database-writing integration tests unrun. James operates
write-producing development checks; Cipher verifies their results read-only.

Normal scheduled Cron writes after James enables analytics are application
behavior, not permission for agents to initiate collection. Existing application
release machinery and human approvals remain in place. The legacy analytics SQL
executor is not authorized by this policy. No new recovery environment or
mandatory isolated restore proof is required; document actual backup coverage,
unrun recovery checks and accepted limitations before production approval.

## Approved skill exception; Bricks logging

For an explicit LEGO log request only, agents may use the enabled, reviewed
named Bricks operation following [log-bricks](.agents/skills/log-bricks/SKILL.md)
and [the secure operation guide](docs/bricks-logging-operation.md). Routine logs
need no manual SQL. The PostgreSQL-enforced scope permits missing header/day
inserts, confirmed same-day bags replacement, immutable request receipts and
minimal durable audit. No header corrections, deletes, generic SQL, app/admin
credential, unrelated data or unsolicited collection is authorized.

WU-1409 replaces the old same-user/admin enablement instructions. Secrets, write
policy and reviewed artifacts must stay outside the editable checkout and agent
execution identity. Only the protected adapter may access the isolated runtime
credential. Never self-approve, repin an artifact/policy, weaken TLS, restore a
legacy path or use a broad write tool as fallback. Missing authorization or
excess privileges blocks saving. Readiness and emergency stops fail closed.
Structural SQL/grants and credential provisioning remain owner-controlled;
preparing or reading these files never authorizes application or activation.
WU-1408's remote clients, optional ratings and completion history remain future
work. Previews, MDX-only requests, audits and unrelated database work stay
read-only. Logging never authorizes commit, publication, merge or deployment.

For application automation, distinguish exact reviewed Neon platform defaults
from application privileges. Use the supported application-scoped policy in
[the Bricks guide](docs/bricks-logging-operation.md): no provider-support dependency,
managed ACL rewrites, pg_catalog grants or branch-wide PUBLIC changes. Pin native
and definer dependency inventories; reject unexpected rights and code drift.
Preserve applied 105 history. Policy repair stays disabled; private enrollment,
expiry changes and production activation keep their own approval boundaries.

## Mandatory database preparation handoff

Except for the explicit existing-schema log-bricks operation above, for every
database mutation or ledger change follow the existing
[database-migrations skill](.agents/skills/database-migrations/SKILL.md) and
[manual procedure](docs/manual-migrations.md). Cipher prepares; James executes.
Use two complete DataGrip files: canonical migration first, separate ledger SQL
only after success; development then approved production. Embed essential checks
inside those files. Stop on failure; never automatically replay a successful
migration to fix ledger recording. Cipher handles safe validation/read-only checks
and release compatibility preparation. Extra diagnostics/tests are engineering
work, not James's normal checklist. Keep the final handoff brief with the two
exact paths and actual blockers; never imply prepared SQL is applied.

## Checkout validation

Run `npm run verify:agent` before review; it prepares once, lints, typechecks,
generates Prisma, runs full thresholded Jest coverage once, and builds Next.
Do not repeat those checks after a successful run.
For later eligible Chronicle-only publication, the reviewed content profile in
[validation](docs/validation.md#chronicle-content-profile-wu-1117) replaces unrelated
application validation; engineering and uncertain changes retain verify:agent. Fix failures caused by changes;
report existing failures and incomplete checks accurately. Do not skip CI checks.
Additional required checks and prerequisites are owned by
[validation](docs/validation.md), including formatting, metadata, content/images,
Vitest, Playwright, and SEO. Static documentation checks: `npm run docs:check`.

## Task to context

| Task                    | Read before editing                                                                                      |
| ----------------------- | -------------------------------------------------------------------------------------------------------- |
| Chronicle or static MDX | [Authoring](docs/authoring.md), [inference](docs/contentlayer-inference.md)                              |
| Images                  | [Images](docs/images.md), [generated files](docs/generated-files.md)                                     |
| UI or dialog            | [UI conventions](docs/ui.md), [hydration](docs/hydration.md)                                             |
| Database or migration   | [Database](docs/database.md), [migrations](docs/migrations.md)                                           |
| Authorization or menu   | [Authz contract](docs/authz/AUTHZ-CONTRACT.md), [workflow](docs/authz/WORKFLOW.md), [menu](docs/menu.md) |
| Caching or freshness    | [Caching](docs/caching.md), [TCDB refresh](docs/tcdb-refresh-strategy.md)                                |
| Tests or CI failure     | [Validation](docs/validation.md), relevant test/config and complete CI logs                              |

[Docs index](docs/README.md) identifies current, historical, and reference material.
Task-specific skills live in `.agents/skills/<name>/SKILL.md`; use them when their
triggers apply, rather than loading every skill for every task.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
