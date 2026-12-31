# Epic workflow tabletop checks; WU-1392

These fixtures exercise the [owning procedure](jira-workflow.md#plan-execute-and-resume).
They are walkthroughs, not live test issues, SQL operations or a second execution.

## Plan, Execute and repeated Resume

Fixture epic has six selected children in explicit order: A prerequisite,
B already implemented, C with competing PR, D manual SQL, E independent docs,
F interrupted code. Fixture evidence includes A's merged acceptance/checks,
B's exact commit and passing checks, C's active owner, D's unapplied migration,
E's empty implementation and F's saved diff with no commit. Jira still says To Do
for B; that stale status must not cause another implementation.

| Command                            | Reviewed decision                                                                                                                                                      | Result of tabletop review                                               |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Plan                               | A verified prerequisite, B implementation verified, C collision, D James handoff, E ready, F inspect ownership/diff                                                    | Pass; zero state changes, clear evidence and gaps                       |
| Execute                            | Reuse A/B; isolate C; prepare D's canonical and separate ledger files without executing; implement/test/commit E; reconcile F with its owner before continuing         | Pass; independent work proceeds, no second run or SQL writes            |
| Resume after interruption          | Re-read Jira/Git/PR/check evidence; preserve C's work, report D awaiting James, skip E's proven commit; inspect F's saved diff and finish only with resolved ownership | Pass; no stale-status trust, reset or duplicate implementation          |
| Second Resume                      | Exact commits/checks now prove B/E/F; D still pending human execution; C still owned                                                                                   | Pass; no new commits for B/E/F, blockers remain visible                 |
| Scope added since interruption     | New child G appears outside selection                                                                                                                                  | Pass; show excluded G; do not implement it without authorization        |
| Required prerequisite inaccessible | Cannot establish A's state                                                                                                                                             | Pass; dependent work blocked/unverified; independent E remains eligible |

## Status examples for authorized execution

- “Execute D and E” starts the owned work. After preparing D, comment once
  with both file links, ask James to run development SQL and state that Cipher
  will verify readback. Verify BLOCKED on D. Keep E and its active epic In
  Progress. No scheduling edits.
- “Resume D” after a timeout finds the saved handoff by ID and verifies it.
  Leave the block while the SQL is pending. Once readback confirms the action
  and work restarts, verify In Progress. A second writer observing an edited
  handoff or a new manual hold stops and reports the conflict.
- At integrated acceptance use one epic handoff with the PR links and a short
  checklist covering each deliverable. Verify BLOCKED and leave closure to
  James. “Check progress” reports the same state without changing it.

## WU-1389 read-only plan; December 12, 2026

Cipher read the epic, complete five selected stories, all eight epic children
and their sub-task/link fields through a complete Jira search page. The selected
stories had no sub-tasks and were To Do. Related links do not establish additional
blockers. The epic explicitly selects this order:

1. WU-1390; creation and duplicate rules.
2. WU-1392; Plan/Execute/Resume procedure.
3. WU-1395; shared discovery index, consuming the first two.
4. WU-1396; capability review of those paths and existing workflows.
5. WU-1397; candidate preview, then James's observed cross-assistant acceptance.

Exclude WU-1391, WU-1393, WU-1394 and later unrelated work. Their original December
sequence does not override this explicitly selected group. No external blocking
prerequisite was found for this group; WU-1397's final acceptance requires merged
main and actual fresh responses from all three assistants.

| Evidence available                                          | Same scope/order    | Completion and availability                                                                                                                                                                                                                        |
| ----------------------------------------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Checkout plus Jira and GitHub                               | The five keys above | Initial main `6d8fbd9fe710121af949f7ad6bf86daa821c7409`; clean initial tree, no WU-1389 branch before this run, only unrelated open dependency PR #740. WU-1390 then implemented in this session; later work must reuse its commit/check evidence. |
| Remote-only view of that initial main plus same Jira/GitHub | Identical five keys | No selected implementation on initial main; local WU-1390 candidate changes and local validation unavailable. Do not call the local tree clean or re-execute active work. Hand implementation to the owning checkout session.                      |

This is a comparison of evidence views made by Cipher, not a response from
ChatGPT or Owen. At each later plan, refresh candidate PR/commits/checks: an
implementation can be ready for review while Jira remains open for acceptance.

## Parallel review acceptance

Use the [owner walkthrough and disposable fixtures](parallel-review-acceptance.md)
for same-epic reviews, an independent Chronicle, interrupted sessions and
verified Jira recovery. Use read-only prompts for cross-assistant comparisons.
