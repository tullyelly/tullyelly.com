# Jira-led independent reviews

Issue creation belongs to [the creation skill](../.agents/skills/jira-issue-creation/SKILL.md),
including duplicate checks, complete forms and independently directed scheduling.
This guide owns planning, execution, branches and commits.

Jira owns scope, hierarchy, acceptance criteria and dependencies. Git owns branch
and commit state. Read the selected issue and parent on start/resume. Priority is
explicit current instructions, your own persisted session context, then a clear
next ready item in the epic. Ask one focused question if several remain. Never
infer child ownership from an epic branch or completion from today's date.

## Select and recover context

Cipher handles these steps for ordinary requests, including “Execute WU-1411”,
“Resume WU-1411” and a supplied-key Chronicle. Plan and read-only Resume never
claim or refresh. One coherent review can own several verified items. Two
other children of the same epic can each have their own PR.

1. Verify Jira hierarchy, status and dependencies. Inspect all local and live
   branches, open and merged PRs, commits, remote owners, `git worktree list --porcelain`,
   private claims, legacy session files, locks and each relevant checkout's HEAD,
   index and untracked changes. Check for overlapping keys and edits across
   machines. Reconcile disputed ownership with the writer before editing.
   Skip disputed work and continue independent authorized items. Never expire
   another session by age, remove its lock or infer abandonment from silence.
2. Generate a unique session UUID and export it as `JIRA_OWNER` for every command
   including hooks. Keep it in private session history. Prepare a private JSON
   file outside the index from live evidence. Supply `verifiedAt` (current ISO
   timestamp), `main` (live full SHA fetched locally), `tip` (live branch SHA or
   null for an absent branch) and `items`. Each item records `key`, real `parent`,
   `epic` and `kind` (work or content). Set `type` to subtask for a verified
   intermediate story. For epic-owned work use the epic key in all three fields.
3. Run `node scripts/jira-workflow.mjs start /private/input.json`. Use the
   returned lowercase feature branch and checkout. Leave James's index and
   drafts intact. Transfer only reviewed selected files after checking destination
   paths and diffs. Install dependencies and normal Husky hooks there before
   committing. Never copy credentials. The common Git directory's
   `jira-mutation.lock` serializes claims, commits and cleanup. Each linked Git
   directory holds its own private `jira-review.json` with owner, scope and
   selected commit items. Locks cannot coordinate separate clones.
4. For continuation, verify the exact open PR or unpublished work, current
   ownership and ancestry. From that worktree run the same command with
   `resume`, adding `branch`, `head` and `merged` (false after verification).
   Refresh before edits, after pushes, on a new Chicago day and to select a
   subset of the original scope for one commit. Reconcile changed remote tips
   first. During an explicitly authorized unpublished rebase, hooks verify
   the recorded original branch, commit ancestry and live main. Recheck staged
   scope and ownership after resolving conflicts. Never stash, reset, force-push or discard divergent work. For a legacy
   unclaimed linked review use `adopt` once after confirming exclusive ownership.
   Preserve in-flight legacy hooks until the new tooling is integrated. Keep
   the deletion of tracked session metadata when integrating main.
5. After confirmed merge run `finish` in the owned checkout with refreshed
   evidence and `mergedHead` from the merged PR. Only a clean, fully integrated
   checkout releases its claim. Preserve the branch and worktree. Investigate
   squash merges, missing owners, stale locks and unpublished tails manually.
   Recover an interrupted session only after confirming exclusive handoff with
   its owner and rechecking all evidence. Always start new work from fresh main.

## Commit routine

Inspect the unstaged and staged diffs; stage only the selected item's changes.
Capture HEAD and the staged tree after staging. Commit with:

```sh
node scripts/jira-workflow.mjs commit EXPECTED_HEAD EXPECTED_TREE \
  '[WU-1411] Isolate review worktrees'
```

The command holds a shared Git mutation lock, checks branch/context/day, HEAD,
staged tree and issue references, and invokes ordinary Git commit with existing
hooks and author identity. All collaborating sessions must use this lock/routine
and serialize staging, context changes, branch changes and pushes; stop if someone
else's staged changes appear. Git's index lock alone does not serialize semantic
staging. Hooks also reject an absent or contradictory context. A lock conflict
means inspect the other stream, not delete its lock. A crashed lock requires
checking that its owner has stopped before manual removal.

