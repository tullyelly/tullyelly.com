---
name: jira-workflow
description: Plan, execute or resume a Jira epic or selected group; support remote read-only plans and attribute checkout work in isolated review worktrees.
---

Use ordinary Plan, Execute and Resume requests with a named epic or selected
group. Plan is read-only with GitHub/Jira access; identify unavailable local
state honestly. Execute and Resume require authorized scope and appropriate
tools. Reconcile active ownership before work; reuse proven commits and keep
integrated acceptance with James. Issue creation stays in
[jira-issue-creation](../jira-issue-creation/SKILL.md), delivery in
[delivery-requests](../delivery-requests/SKILL.md).

Read [the owning workflow](../../../docs/jira-workflow.md) before starting or
resuming work and before committing. Inspect live Jira scope, hierarchy and
prerequisites, local changes and local/remote refs. Explicit instructions take
precedence over saved context; the epic execution order may supply an unambiguous
next ready child. Ask only when attribution or epic selection remains ambiguous.

Use the [status procedure](../../../docs/jira-workflow.md#work-status-and-james-handoffs)
on authorized Execute and Resume. Verify actor, writer, issue, ancestors and
current activity before each change. Start actual work In Progress. When only
James can advance an item, maintain one actionable handoff and mark it BLOCKED.
Verify resolution before resuming. Leave manual decisions, queues, ordinary
waits and closed parents alone. Read back every write, including uncertain
results. Keep Plan, preview, investigation, status and read-only Resume free
of writes. Use the same policy through live connectors or checkout tooling.

On authorized Execute, Resume and PR delivery, use
[review reconciliation](../../../docs/jira-workflow.md#review-completion-and-recovery).
Generate the Jira review section from verified private scope. After App
creation, update or promotion, verify live identity, head, ready state and
mapping. Move only completed children to Done, subtasks first. Preserve
drafts, owner tasks and manual decisions. Reconcile missed writes, rework
and replacements from history and receipts. Never close an epic.

Automatically start each independent review in a new linked worktree at
verified main. Use the owning guide's claim commands before editing. Multiple
reviews may share an epic. Resume only a verified owned continuation, including
legacy reviews. Never recycle a merged branch. Preserve drafts and disputed
work, continue independent scope and coordinate collisions without asking
James for routine branch choices. Keep the supplied Chronicle key and isolate
its content. Load the session's own verified context; never borrow another session's active
item. Review staged scope yourself, then use the guarded commit command. A key
check does not establish semantic correctness, Jira ingestion or completion.
Preserve author identity, unrelated changes, manual database ownership and release
approvals. Report epic, branch, item-to-commit mapping and outstanding steps.
