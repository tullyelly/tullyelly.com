# Jira creation dry runs; WU-1390

These are tabletop fixtures, reviewed against the
[creation skill](../.agents/skills/jira-issue-creation/SKILL.md). No requests in
this document were sent as Jira writes. Symbolic values below represent resolved
fixture metadata, not real IDs. Repeat with live metadata before a real create.

Before: “Add a story for better gallery labels” could omit components or copy a
parent's schedule. After: the same prompt invokes creation, searches for matching
work, resolves the whole form and verifies the saved result. A preview returns
intended fields and gaps without saving anything.

## Form walkthroughs

Common fixture metadata supports project/type/summary/description, assignee,
reporter, priority, team, components, labels, dates and, on standard types, points.
The fixture resolves James, Medium, wu-tang clan, the relevant area component and
reusable labels. Jira-managed ID/key/created/status are read back, not fabricated.
Each description includes reason, scope and testable completion criteria.

| Input and fixture evidence                                                                               | Intended values beyond common fields                                                                                   | Decision/exclusions                                                                                                              |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Create an epic for gallery accessibility; explicit December window; no duplicate                         | Epic; `[tullyelly] Improve gallery accessibility`; December 12 through 31; relevant accessibility scope and acceptance | No parent; no points where Epic metadata lacks points; omit both scheduling fields                                               |
| Add a small story for clearer gallery labels; no subject epic; open December odds-and-ends epic verified | Story; that epic parent; `[tullyelly] Clarify gallery labels`; 1 point; December 12 through 31                         | Use monthly intake window; relevant components/labels, not missing sibling values; omit both scheduling fields                   |
| Add an export-check sub-task; verified standard parent with valid window and both scheduling fields      | Sub-task; parent; `Check gallery export labels`; parent's valid window; concise expected result                        | Fixture lacks sub-task points; omit both scheduling fields despite parent's values                                               |
| File a gallery label Bug; supplied browser, reproduction, screenshot and affected version                | Bug; observed/expected behavior, supplied environment, real evidence attachment and affectedVersions                   | Affected version is not Fix Version/s. Missing reproduction would require one question before create                             |
| File Wax work with no type-specific details                                                              | No create yet                                                                                                          | Inspect actual Wax metadata and comparables; ask for unresolved applicable evidence/environment. Do not fill with guessed values |

## Scheduling and recovery walkthroughs

| Fixture                                                       | Expected action                                                        | Tabletop result                                   |
| ------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------- |
| Neither field directed, parent has both                       | Payload contains neither Sprint nor fixVersions                        | Pass; parent schedule is evidence only            |
| Sprint directed only; allowed fixture sprint resolved         | Send only Sprint                                                       | Pass; fixVersions absent                          |
| Fix Version/s directed only; allowed fixture version resolved | Send only fixVersions                                                  | Pass; Sprint absent                               |
| Both directed and independently resolved                      | Send each directed value                                               | Pass; no inferred values                          |
| New optional `Review owner` appears on page two of metadata   | Classify it; resolve real owner or ask before create                   | Pass; full metadata review catches the new field  |
| Saved issue is missing intended components                    | Read latest same key; repair components; read back all intended fields | Pass; no duplicate and no scheduling write        |
| Create succeeds but response times out                        | Search parent/recent issues; find matching fixture issue; read it back | Pass; zero second creates                         |
| Jira automatically supplies parent's Sprint                   | Report observed inheritance alongside omitted payload field            | Pass; do not clear Sprint or change parent        |
| Applicable field cannot be written by connector               | Label incomplete field and hand off                                    | Pass; no silent omission or fabricated completion |

## Live read-only duplicate check; December 12, 2026

Cipher read WU-1287 and its children through Jira. The completed search page
included [WU-1388](https://tullyelly.atlassian.net/browse/WU-1388),
“Braden Burries adventures,” with real parent WU-1287. Return that existing match.
Both parent and existing child showed Sprint history including active run 66
(ID 802), and Fix Version ID 14849. These are observed existing values, not fields
sent by this exercise. No issue or schedule was changed.

For a hypothetical new, distinct sibling with no scheduling directions, the
scheduling portion of its intended payload is `{}`. Project WU, Sub-task type,
parent WU-1287 and all other applicable fields still require resolution; `{}` is
not a complete create form. Do not send empty arrays or nulls for either schedule.
The GitHub source reading path is AGENTS.md to the directly linked creation skill;
branch changes are checked at their explicit candidate ref before main rollout.