Messages start `[WU-1271] Description`. Prefer one coherent commit per child.
Inseparable multi-item commits start `[WU-1271] [WU-1270] Description` and include
one `WU-KEY: scope` line per key in the body. All keys must be in your verified
session context. The epic alone is valid only for genuinely epic-owned work.
The helper enforces deterministic facts, not semantic staged-scope correctness.
The prepare-message hook inserts the sole selected key when James omits it;
it does not guess among several keys. Invalid or missing Jira context blocks.

For Chronicle/MDX work James supplies the exact valid Jira item. Keep that key
even if its parent is in another epic; `kind: content` allows only content
paths (Chronicles, static page.mdx, image assets and their generated manifest).
Do not reparent the item or sweep in another stream's changes. Existing content,
asset and publication checks still apply.

Before pushing, fetch and reconcile live remote advancement on this same branch;
never force-push. Inspect GitHub/Jira integration read-only when available. A key
in a commit is evidence of attribution only; Development-panel ingestion must be
observed separately. Do not install integrations or alter credentials.

Use `[WU-1260]` in the review PR title and enumerate every child/content key and
commit. Preserve commits through merge where possible. If squashing, include all
keys and their scope mapping in the resulting commit and PR. Continue through
existing reviewed-main CI and protected release procedures only when authorized.
No automatic Done transitions, Smart Commit commands, worklogs or deployment.
Keep main stable throughout an active production run.

## Plan, Execute and Resume

Ordinary “Plan WU-KEY”, “Execute WU-KEY” and “Resume WU-KEY” requests use this
procedure. Accept an explicit list or named group within a mixed epic. Read the
epic and complete descriptions/acceptance of selected children before work.
Fetch all pages of epic children and their sub-tasks, then resolve live dependency
links and any prerequisites outside the selection. A relates link is not by
itself a blocking dependency. Explicit current scope/order wins over older group
text; preserve real prerequisites and report conflicts rather than silently
expanding scope. Leave unrelated children untouched.

### Plan; no state changes

Read live Jira, GitHub main/requested ref, relevant commits, remote branches and
open PRs. Compare each selected outcome against implementation and validation
evidence; status alone and a key in a commit are insufficient. With a checkout,
inspect HEAD, index, unstaged/untracked work, worktrees and session/lock ownership.
With GitHub and Jira only, use the same ordering and scope, identify the remote
ref/SHA and PRs actually checked, and label local changes, local ownership and
unavailable test results unverified. Never call an unseen working tree clean.

Report selected keys in order, evidence of implemented or accepted work,
prerequisites, competing PRs, blockers, exclusions and ready next work. Distinguish
implemented, tested, merged and accepted. A plan or progress check never switches
branches, writes session context, creates issues, changes fields/status, launches
execution/cloud tasks or starts a second run. If evidence is unavailable, provide
an explicitly provisional plan and the exact missing check.

### Execute; bounded by the request

Follow the authorized sequence and real dependencies. Before mutation check for
an active run or competing implementation; reconcile ownership rather than
starting a second stream. Apply the existing review claim and guarded
commit routine above. Implement and validate
each independent change, review its scope, and commit against its actual child.
Record key, exact commit, checks, findings and acceptance gaps. A read-only
investigation may end with findings alone. Reuse proven existing work.

For database steps use [database-migrations](../.agents/skills/database-migrations/SKILL.md)
and the manual two-file handoff; James executes SQL. Isolate a blocked dependency
and continue independent authorized work. Execution alone grants no issue
creation, planning-field/status changes, closure, scheduling, merge or deployment.
Issue creation and delivery retain their own skills and explicit endpoints.

### Resume; reconstruct before continuing

Refresh the epic, selected scope, live dependencies, main, review branch, PRs,
worktree/session ownership, commits and validation evidence. Read interrupted
changes before attributing them. Compare expected acceptance with actual diffs,
not a stale Jira status or cached test count. Skip verified implementation; keep
remaining acceptance visible. Do not duplicate an uncertain create or commit,
overwrite another session, or repeat a manual SQL step without read-only evidence.
New scope/conflicts are surfaced, not silently added. A second Resume makes no
new implementation for already verified work. Continue ready authorized items;
when an active owner or unresolved collision remains, hand off that item and
continue only independent work. A read-only Resume/progress request stays a Plan.

Finish with one concise row per selected child: implementation or findings,
commit/ref, validation, blocker and next decision. James owns integrated
acceptance and closure. [Tabletop examples](jira-planning-examples.md) exercise
these modes; examples do not authorize running an epic.
