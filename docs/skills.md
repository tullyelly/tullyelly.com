# Shared repository skills

For “log two stops yesterday” or “show what I still need to write up”, use [experience capture](../.agents/skills/experience-capture/SKILL.md). New collection operations are not active.

Use [log-table-schema](../.agents/skills/log-table-schema/SKILL.md) for restaurant meals, diner assessments and later Table Schema drafts.

Use [log-golden-age](../.agents/skills/log-golden-age/SKILL.md) for antique shop visits, booth finds and follow-up links.

Use [log-usps](../.agents/skills/log-usps/SKILL.md) for postal stops, service observations and explicitly confirmed trade associations.

Use [log-save-point](../.agents/skills/log-save-point/SKILL.md) for play sessions and independent game reviews.

Use [log-crates](../.agents/skills/log-crates/SKILL.md) for listening sessions or recording reviews, independent of physical ownership.

### CardAttack capture preparation

Use the [owner handoff](card-experience-operations.md) for disabled operations and proof boundaries.

- [log-lcs](../.agents/skills/log-lcs/SKILL.md) for shop and retail visits.
- [log-tcdb-trade](../.agents/skills/log-tcdb-trade/SKILL.md) for trade milestones and later processing.
- [log-set-collector](../.agents/skills/log-set-collector/SKILL.md) for dated balances.
- [link-card-snapshot](../.agents/skills/link-card-snapshot/SKILL.md) for confirmed sources of an existing measurement.

Start at [AGENTS.md](../AGENTS.md), then read the one relevant skill and its
required guide. This repository is the authoritative workflow source for
ChatGPT, Owen and Cipher. Skills are readable Markdown; GitHub access does not
install them, run their scripts or expose local drafts.

## Find the procedure

