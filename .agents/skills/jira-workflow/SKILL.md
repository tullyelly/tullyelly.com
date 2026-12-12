---
name: jira-workflow
description: Plan, execute or resume a Jira epic or selected group; support remote read-only plans and attribute checkout work on the shared daily epic branch.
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

Automatically reuse a fully merged epic branch when live checks establish safe
reuse from current main. A prior merge or stale day alone is not a reason to ask
permission. Follow the owning workflow's safe-reuse checks, preserve all local
and remote work, and refresh verified daily/session context. Resolve routine
reversible issues autonomously; ask only about a concrete unresolved risk or
ambiguity. Never reset, force-push or bypass the shared mutation lock.

Use one shared epic branch; never create child, author or publication branches.
Load the session's own verified context; never borrow another session's active
item. Review staged scope yourself, then use the guarded commit command. A key
check does not establish semantic correctness, Jira ingestion or completion.
Preserve author identity, unrelated changes, manual database ownership and release
approvals. Report epic, branch, item-to-commit mapping and outstanding steps.
