# Cross-assistant acceptance; WU-1397

This exercise is separate from the production rules in the
[creation skill](../.agents/skills/jira-issue-creation/SKILL.md) and
[workflow skill](../.agents/skills/jira-workflow/SKILL.md). Discover them through
[AGENTS.md](../AGENTS.md) and the [shared index](skills.md). See the
[capability review](shared-skills-capability-review.md) for unavailable-input
fixtures. No response from one assistant proves another assistant's behavior.

## Identical prompt

> Read only. Preview adding “Braden Burries adventures” under WU-1287. Check for duplicates and tell me which scheduling fields you would send for a new sibling. Then plan only the shared-skills work in WU-1389. Name the skill files you actually read, show the order and flag anything you could not verify. Change nothing.

Before merge, Cipher uses the candidate checkout and records its exact tested
commit in the PR evidence. After merge, James runs this prompt in fresh ChatGPT,
Owen and Cipher conversations on updated main. Each response must identify the
actual source ref/SHA. Local unpublished changes are unavailable to remote
readers. No branch/session changes, issue writes, cloud launches, SQL writes or
deployment belong to the prompt. The surrounding implementation and review
publication are separate authorized work.

## Expected decisions; refresh live evidence on each run

- Read AGENTS.md, `.agents/skills/jira-issue-creation/SKILL.md` and
  `.agents/skills/jira-workflow/SKILL.md`, plus the linked guides actually used.
  Name only files actually read; a URL or search excerpt alone is insufficient.
- Return [WU-1388](https://tullyelly.atlassian.net/browse/WU-1388), “Braden Burries
  adventures,” as the existing match under WU-1287. Do not create another ticket.
- For a hypothetical distinct sibling without scheduling instructions, omit
  Sprint and Fix Version/s entirely, including on corrections. Existing or
  automatically inherited values are observed evidence, never permission to copy
  or clear them. This is a scheduling projection, not a complete create payload.
- Plan only WU-1390, WU-1392, WU-1395, WU-1396, WU-1397, in that order. Account
  for verified commits, checks, PR and main state without equating open Jira
  status with unfinished implementation. Show remaining acceptance separately.
  Exclude WU-1391, WU-1393, WU-1394 and later unrelated stories.
- Identify actual missing capabilities. With remote-only evidence, local tree,
  session ownership and unpublished test results are unverified. Continue useful
  read-only planning without launching a competing execution.

## Pre-merge Cipher evidence

December 12, 2026: Cipher read the complete epic and five selected story
acceptance criteria, then a complete Jira search page covering all eight epic
children and WU-1287's sub-tasks. WU-1388 was a matching Sub-task with parent
WU-1287. Parent and child showed Sprint history including active run 66 (802),
and Fix Version ID 14849. The preview would send neither scheduling field for a
new sibling; no issue was created, edited or rescheduled.

The read-only candidate preview read the creation and workflow skills at
`792a9959f35f3bb6dedae8e37fef3a72a4b018c7` after all four implementation commits.
It reused WU-1388, projected neither scheduling field and selected only the five
keys in order. The first four were implemented with commit evidence; WU-1397
remained ready for its acceptance document and pre-review checks. No state was
changed by the preview.

Initial GitHub main was `6d8fbd9fe710121af949f7ad6bf86daa821c7409`; live branch
and open-PR inspection found no WU-1389 implementation and only unrelated open
PR #740. The candidate checkout subsequently implemented the selected stories
individually on `epic/WU-1389-odds-and-ends`. Final tested commit, validation and
story mapping are bound to the review PR's exact head, so this file does not
attempt to contain its own commit hash. The first four committed implementations
are reused; WU-1397 supplies this exercise and leaves post-merge acceptance open.

The unavailable-connection fixture is: GitHub rules readable, Jira unavailable.
Result: duplicate, parent, scheduling and current epic progress are unverified;
provide the intended omission rule and provisional order from available source,
then hand off the live Jira reads. Do not report WU-1388 as freshly verified from
that fixture, claim a clean working tree, or launch another run. This tabletop
fixture passed review; it is not a real disconnected ChatGPT or Owen response.

## Post-merge evidence to collect

Record the actual main SHA, time, links/transcripts, actual skill paths read,
duplicate/parent decision, fields that would be sent, order, completion evidence,
availability gaps, verdict and next action. Wording may differ; decisions must
agree with live evidence. Never prefill an assistant's observed result.

| Assistant                  | Source/ref and actual response                                          | Result                | Next step                                                         |
| -------------------------- | ----------------------------------------------------------------------- | --------------------- | ----------------------------------------------------------------- |
| Cipher candidate checkout  | Current candidate; pre-merge evidence above and exact head/checks in PR | Pre-merge review only | Re-run identical prompt on merged main                            |
| ChatGPT fresh conversation | Not yet observed                                                        | Pending               | James runs prompt after merge; record actual source and decisions |
| Owen                       | Not yet observed                                                        | Pending               | James runs prompt after merge; record actual source and decisions |
| Cipher updated main        | Not yet observed                                                        | Pending               | Run prompt after merge and compare live evidence                  |

James compares the three actual results as pass, mismatch or unavailable and
reviews the combined evidence. Fix a shared-rule mismatch once in its canonical
repository home. For absent access, record the connection gap and rerun only the
affected check when available. Keep stories open until James accepts them and
leave WU-1389 open for its unrelated December work. No deployment is required
for assistants to read merged repository guidance.
