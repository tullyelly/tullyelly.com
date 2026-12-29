# Validation timings, 2026-12-28

The WU-1611 baseline covers 14 successful production-bound main application
jobs. Median duration was 295 s, including roughly 95 s for npm ci. The target
is below 210 s. The aggregate slowest time is unknown. There are zero comparable
post-change main jobs at review time. No benchmark dispatch or deployment was made.

## Two baseline jobs inspected in detail

Seconds from hosted timestamps, rounded. Job spans use first to last log line.
Checkout ends at composite setup. The npm interval ends at the package summary.
Lifecycle is included in install and runs from root postinstall through prepare.
Cache saves cover Next and ESLint post steps. Both npm caches hit the
primary key and skipped saving. Other includes runner setup, other restores,
workflow and image checks, profile selection, artifact work, headers and cleanup.

| Stage                   | [Dec 23](https://github.com/tullyelly/tullyelly.com/actions/runs/51246262056/job/158294465330) | [Dec 28](https://github.com/tullyelly/tullyelly.com/actions/runs/52243727223/job/161558885276) |
| ----------------------- | ---------------------------------------------------------------------------------------------: | ---------------------------------------------------------------------------------------------: |
| Checkout                |                                                                                           18.8 |                                                                                           31.3 |
| npm restore             |                                                                                            4.3 |                                                                                            5.3 |
| npm ci                  |                                                                                           98.7 |                                                                                           62.3 |
| Of which root lifecycle |                                                                                            1.2 |                                                                                            1.2 |
| Content preparation     |                                                                                            7.9 |                                                                                            7.7 |
| Lint                    |                                                                                            2.5 |                                                                                            2.6 |
| Types                   |                                                                                           14.5 |                                                                                           15.0 |
| Prisma generation       |                                                                                            1.2 |                                                                                            0.9 |
| Jest                    |                                                                                          113.1 |                                                                                          119.5 |
| Build                   |                                                                                            8.3 |                                                                                           10.2 |
| Cache saves             |                                                                                            4.5 |                                                                                            4.1 |
| Other                   |                                                                                           24.8 |                                                                                           24.6 |
| Total                   |                                                                                          298.6 |                                                                                          283.5 |

For these two warm jobs the median was 291.1 s and slowest 298.6 s. Lockfiles
differed between targets. npm restored 312 and 437 MiB respectively. There is
no cold sample, controlled install comparison or per-dependency attribution.
Most installation time preceded the root lifecycle. Removing postinstall would
risk Prisma availability and cannot recover the gap. Keep the pinned setup,
clean locked optional install, audits, scripts and cache isolation unchanged.
Compare future warm jobs with identical lockfiles separately from misses.

Both selectors reported an unavailable SHA before diff classification.
[Dec 23 preparation](https://github.com/tullyelly/tullyelly.com/actions/runs/51247223137/job/158297653324)
selected supported content.
[Dec 28 preparation](https://github.com/tullyelly/tullyelly.com/actions/runs/52244563587/job/161561533138)
found an application change in the image skill. These release decisions do
not supply CI identity. Locally www returned 200 and the expected 22761bf3
revision, while the apex redirected. Prior logs cannot distinguish network
refusal from a bad payload. Check diagnostics on the next eligible PR,
merged main and authorized release separately. Four of 14 historical releases
qualified for content. Keep those durations outside the full application median.

## Local fixtures

Node 22.18.0, in-band Jest, one invocation per revision of smoke-local.test.ts.
The original took 7.441 s and the revised test 3.656 s (one pass each, no skips).
Smoke CLI launches fell from five to two, retaining actual staged and untracked
failures. Cache warmth may contribute. Direct selection covers other permutations.
Cold E2E preparation and james preparation each fell from two to one. Reused
server preparation stays at one. Application pre-push runs zero related suites
instead of one and retains one thresholded suite. Connected tests were not run.

The latest baseline main job passed 2,409 tests with six skipped. In the local
suite Chronicle readiness and rollback entry still took 6.9 and 6.3 seconds
respectively. Preserve their integration coverage and existing timeout limits.

The completed local verify:agent run at c3e1a656 took 272.2 s with existing
dependencies and a cold content cache. Jest validation took 154.7 s, including
2,415 passing tests and six skips. Global statements, branches, functions and
lines were 90.16%, 82.4%, 88.67% and 91.69%. The build took 31.5 s. The first
local run was interrupted and has no final timing. These local results exclude
npm ci and cannot establish an improvement in the hosted median.