| Everyday request                                             | Skill and essential guide                                                                                                                                                                | Capabilities needed                                                                                                                                                                                          |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| File a WU ticket; preview a new story/sub-task               | [Jira creation](../.agents/skills/jira-issue-creation/SKILL.md); [Jira guide](jira-workflow.md)                                                                                          | GitHub guidance plus live Jira reads for verified preview; Jira writes for authorized create and readback                                                                                                    |
| Plan, execute or resume an epic/group                        | [Jira workflow](../.agents/skills/jira-workflow/SKILL.md); [owning procedure](jira-workflow.md#plan-execute-and-resume)                                                                  | Plan: Jira and live GitHub refs/PRs; checkout inspection when available. Execution/commits: owning checkout, shell/scripts and verified session context                                                      |
| Generate Dependabots, replay a date or add to a named MDX    | [Generate Dependabots](../.agents/skills/generate-dependabots/SKILL.md)                                                                                                                  | GitHub events, accepted art and read-only production Scroll. Named MDX edits reuse verified R2 art or resume after exact upload approval.                                                                    |
| Generate Cipher Says; pasteable recap                        | [Cipher Says](../.agents/skills/cipher-says/SKILL.md); [authoring](authoring.md)                                                                                                         | Guidance, topic and explicit release ID suffice for snippet; omitted ID needs verified read-only production lookup; file edit needs current MDX/checkout                                                     |
| Give me a tullyelly.com summary; milestone recap             | [Site summary](../.agents/skills/tullyelly-summary/SKILL.md); [guide](tullyelly-summary.md)                                                                                              | Read-only GitHub/Jira/Neon/Vercel and relevant linked sources; partial reports disclose gaps; current production release required; checkout edit or pasteable MDX                                            |
| Log a LEGO build or draft its story later                    | [Log Bricks](../.agents/skills/log-bricks/SKILL.md); [operation guide](log-bricks.md); [local enablement](bricks-logging-operation.md)                                                   | Explicit log request and enabled protected runner with restricted PostgreSQL routines; checkout has no credential; previews stay read-only                                                                   |
| Generate snapshots for a Chronicle/date                      | [Snapshots](../.agents/skills/generate-snapshots/SKILL.md); [authoring](authoring.md)                                                                                                    | Checkout with current drafts and generator, shell and read-only production Neon; verified payload/source identity before apply                                                                               |
| Audit homie/clan relationships; explicitly update production | [Relationship audit](../.agents/skills/audit-homie-clan-relationships/SKILL.md); [graph semantics](tag-relationships-view.md); [protected operation](cardattack-membership-operation.md) | Fresh read-only inventories and evidence; explicit updates require the separately activated CardAttack runner; owner executes structural/held repair SQL                                                     |
| Write/edit Chronicle or static MDX; optimize images          | [Content and images](../.agents/skills/content-images/SKILL.md); [authoring](authoring.md), [inference](contentlayer-inference.md), [images](images.md)                                  | Guidance can support drafts; actual editing/optimization needs current files/assets, checkout and scripts; optimization removes processed inputs                                                             |
| Prepare/review migration, repair, grants or ledger           | [Database migrations](../.agents/skills/database-migrations/SKILL.md); [manual procedure](manual-migrations.md)                                                                          | Guidance and supplied SQL allow limited review; readiness needs live read-only targets, history and checkout/static validation. James executes canonical then ledger, development before approved production |
| Commit, open/update PR or deploy                             | [Delivery](../.agents/skills/delivery-requests/SKILL.md); [App review publication](release-app-setup.md#publish-an-ordinary-review-branch)                                               | Live GitHub and owning checkout/scripts, Jira context, checks and verified App identity; merge/release need their own authorization and human gates                                                          |
| Change authorization features/grants                         | [Authorization](../.agents/skills/authorization-features/SKILL.md); [contract](authz/AUTHZ-CONTRACT.md)                                                                                  | Guidance for review; implementation needs checkout/tests; database writes remain James's manual handoff                                                                                                      |

## Merged branch cleanup without personal SSH

For remote branch cleanup, use the existing [App cleanup procedure](release-app-setup.md#app-authenticated-merged-branch-cleanup).
Plan first, preserve unmerged and active work, and use explicit branch/SHA deletion
only within James's requested cleanup scope. Do not ask James to unlock personal
SSH for this App-supported operation. App availability, network approval and local
Git metadata permissions are distinct checks. Missing App access is a blocker,
not permission to provision another identity or bypass branch protection.

## Reading through GitHub

Use `tullyelly/tullyelly.com`'s current default branch, presently main, unless
James specifies a ref. Read AGENTS.md at that ref, follow this index or its direct
skill links, then the relevant guide. Resolve relative links against their source
file at the same ref. State the ref/SHA actually read, not merely a main URL.
For an unmerged change, honor its explicit candidate branch/SHA throughout.
Fetch file contents through the connected GitHub tool; a search excerpt alone
is not the complete procedure. Verify live Jira fields and GitHub state when the
procedure requires them. Guidance alone cannot prove current data or execution.

Cipher uses its current checkout, including applicable nested AGENTS.md files,
and identifies local differences from the requested/default ref. Report any
unpublished file that a remote reader cannot see. Missing GitHub/Jira/Neon access
means the relevant check is unverified; do useful drafting with available inputs
and hand off the exact remaining step. Never describe an unavailable tree as clean.

From AGENTS.md alone, a remote reader can follow this index to:

- Jira preview: `.agents/skills/jira-issue-creation/SKILL.md`.
- Pasteable recap: `.agents/skills/cipher-says/SKILL.md`.
- Migration review: `.agents/skills/database-migrations/SKILL.md`, then `docs/manual-migrations.md`.

## Standing instruction

James can append this identical instruction to ChatGPT and Owen while retaining
existing preferences. Product-specific connection setup stays outside workflow
rules. Both assistants already have standing instructions; no settings change
or new installation is needed for this initiative.

> For tullyelly.com or WU Jira requests, read AGENTS.md from tullyelly/tullyelly.com on GitHub main, unless I specify another ref. Follow the relevant linked skills and guides. Use live Jira and GitHub evidence. For WU issues, check duplicates, complete applicable fields and verify saved values. Only set Sprint or Fix Version when I direct that field. Keep previews read-only. If access is missing, say what you could not verify and give a short handoff. Leave database writes to me unless I explicitly authorize and activate the scoped protected Bricks or CardAttack operation. Preserve release approvals.

[Choose validation checks](validation.md#choose-checks) for the current change.

## When a step is unavailable

Give a short handoff: requested outcome; issue/file/date; source/ref checked;
verified progress; missing input or capability; exact next step and its owner.
Label drafts, partial reviews and unverified state explicitly. Never claim an
unobserved command, file change, clean working tree or assistant response.
Missing tools do not relax database, branch, authorization, CI or release rules.
See the [capability review and fixtures](shared-skills-capability-review.md) for
reviewed files, retained behavior and checkout/remote comparisons.

[Cross-assistant acceptance](shared-skills-acceptance.md) contains the identical
read-only prompt, candidate evidence and recorded post-merge observations.

## Grouped writer hold

Use the [grouped pilot procedure](experience-rehearsal.md) for “show writer health”, “prepare renewals due within 30 days” and “disable LCS”. Keep standalone LCS enrollment paused. LCS and USPS share one Experiences enrollment per environment with separate approvals. Both remain disabled and unsaved. Never request standalone credentials. Preserve installed Bricks and CardAttack access.
