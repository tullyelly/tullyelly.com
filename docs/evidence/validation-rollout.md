# Historical validation rollout

For current instructions see [validation](../validation.md).

Read-only inspection on October 13, 2026 found active ruleset
[main-fundamentals](https://github.com/tullyelly/tullyelly.com/rules/7502483)
requiring `Lint, test, build` from GitHub Actions (integration 15368), with strict
up-to-date checks. The release validator in scripts/release/manifest.ts expects
that exact name; its contract is unchanged. Classic branch-protection inspection
returned 403, so an owner must verify those settings separately. No GitHub
configuration was modified.

The WU-1117 profile rollout below supersedes the old unconditional coverage-check
recommendation. The required combined profile gate remains; application coverage
still runs exactly once in its CI job. Live enforcement is distinct from workflow
code and must match the reviewed profile contract.

### Story 1.1 timing evidence

Use the existing `<== ... completed in ...` and `All stages completed in ...`
log lines. Do not dispatch workflows for benchmarking. The successful main push
at `adfc1435e251c2edb55383c485d3711fa01230e7` ran both workflows on the same inputs:

| Before evidence                                                                                                       | Recorded duration           |
| --------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| [CI run 38333384135](https://github.com/tullyelly/tullyelly.com/actions/runs/38333384135), complete validation stages | 197.4 s                     |
| CI preparation / lint / Jest / Next build                                                                             | 10.6 / 26.4 / 99.8 / 43.2 s |
| [Coverage run 38333384087](https://github.com/tullyelly/tullyelly.com/actions/runs/38333384087), preparation / Jest   | 7.1 / 32.289 s              |
| Coverage workflow job, including checkout/install/upload/cleanup                                                      | 225 s                       |

Both logs report 211 passing suites, 1,251 passing tests and six opt-in skipped
tests. The separate coverage job's recorded work is eliminated by construction;
this is not a measured reduction in CI critical-path time, since the old jobs ran
concurrently. The CI Jest invocation was in band and coverage used workers, so
their durations are not interchangeable. No after-change GitHub run exists until
these local changes are published through the ordinary review process. Local
validation durations must be labeled as local, with cache state and runner
differences; they do not establish a hosted speedup.

After the change, `CI=true SKIP_DB=true NEXT_BUILD_CACHE=1
NEXT_TELEMETRY_DISABLED=1 npm run verify:agent` passed locally in **143.0 s**:
preparation 5.7 s, lint 29.3 s, TypeScript 4.8 s, Prisma 2.1 s, Jest 52.2 s and
Next build 48.6 s. The existing log is `.cache/story-1-1-verify.log`; no separate
telemetry collector was added. This WSL run used installed Node 22.18.0, existing
dependencies, local environment files, an existing image cache (2,183 reused,
four inspected) and ESLint's first run after changing its cache strategy. It
created `.next/cache/turbopack`; the workflow's exact Node 22.20.0 and hosted cache
restore/save behavior remain untested until ordinary CI runs. It passed 212 suites
and 1,263 tests, including 12 Story 1.1 regression cases; two suites and six opt-in
tests were skipped. Coverage was 88.63% statements, 81.90% branches, 86.79%
functions and 90.06% lines, above the unchanged thresholds. Workflow validation,
docs, explicit changed-file Prettier and diff checks passed. The initial sandboxed
fixture run hit subprocess EPERM; validation passed after local sandbox escalation.
