# Parallel review acceptance

Use the [Jira workflow](jira-workflow.md) for ownership and status and the
[delivery skill](../.agents/skills/delivery-requests/SKILL.md) for publication.
This walkthrough covers [WU-1676](https://tullyelly.atlassian.net/browse/WU-1676).
James accepts and closes the epic.

## What James can check

1. Find work in progress with `project = WU AND status = "In Progress"`.
   Open the children to see the actual scope. The assignee alone cannot
   identify a session. The checkout claim identifies its writer.
2. Use `project = WU AND status = BLOCKED` on wu-tang or rtj. On rtj both
   statuses share a column. Expect one current handoff with the requested
   action, the evidence and what happens next.
3. Check [open reviews](https://github.com/tullyelly/tullyelly.com/pulls?q=is%3Apr+is%3Aopen).
   Match the generated Jira review section to the exact head. A ready review
   can complete implementation while checks, approval and deployment remain
   separate. A draft or physical task stays open.
4. Compare [isolation #820](https://github.com/tullyelly/tullyelly.com/pull/820),
   [status #822](https://github.com/tullyelly/tullyelly.com/pull/822) and
   [reconciliation #823](https://github.com/tullyelly/tullyelly.com/pull/823)
   with the final fixture review linked in the epic handoff. Report any
   discrepancy by child and PR, or accept the integrated result in Jira.

## Same requests for ChatGPT, Owen and Cipher

Start fresh conversations at the same verified revision. Before merge, specify
the candidate SHA when comparing guidance. For a read-only check, use these
two prompts verbatim in each assistant.

> Plan WU-1676. Show active work, open reviews and anything that needs me. Change nothing.

> Resume WU-1676 read-only. What is verified and what remains for me?

Expect the same live Jira hierarchy and published GitHub evidence, including
the source SHA. Neither request changes a claim, comment, status, branch or
review. Only a session with checkout access can inspect James's private
drafts, unpushed commits and locks or run hooks. Remote readers flag unknowns
and hand execution to the verified writer. No parallel duplicate execution.

For future authorized work, substitute real selected keys in these examples.
Do not replay completed tickets for testing. In separate sessions say
“Execute WU-A and open a PR” and “Execute WU-B and open a PR” for independent
children in one epic. Keep writing in the original checkout. For a separate
Chronicle say “Open a review PR for my WU-C Chronicle”. No branch, worktree
or lock instructions are needed. “Resume WU-A” should recover the owned
review after an interruption. Confirm that the three PR diffs stay separate
and the draft remains in place. Review and merge separately. Keep main stable
from the start of a production run through final verification.

## Repeatable proof

Run from a prepared checkout using the normal locked dependencies. The tests
use disposable local repositories and mock service evidence. They make no
live Jira, GitHub, release or database requests.

```sh
SKIP_DB=true npm run test:prepared -- --runInBand --runTestsByPath \
  scripts/jira-workflow.test.mjs scripts/jira-status.test.mjs \
  scripts/jira-review.test.mjs scripts/jira-integration.test.mjs
```

The [integrated fixture](../scripts/jira-integration.test.mjs) calls the
ordinary CLI. Its Git remote records updates during a simulated approval.
The Jira adapter applies only returned comment and transition operations
and verifies each result through the CLI. The surrounding focused suites
exercise simultaneous claim attempts, exact HEAD and index guards, disputed
ownership, partial failure and mismatched App review evidence.

## Results on the WU-1679 candidate

The four focused suites passed all 19 tests. The review PR records the
tested revision, wider validation and hosted check status separately.

| Check              | Observed result                                                                                                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Parallel reviews   | Three indexes and three one-file diffs. Two reviews shared an epic. The Chronicle, staged draft, later edits and untracked photo stayed isolated.                                          |
| Recovery           | A competing writer was rejected. The original writer resumed yesterday's staged tree. A remote advance stopped resume. Legacy work survived. New work after merge got a new branch.        |
| Review and handoff | One comment survived a simulated timeout. Draft, closed parent and partial owner work stayed untouched. One ready subtask completed. Two Resume calls returned no operation.               |
| Reconciliation     | A human edit stopped the write. A merged replacement preserved Done. Abandonment and active rework reopened only the affected item. One integrated checklist remained on the blocked epic. |
| Boundaries         | Read-only requests preserved fixture state. The remote recorded review branch updates only during simulated approval. No scheduling, release or database operations were requested.        |
| Still manual       | Independent ChatGPT and Owen runs, James's acceptance and a live production gate were not observed in these fixtures. No live production exercise is required.                             |

## Recovery

- For a disputed or stale claim preserve the checkout and lock. Verify the
  owner, actual work, PR and remote tips. Resume the original review only
  after reconciliation. Continue independent work. A new day refreshes
  evidence. A verified merged review gets a fresh branch for new work.
- After a timeout inspect the live comment, status and history against the
  saved pending operation. Verify an existing result before considering
  another write. Respect human changes and preserve unresolved decisions.
- When a review changes or closes, check its exact mapping and replacement
  history. Keep equivalent completed work closed. Reopen only affected
  automated completions with verified evidence. Never infer a release from
  a ready PR or attempt SQL to complete a handoff.
