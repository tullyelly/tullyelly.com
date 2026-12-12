---
name: jira-issue-creation
description: Create complete WU epics, stories, sub-tasks and other issue types from ordinary requests to file a ticket, add work or turn a plan into issues; keep previews read-only.
---

Use this same procedure in ChatGPT, Owen and Cipher. Read it through GitHub at
the requested ref, or in the current checkout. No shell or branch is needed to
read, draft or preview. Use live Jira read access for verified previews and Jira
write access only for an authorized create or correction. A plan is not create
authorization. If an essential capability is missing, return a labelled draft,
what remains unverified and the next step; never claim that a draft was saved.
Branch and commit rules remain in [jira-workflow](../jira-workflow/SKILL.md).

## Find the home and check duplicates

Honor a named parent; read it and validate project and hierarchy. Otherwise find
a matching open subject epic. Independent monthly one-offs go to the live open
odds-and-ends epic for the requested month; do not hardcode an issue key. An epic
has no story parent, a standard issue may belong to an epic, and a sub-task must
belong to a standard issue. Verify actual type support in WU metadata.

Search the parent's children and recent WU issues for the same outcome, paging
to completion. Include sub-tasks and distinguish recurring subjects and dates.
Return an existing clear match with its link instead of creating a duplicate.
On uncertain create outcomes or timeouts, repeat this search and read the match
before any retry. A different title alone does not establish different work.

## Build the complete intended form

Read every page of live WU create metadata, including optional fields, once per
requested type per request. Discover the connector's metadata operation rather
than assuming its name. Resolve field IDs, allowed values, users, teams and
options live; inspect editable metadata when necessary. Track each field as an
intended meaningful value, verified Jira default, Jira-managed, inapplicable
(with reason), scheduling omission, or unresolved. New optional fields receive
the same review. Required-only metadata is insufficient. If the connector cannot
expose or set an applicable field, identify it; do not silently drop it.

Use James's directions, then applicable parent context, comparable siblings and
verified project defaults. Parents and siblings supply context, not authority to
copy every field. For each supported type cover:

| Type     | Meaning and additional inputs                                                                                                                            |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Epic     | Independent collection/outcome; area and action title, reason, boundaries and acceptance. No invented parent.                                            |
| Story    | Independent outcome; area and action title, scope and testable acceptance. One point for a small story when supported; compare larger work.              |
| Sub-task | Concise contribution to a verified standard parent; step, result and checks. Inherit only semantically applicable context.                               |
| Chore    | Maintenance outcome, reason, scope and verification. Estimate only where supported.                                                                      |
| Spike    | Research question, bounded investigation, deliverable and decision criteria.                                                                             |
| Bug      | Observed versus expected behavior, reproduction and relevant environment, evidence and affected versions. Ask for missing facts.                         |
| Wax      | Inspect the type's actual fields and comparable Wax issues; include applicable environment, affected versions and evidence. Do not invent its semantics. |

For every create resolve project, type, valid parent, description, assignee,
reporter, priority, team, relevant components, reusable labels and supported
estimate. Routine WU work expects James as assignee/reporter, Medium and the
verified wu-tang clan team; verify identities and saved defaults. Resolve Start
date and Due date from a stated window or valid parent window. Monthly one-offs
use the Chicago intake date through month end unless directed otherwise. Do not
invent dates for other unresolved windows. Attach supplied files and link actual
related work when applicable. Ask one targeted question for unresolved applicable
inputs before creating the affected item; independent fully specified work may
continue. Never use placeholders to make a form look complete.

## Scheduling is independently directed

Omit both Sprint and Fix Version/s from every write unless James directs that
specific field for the item or batch. Validate each explicit direction live.
Sprint-only direction does not permit Fix Version/s and vice versa. Never infer
either from a parent, sibling, dates, active sprint or latest release. This also
applies to corrections and retries. Report automatic Jira inheritance as an
observed result; never clear it or change a parent to prevent inheritance.

## Save and verify

For an authorized create, send the resolved form using the available Jira tool.
Read the saved issue back, fetching all intended fields explicitly if the tool's
default view omits them. Compare every field, hierarchy and both scheduling fields
against the intended form and verified defaults. Distinguish omitted fields from
confirmed empty values. Correct omissions on the same key, re-reading first to
preserve concurrent edits. Respect scheduling omissions during repair. Unsupported
or unresolved values remain reported gaps, not successful completion. After any
uncertain response search before retrying; never create a second issue blindly.

Return link, real parent, completion/verification result, unresolved fields and
observed scheduling state separately from the fields sent. Leave status changes,
worklogs, closure, scheduling changes and delivery outside the create request
unless explicitly authorized. Database work retains James's manual ownership.

Dry-run examples are in [the acceptance record](../../../docs/jira-creation-examples.md);
they are examples, not project defaults or permission to create test tickets.
