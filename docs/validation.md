# Validation and CI

## Choose checks

Start with [AGENTS.md](../AGENTS.md) and the [skill index](skills.md).
Remote readers can inspect the diff, [CI](../.github/workflows/ci.yml) and
existing results at the intended SHA. Mark checkout-only checks unverified.
In a checkout use [Node](../.nvmrc) and the locked npm dependencies.
Preview extras first. The [selector](../scripts/chronicle-profile.ts) alone
chooses the final profile against production.

<!-- checks:start -->

| Change                   | Role      | Run                                                            | What to review                                                                                                                  |
| ------------------------ | --------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Any edit                 | Preview   | `npm run checks:extra`                                         | Reasons, prerequisites and gaps from the [mapping](../scripts/extra-checks.mjs)                                                 |
| Eligible Chronicle       | Automatic | `node --import tsx scripts/chronicle-profile.ts select`        | After commit, hooks and CI validate the [focused profile](#chronicle-content-profile-wu-1117)                                   |
| Engineering or uncertain | Baseline  | `npm run verify:agent`                                         | [Stages](#required-baseline) include lint with docs:check and [selected Jest coverage](#interpreting-selected-coverage-wu-1622) |
| Tooling or docs          | Extra     | `npm run format:check`                                         | Check changed files and applicable Node fixtures                                                                                |
| Menu or search           | Extra     | `npm run test:components`                                      | Vitest plus selected browser fixtures                                                                                           |
| Image tooling            | Offline   | `node --import tsx --test tests/optimus-verification.test.mjs` | Mocked storage, no upload                                                                                                       |
| Bricks or CardAttack     | Extra     | `npm run test:bricks` and `npm run test:cardattack`            | Node mocks only                                                                                                                 |
| Reading return           | Extra     | `npm run test:reading`                                         | Focused Chromium fixture, installed browser required                                                                            |
| Optimus                  | Offline   | `npm run test:navigation -- --project optimus`                 | Routed fixture                                                                                                                  |
| Shared browser changes   | Offline   | `npm run test:offline`                                         | All navigation projects and motion after [preparation](#offline-playwright)                                                     |
| Connected application    | Owner     | `npm run test:e2e`                                             | James only, [database prerequisites](#browser-prerequisites)                                                                    |

<!-- checks:end -->

Run [selected safe extras](#running-extra-checks-wu-1621) once in a reviewed
checkout. For a routine Chronicle check the article and changed media. For
menu/search review keyboard and narrow layouts. For tooling inspect failures
and diagnostics. For database changes use mocks and the [manual handoff](manual-migrations.md).
Keep [live read-only navigation](#return-navigation) separate from fixtures
and physical gestures. [WU-1587](https://tullyelly.atlassian.net/browse/WU-1587)
tracks the [cross-site journeys](#cross-site-journeys).

See [the December validation measurements](evidence/wu-1618-validation.md) for
application timings, local fixture comparisons and pending hosted observations.

## Analytics validation ownership

Under the current WU-1205 policy, database access by Cipher and delegated agents
is read-only on existing development and production through every route. James
runs reviewed SQL and write-producing development checks in his existing
connections/app; agents read the results. No new Neon branch, connection,
database URL or environment file is part of this workflow. Preserve the
`dev/analytics` disposable-suite guard and leave that database-writing suite
unrun; do not spoof metadata or redirect it at existing development. Use genuinely
read-only preflight/postflight instead of migration runner status/verify, which
can initialize the ledger. Do not run seeds, rollback fixtures, cleanup,
collection/import or authentication/session writes against connected databases.

Safe mocked/unit checks run with database access disabled and live-write opt-ins
unset. Report mocked passes, human-run development checks, read-only observations,
skipped/unrun database integration and recovery limitations separately. Previous
suite counts or a guarded skip never establish live SQL validation. No mandatory
new recovery environment or isolated restore test is introduced. See the
[manual handoff](analytics-migration-handoff.md) and
[operating boundary](analytics-neon-setup.md#analytics-database-operating-boundary-wu-1205-amendment).

## Required baseline

`npm run verify:agent` is the canonical pre-review/pre-commit baseline.
`npm run verify` is an alias for the same complete baseline.
[scripts/verify-agent.mjs](../scripts/verify-agent.mjs) runs sequentially:

1. workflows:check: actionlint validates GitHub Actions workflows and expression contexts.
2. `npm run images:verify-affected` checks the entire offline Optimus inventory and verifies affected public objects, with a full audit on uncertain scope.
3. prepare:content: build info, incremental image manifest, Contentlayer build.
4. lint: ESLint followed by docs:check.
5. typecheck:prepared: TypeScript without regenerating content.
6. gen:prisma: Prisma client generation.
7. test:ci:prepared: full Jest coverage in band, once.
8. build:next: Next production build, with SKIP_DB=true scoped to that child.

Jest thresholds are 85% lines/statements/functions and 80% branches, defined in
[jest.config.cjs](../jest.config.cjs). A successful baseline covers lint,
typecheck, Jest, coverage, and build; do not rerun them individually afterward.
`npm test` runs Jest, not Vitest or Playwright, and already passes the Jest config.
For focused diagnosis use `npm test -- --runInBand <test-path>`.

`npm run verify:source` reuses stages 1 through 7 for application-wide source
validation without building Next. `npm run build:validated` runs stage 8 with the
existing stage timer; it requires successful source validation in the same
checkout and environment. It does not regenerate content or Prisma. The complete
local command remains `npm run verify:agent` (or `npm run verify`). All three
entry points share [validation stages](../scripts/validation-stages.mjs) and
[run-stages](../scripts/run-stages.mjs); no second timing system is introduced.
The related smoke suite remains available through `npm run test:smoke`. Local runs select committed branch changes plus staged, unstaged
and new non-ignored JavaScript/TypeScript sources and tests. Each existing path
is checked once by [the smoke selector](../scripts/smoke-files.cjs).
The temporary Git fixture exercises selection directly and launches real Jest
for staged source and untracked test failures. CI and explicit committed-only runs exclude local edits. Running it immediately before the full suite adds no test coverage,
so it is no longer part of the complete baseline. Only the automatic Chronicle profile can select focused validation.

`npm run james` runs lint, then typecheck (including content preparation),
then test:prepared. A failure stops subsequent commands. Standalone npm test
still prepares its own inputs.

The shared runner reuses the launching npm CLI through Node without shell parsing,
including npm.cmd invocations on Windows. Stage environment overrides apply only
to that child; they do not mutate the parent or subsequent stages. Source validation
preserves inherited database guards. Every validated build forces SKIP_DB=true even
when the caller omitted it. Exit failures and signals stop subsequent stages, and
spawn failures report only a fixed diagnostic code. Existing console timings and
optional RELEASE_REPORT_PATH stage records cover all three entry points. The
existing Jest suite exercises these contracts; no duplicate tooling suite is added.

### Git-backed fixtures under hooks

Jest removes repository-local Git variables inherited from a Git hook before
loading tests, including the publishing repository/index/object paths and inline
Git configuration/auth headers. Temporary Git fixtures therefore operate on their
own repositories. The cleanup occurs only in the Jest child process; it does not
remove the parent push's scoped authentication or skip coverage hooks.
A real temporary-repository regression checks that a hook-shaped environment
cannot change the publishing repository's HEAD, index or bare setting.

## GitHub Actions workflow validation

`npm run workflows:check` runs pinned **actionlint 1.7.12** against every YAML file
in `.github/workflows`; pass file paths after `--` to check selected workflows.
It validates GitHub Actions expression context availability, types and action
contracts, rather than merely parsing YAML. Unsupported contexts fail the command
and the canonical baseline before any application build. CI invokes
`verify:source`, which includes this check; no additional permissions are needed.

The script obtains the official release archive on first use, verifies a committed
SHA-256 digest, and caches it and the matching executable under ignored
`.cache/actionlint`. Cached archive and executable integrity are checked on each
invocation. Nothing is installed globally; npm, WSL, SSH and credential settings
are preserved. Linux/WSL and macOS x64/arm64 are supported; native Windows users
use WSL. First use needs public GitHub release access and `tar`, with no login or
production credential. Download/integrity/tool failures stop validation; they do
not silently skip it. Delete only this tool's cache to recover from corruption.

GitHub-aware checks are always enabled. Optional host-installed ShellCheck and
Pyflakes are excluded from this command to keep results consistent across WSL
and CI; existing ESLint, TypeScript and application tests remain mandatory.
[actionlint documentation](https://github.com/rhysd/actionlint/blob/v1.7.12/docs/checks.md)
and [GitHub context availability](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#context-availability)
describe the validator and supported locations. Regression fixtures invoke the
real pinned validator and recreate the maintenance job-level `runner.temp` failure.
The validator does not execute a workflow or prove live provider configuration.

## Separate checks

| Change                         | Additional verification                                                       |
| ------------------------------ | ----------------------------------------------------------------------------- |
| Supported formatted files      | `npm run format:check`; see file selection below                              |
| Route metadata                 | `npm run lint:metadata`                                                       |
| Static MDX                     | `npm run validate-frontmatter` and `npm run validate-seo`                     |
| Chronicles/inference           | prepare:content in baseline; focused inference/renderer tests                 |
| New image assets               | optimizer from [images](images.md), then `npm run images:check` before commit |
| Vitest-covered client behavior | `npm run test:components`                                                     |
| Browser behavior/hydration     | relevant `npm run test:e2e` specs with prerequisites below                    |
| Rendered SEO                   | relevant `npm run test:seo` or `npm run test:seo:scrolls`                     |
| Database                       | migration/static tests plus [non-production verification](migrations.md)      |
| Copy                           | `npm run check:emdash`                                                        |
| Server data fetching           | `npm run guard:self-fetch`                                                    |

The [tracked image guard](images.md#tracked-image-guard) runs in pre-commit
and CI before profile selection. Run `npm run assets:check -- --staged` to
inspect the index independently of the optional size budgets.

For isolated documentation diagnosis use `npm run docs:check`. Lint already runs it. `assets:report` is read-only;
`assets:check` applies optional size budgets. `coverage:check` reports existing
coverage output; it does not generate coverage. There is no changed-only coverage
script; use test:smoke for quick feedback, then full coverage for the gate.

[check-formatting.mjs](../scripts/check-formatting.mjs) checks the union of supported
files committed since the comparison base, staged and unstaged tracked changes,
and new non-ignored files in local runs. Existing paths are checked once using
current working-tree contents; deletions are omitted. CI retains its commit
comparison. FORMAT_CHECK_BASE overrides the comparison base. Prettier ignores
still apply and the command never rewrites files.

### Native analytics release checks

The WU-1210 runtime/readiness and release suites use mocked database/provider
responses. Run the existing pinned CLI contract using Node from `.nvmrc` and
the [pinned Vercel CLI](../scripts/release/check-cli.mjs): `node scripts/release/check-cli.mjs`. Its API server and
credentials are synthetic and loopback-only; it checks the non-secret runtime
collection override, source upload, polling, provenance and exact-ID promotion
without a real deployment. A different local Node version must not bypass its
pin. Mocked success is not live Vercel, scheduler, API-token or manual SQL proof.
The full repository baseline does not enable the disposable database-writing
integration suites; their guards remain intact.

## Browser prerequisites

Connected Playwright is owner-only. The default is refusal. James must verify
that port 5432 on 127.0.0.1 is a disposable local PostgreSQL instance, never a
tunnel, with a restricted tullyelly_ci login and tullyelly_test database.
TEST_DATABASE_URL must explicitly name that exact endpoint, role, port and
database with a nonempty URL-unreserved password and no options. Shell and
.env.test database values must agree, including DATABASE_URL if set. CI has
no exception. SKIP_DB=true skips seeding only. Never reuse a server unless the
owner verified the same fixture and inputs. No connected run without this setup.

`npm run test:e2e` prepares once before seeding. [Playwright](../playwright.config.ts)
reuses that preparation for a cold build or reuses the verified server at
127.0.0.1:4321. Standalone build:e2e and start:e2e prepare independently.
Install browsers with `npm run test:e2e:install`.
Agents must not start the dev server; coordinate any needed local browser harness
with the user. Report browser tests as unavailable when prerequisites are absent.

### Offline Playwright

Use `npm run test:offline` for the six navigation projects (Lost, facelift,
chart-sizing, reading-return, Optimus and stones) followed by Chromium motion. These
routed fixtures block external network access and service workers. They do
not use the connected configuration, seed, env files or a running server.
The connected suite retains e2e and tests specs outside tests/browser.
Use `npm run test:navigation -- --project optimus` or `npm run test:motion`
for one fixture. Standalone Lost, facelift and chart configs retain their
Desktop Chrome device settings and the chart viewport. Keep test:charts
for its repository-local browser path.

Prepare content once before Lost or facelift (including broad discovery).
Use `npm run prepare:content` if the current baseline has not done so.
Missing generated inputs or browser binaries must fail the selected check.
Use installed Playwright browsers, or set PLAYWRIGHT_BROWSERS_PATH to the
existing installation. BROWSER_PATH must match the selected navigation engine.
Run `npm run test:navigation -- --list` and `npm run test:motion -- --list`
to inspect offline discovery without starting an app.

### Animation motion preference

`PLAYWRIGHT_BROWSERS_PATH=.pw-browsers npx playwright test --config
playwright.motion.config.ts` bundles the actual FruityLoopPlayer into an isolated
Chromium fixture. It verifies that reduced-motion readers request each animation
only after keyboard or pointer activation, and no-preference readers retain lazy
images. It starts no app/dev server and accesses no database or environment files.

### Chart component layout

`npm run test:charts` uses [playwright.charts.config.ts](../playwright.charts.config.ts)
for database-free Chromium checks of all nine Recharts charts. It bundles the real
client components and site CSS into an isolated page; it does not start an app or
dev server, load environment files, or seed data. Install the Playwright browser
using the existing install command above. PLAYWRIGHT_CHROME_PATH can select an
existing Chromium executable.

The same database-free fixture also mounts the real category overview and snapshot
form with a fixture router and intercepted API responses. It checks mobile bounds,
search/empty results, preserved conflict input, count/ranking/difference correction, Escape and
focus return. This does not verify connected database writes or Next routing.

These checks reproduce the original percentage-container warning and assert
positive SVG dimensions, resizing, phone layouts without chart scrolling,
relative sparkline heights, hidden-to-visible recovery, labels, accessible
selection, expansion, downloads and remounts. Add a deterministic example to
the [gallery](chart-gallery.md), a case in the sizing harness and adapter tests
for each new metric. Check the narrowest supported width, enlarged text,
reduced motion, keyboard, touch, zero and missing values. The full chart
suite writes the standalone HTML and 375px and 1440px captures under
`.cache/charts/`. They do not establish live
Next.js route or database integration; use the app E2E prerequisites above for
those checks.

## Hooks and remote CI

[pre-commit](../.husky/pre-commit) runs lint-staged (secretlint, formatting,
ESLint, MD punctuation fixing). [pre-push](../.husky/pre-push) first selects the
profile below. Its application path runs lint,
typecheck and one full thresholded coverage pass. It skips when CI=true;
SKIP_COVERAGE_GUARD=1 bypasses the whole hook, only when needed, and does not
waive required validation. [Coverage guard](coverage-guard.md) tracks gate policy.

[ci.yml](../.github/workflows/ci.yml) runs on pushes to main and PRs targeting
main, using [Node from .nvmrc](../.nvmrc), matching all release workflows. Its
`guardrails` job retains the exact `Lint, test, build` profile-gate name. For
application scope it runs
verify:source with SKIP_DB=true, uploads `coverage-lcov` (missing lcov fails the
job), runs build:validated in the same checkout, then checks security headers on
the production server. There is no CI_ENABLED gate. The reviewed Chronicle profile below selects focused checks. Vitest,
formatting, metadata, Playwright, images, and SEO are not CI baseline steps.

All workflows use ubuntu-24.04 and select the application Node version through
node-version-file: .nvmrc. External Actions use full commit SHA pins with release
version comments, including the shared setup action. Their Node 24 action runtime
is independent of the application's Node 22 runtime. Find current pins in [CI](../.github/workflows/ci.yml),
[setup](../.github/actions/setup/action.yml) and the [workflows](../.github/workflows).
Artifact names, ZIP layout, extraction paths, checksums, hidden-file settings and
retention policies remain part of the existing protected release contracts.

[Dependabot](../.github/dependabot.yml) proposes grouped Actions updates weekly
and npm updates monthly, with at most three and five open version-update PRs
respectively. For major, minor and patch version updates, Dependabot groups
Next.js with MDX and the bundle analyzer, React with React DOM and their types,
and the Prisma CLI with its client and PostgreSQL adapter. `eslint-config-next`,
`eslint-plugin-react-hooks`, `pg`, `@types/pg` and `@next-auth/prisma-adapter`
remain independent. Dependabot ignores `eslint` 10.x because
`eslint-plugin-react` 7.37.5 rejects it. ESLint 9 updates remain eligible.
Remove the rule when the React plugin and Next.js config support ESLint 10
([WU-1521](https://tullyelly.atlassian.net/browse/WU-1521)).

Dependabot also ignores the `prisma` CLI's 8.x releases
because they removed `prisma generate`. Keep the CLI, client and adapter on
matching 7.x versions until the authentication client migration is reviewed.
Revisit the ignore rule during that migration and review any security fixes
that require CLI 8 separately.

Each group is a review unit. Check compatibility before accepting a major upgrade.
Normal CI and human approval still apply. Nothing merges or releases automatically.
Review Action release notes, resolved commit SHAs and artifact compatibility
before updating pins. See [Dependabot group options](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference#groups).

Change the exact Node 22 patch in [.nvmrc](../.nvmrc) and check provider compatibility.
The shared [release and rollback preflight](../scripts/release/check-cli.mjs)
requires the running version to match that file. Use Git 2.32.0 or newer for
lint-staged. Reproduce the CI install with `npm ci --include=optional --engine-strict`.
This rejects incompatible required packages, including development dependencies,
without changing local or production npm defaults. Keep mocked database
fixture isolation explicit as described below; never globally reset Jest's database
safety flag to accommodate a runtime or workflow update.

The companion job is named `coverage` for application scope and `Chronicle
content checks` for content scope. It requires successful guardrails. It uses `always()` and explicitly fails on failure,
cancellation or skipping of the prerequisite; it cannot pass through a skipped
test suite. It mirrors the full guardrail result, so a build/header failure also
fails the companion check. Content uses no coverage artifact. The former
standalone coverage workflow is removed: it executed
the same full Jest suite a second time, installed dependencies and regenerated
content. Reports now belong to the CI run; artifact consumers must select CI
rather than the old coverage workflow. The artifact name and lcov path are stable.

### Caches and remaining repeated work

[Shared setup](../.github/actions/setup/action.yml) installs the pinned Node and
locked dependencies, restores npm's download cache and caches `.cache/eslint`.
ESLint uses the content strategy so fresh-checkout mtimes do not invalidate all
entries. Its immutable cache key includes OS, architecture, Node, lockfile,
package/configuration, local ESLint rules, TypeScript configuration and commit.
The Node identity comes from setup-node's resolved output; .nvmrc is also hashed.
Restore prefixes retain all compatibility inputs and omit only the commit; each
new commit can save updated results. Application lint/documentation checks always
run for the application profile.

CI caches only `.next/cache`, with OS, architecture, Node, lockfile, package,
Next/TypeScript/Contentlayer/CSS configuration, CI setup/environment definition
and commit in the key. It uses the shared setup's resolved Node output and hashes
.nvmrc, avoiding a second handwritten version pin. Restore prefixes omit only the
commit. Application-profile Next validation still builds every time and owns source
dependency invalidation, following its
[CI cache guidance](https://nextjs.org/docs/app/guides/ci-build-caching).
CI sets
NEXT_BUILD_CACHE=1 to enable experimental.turbopackFileSystemCacheForBuild in
next.config.mjs. Other builds retain the default unless they opt in. This is an
[experimental build cache](https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopackFileSystemCache)
in the installed version; changing/removing that flag invalidates the CI cache
configuration key. A cache hit never substitutes for a build or validation result.
Generated Contentlayer documents, build info, completed builds, coverage results,
node_modules and credentials are not cached. Preparation still runs once per
source-validation invocation and reuses the existing image-dimensions cache.

Separate events and SHAs still require their own exact trusted CI evidence.
Ordinary code-only releases reuse successful required checks from the trusted CI
workflow for the exact reviewed main SHA. They do not repeat equivalent full
validation or transfer the CI build. Vercel builds one clean source revision
remotely after the protected human gate; see
[production releases](production-releases.md#native-source-production-path).
Analytics and credential-maintenance workflows retain separate full validation
and Vercel builds. npm ci's postinstall and validation both generate Prisma. For application scope the pre-push
hook runs the canonical in-band coverage command and
reuses the preparation already completed by typecheck;
publication reports lint, typecheck, coverage and completion markers. Next's Contentlayer plugin
may also perform its own generation during production builds. These remaining
costs are not silently bypassed by this change.

### Required checks and safe rollout

Keep the required profile gate and application coverage checks intact.
See the [historical rollout](evidence/validation-rollout.md).

### Story 1.1 timing evidence

See [archived timings](evidence/validation-rollout.md#story-11-timing-evidence).

For CI failures inspect complete logs and the failing SHA, compare current
history, and reproduce before changing code. A local pass does not clear a remote
failure until the pushed SHA has passed. A stopped/stalled build is incomplete,
not a successful build. Record failures without weakening checks to obtain green.

## Fixture environment isolation

CI and release validation retain `SKIP_DB=true`. Unit suites that exercise
mocked pool, policy or listener behavior must explicitly isolate that fixture
environment and restore inherited values after each test. Keep dedicated
regressions proving `SKIP_DB` blocks real construction/query/listener paths.
Do not disable the global safety flag or runtime guards to make fixtures pass.

## Sensitive-operation manifest secret scanning

Ordinary source releases generate non-secret evidence automatically and do not
require a deploy-manifest PR. Separate sensitive-operation manifests retain their
existing validation and scanning. The `custom-pg-url` pre-commit scanner permits
only the canonical standalone
`schemaCompatibility.databaseHost` occurrence in a version-2 code-only manifest
that passes the actual release validator, including evidence freshness and target
binding. Other Neon hostname occurrences remain flagged. The exception does not
skip the rest of the file or the recommended secret rules. Decoded JSON strings
are checked for database URLs, URL credentials and secret query parameters;
validation subprocess failures deny the hostname exception without logging input.

## Chronicle content profile; WU-1117

`node --import tsx scripts/chronicle-profile.ts select` reads the public production
revision and classifies its complete diff to HEAD. Unavailable identity, missing
ancestry, dirty tracked files or unsupported changes select full application
validation. No force-fast switch exists. CI uses a full-history checkout and
reruns selection on each exact PR/merged target.

The anonymous www version request explicitly asks for JSON and identifies the
validator. Redirects are refused. Stderr separates redirect, HTTP status,
timeout, transport, invalid response or SHA, unavailable history and failed
ancestry. The profile JSON stays unchanged.

### Production baseline when hosted CI receives HTTP 403

Cloudflare Bot Fight Mode challenged the anonymous request in
[PR 797](https://github.com/tullyelly/tullyelly.com/actions/runs/52434188159/job/162200987924).
Only a 403 in hosted CI can use the separate
[production identity workflow](../.github/workflows/ci-production-identity.yml).
GitHub starts this workflow on the default branch when CI is requested. It runs
in parallel with checkout and install. The first job uses only the pinned main
checkout and the existing read credential. It checks the configured team,
project, READY production deployment, revision and both aliases, then reads
the production target again. A second job publishes just the SHA in its name.

The selector anonymously reads public GitHub Actions metadata. It requires one
successful first attempt of the expected main workflow matching the CI run ID
and triggering head (second parent of the checked-out PR merge or the pushed
main SHA). Both jobs must belong to that observer run and revision. The 180 s
limit starts at workflow creation, including queue time. This bounds the age
of the observation, but production can move afterwards. Reruns, missing or late
results, API limits, ambiguous identity and drift leave the full gate in place.
No polling, prior receipt, artifact download or caller-supplied baseline is used.
The classifier still compares production to the entire checked-out target.

GitHub requires the observer on main before it can run. On the next ordinary
eligible change check for `CI production identity: verified` after a 403,
compare the selected SHA and exact diff on PR and main, and compare the
independent provider lookup during the next authorized release. Investigate
any divergence against the timing of promotions or rollbacks.

`node --import tsx scripts/chronicle-profile.ts validate` rechecks the saved
selection, prepares content once, requires manifest regeneration to match Git,
compiles affected MDX, checks inference/assets and runs focused inference,
renderer, path and feed regressions. It does not run application-wide lint,
typechecking, coverage or a validation Next build. The native production build
and staged/public acceptance still run. Editorial/presentation regressions can
escape this deliberately narrower profile; use a reviewed forward correction.

A remote catalog change always selects application review. Before regeneration
the application baseline reconciles the complete manifest, local metadata,
catalog and mirror bytes. The focused content profile performs the same offline
checks after exact manifest regeneration. Both verify selected public objects
directly, including mirrors. Public GETs require WebP type, digest, length,
successful decoding and intrinsic dimensions. See [verification and recovery](images.md#verification-and-recovery)
for scope selection, release preflight and the independent full public audit.
Publication probes use logical site paths and expected SHA-256, including
unchanged consumers affected by a shared mapping change. Keep staged and public
checks in place. For offline regression tests run
`node --import tsx --test tests/optimus-verification.test.mjs tests/optimus-migrate.test.mjs tests/optimus-upload.test.mjs tests/optimus-remote.test.mjs tests/chronicle-advisory.test.mjs`
and `PLAYWRIGHT_BROWSERS_PATH=.pw-browsers npx playwright test --config playwright.navigation.config.ts --project optimus`.

The historical `Lint, test, build` context remains the required profile gate. Its
job output and logs state the actual profile. The second check is `coverage` for
application validation and `Chronicle content checks` for content validation;
content never publishes an lcov artifact or claims full coverage. Release
preparation independently reclassifies the authoritative production-to-target
diff and accepts content evidence only for content-eligible scope. A full
application pass remains stronger acceptable evidence. Checks must come from the
trusted push-main workflow on the exact selected revision.

Before activating this policy, inspect effective branch rules. Require the
existing `Lint, test, build` profile gate; if an additional unconditional
`coverage` requirement exists, replace that extra requirement with the profile
gate through owner review. Do not remove PR reviews, strict/up-to-date checks or
workflow ownership requirements. The implementation PR itself uses full
verify:agent and full application CI. No repository setting is changed by code.

Pre-push uses the same selection and focused validation. Application scope falls
back to the existing hook. A focused validation failure blocks push.

## Cross-site journeys

Run `npm run test:navigation -- --project facelift` for the
[offline directory journeys](../tests/browser/facelift.spec.ts).
Use `npm run test:components` for [viewer parity](../vitest/menu.discovery.test.tsx).
Keep connected checks separate.

| Entry                                | Check                                                                                                                 | Owner or pending extension                                                              |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Home, Explore, Trading cards, Homies | Open Giannis, switch to teams, return to the filtered directory                                                       | WU-1587, welcome cards pending WU-1601                                                  |
| Search for Giannis                   | [Identity search](../__tests__/site-search.test.ts) with `npm test -- --runInBand site-search`, then profile and tags | Browser integration pending WU-1567 and WU-1579                                         |
| Set Collector                        | Check set detail and trading fixtures                                                                                 | Set to trade gallery pending WU-1545                                                    |
| Shared directory URL                 | Reload a filtered directory and inspect the query                                                                     | Shared views pending WU-1557                                                            |
| Open Explore, resize across lg       | Dismiss the old overlay, verify Chronicles                                                                            | Physical device check remains owner-operated                                            |
| Explore on a shared device           | Pin Set Collector and music artists, refresh, change viewer, check Search, clear history and unpin                    | WU-1590 [phone](evidence/wu-1581/phone.png) and [desktop](evidence/wu-1581/desktop.png) |
| Water, nikkigirl above the video     | Back to the same paragraph, Tab to the video, Forward to Fam                                                          | [Return probes](#return-navigation), record drift and physical gestures separately      |

## Return navigation

With generated content present, run the offline browser suites below. The
configuration isolates the Vite bundles and starts no web server. Use
installed Playwright browsers. Set BROWSER_PATH only for an explicit engine
binary. The reduced-motion fixture repeats URLs and link occurrences, checks
ten Back and ten Forward steps at two widths, disables session storage at 390,
and checks focus, next Tab, selection and a fresh tab.

```sh
npm run test:reading
npm run test:reading:firefox
npm run test:reading:webkit
```

For a running authorized application set ORIGIN to its public origin and use
fresh signed-out contexts. These scripts allow same-origin GET requests only
and never seed. They exclude third-party embeds. Run separately from offline
fixtures and repeat for each engine. Set SHOTS to an existing directory for
return screenshots. Verify physical devices and cache restores separately.

```sh
node scripts/navigation-return.mjs "$ORIGIN"
DELAY_MEDIA=1 node scripts/navigation-return.mjs "$ORIGIN"
node scripts/navigation-journey.mjs "$ORIGIN"
```

The first probe compares the inline tag and the lost. heading on direct,
thread and fragment visits. The longer probe mixes address-bar visits,
keyboard links, a Homies sort, a detail, two dates on the same Chronicle
and ten traversals each way. A missing selection or missing route fails
the check. These scripts never center a target during return assertions.
See [measurements and limits](navigation-evidence.md).

### Choosing extra checks (WU-1620)

Run `npm run checks:extra` for a read-only preview or
`npm run --silent checks:extra -- --json` for automation. Set
`PLAYWRIGHT_BROWSERS_PATH=.pw-browsers` for repository-local engines.
The preview compares the local origin/main merge base (or FORMAT_CHECK_BASE),
HEAD, index, working tree and unignored new files. Actions uses the PR base
or push before SHA. Missing history and unfamiliar paths broaden selection.
An empty diff selects no extras. Preview never fetches or determines release
eligibility. The production profile selector, hooks and CI remain authoritative.

Menu/search selects Vitest and facelift, collections add chart sizing,
Chronicle imagery includes Lost, Optimus and reading journeys, and tooling
selects Node fixtures. Shared dependencies combine projects. Application lint
includes docs:check. WU-1531 images:verify-affected retains remote selection.
Connected SEO, seeded E2E and database integration remain owner-operated.

### Running extra checks (WU-1621)

Use `npm run checks:extra -- --run` or add `--json` with npm's
`--silent` option. Run from a reviewed checkout. The runner rebuilds the
plan, runs each selected offline command once with SKIP_DB and an environment
allowlist, and discards subprocess output. Rerun a failed offline command
from the preview for diagnostics. Content preparation writes generated files.
Changed inputs invalidate passes. Missing tools, cancellation, failures and
owner gaps produce nonzero results. Never reuse a receipt to skip the
required baseline, CI or hooks.

### Interpreting selected coverage (WU-1622)

The Jest results processor checks the current run's JSON summary and lcov
against its start time and coverage map. Look for `Jest selected coverage`
in application CI. For example, a run might show `"files":19`,
`"metrics":{"lines":91.69}` and `"skipped":6`. These are selected files.
Areas group by directory. Uncovered lists sampled zero-hit lines. Outside
includes excluded TypeScript and other changed paths beyond instrumentation.
Missing means selected but lacking a result. Deletes include rename sources.
Unknown comparisons, stale artifacts and zero denominators cannot establish
coverage. Absent instrumentation says nothing about behavioral testing.

Extend collectCoverageFrom deliberately in jest.config.cjs, review ignores,
add relevant tests and compare the next full run. The breakdown is advisory.
Preserve thresholds and the lcov artifact. Report Vitest, Node and Playwright
separately. Focused Chronicle checks make no coverage claim.

### Browser return evidence (WU-1623)

Reading fixtures attach expected and actual focus and position for each
Back/Forward step with engine, viewport, checkout revision and source.
Firefox and WebKit reject intercepted navigations in offline mode, so the
fixture fulfills every request in memory and blocks sockets before enabling
navigation there. The live read-only scripts emit the same evidence when
separately authorized. Physical gestures remain unverified.

The multi-step journey now shares the return probe's six stable intervals
(100 ms each, 40 samples maximum). A steady target takes 700 ms of polling
versus a fixed 950 ms wait. Simulated drift at 600 ms settled at 1200 ms
and correctly failed at 9 px. Preserve the separate 900 ms dwell, media delay,
2/8 px tolerances, next Tab, history, chart and sort assertions.

Single local runs of both reading widths before and after evidence collection
took 6.27 to 6.58 seconds in Chromium, 7.22 to 8.13 in Firefox and 7.36 to
7.32 in WebKit (npm wall time, routed fixtures only). No live speedup inferred.
WU-1587 owns the index. Keep story/passage (WU-1545/1609), filtered lists
(WU-1557), identity search (WU-1567/1579), home/menu (WU-1587/1601) and
physical devices (WU-1590) with their feature owners.

### Maintaining the checks table

Keep the marked table above in four columns with literal commands in code
spans. Register scripts in [package.json](../package.json) and update the
[stages](../scripts/validation-stages.mjs) or extra mapping first. Register
navigation projects in [browser projects](../scripts/browser-projects.ts).
Use a heading fragment or explicit HTML id for durable links. Preserve the old
target when moving evidence. Run `npm run docs:check` for diagnostics and
`node --import tsx --test tests/extra-checks.test.mjs` for broken-link,
classification and selector fixtures. Application lint already runs the checker.

## Review evidence

Open the validation summary in the exact [CI run](../.github/workflows/ci.yml)
and check the SHA, profile, reason and gaps before reviewing the diff. A PR
merge ref may differ from the branch head. Remote reviewers should link the
observed run and label unpublished work unknown. The summary records evidence
only. It cannot publish, approve, substitute for a check or authorize a release.

For checkout evidence, set a fresh run ID in the same shell before the usual
selection and checks on a clean commit. For example, in Bash use
`export REVIEW_RUN=$(node -p 'crypto.randomUUID()')`. Keep that ID for one
validation attempt only. Include any selected extra run in the same shell.
Use `npm run --silent review:summary` to render the existing results for
the PR, then `unset REVIEW_RUN`. No checks run during rendering. The optional
local journal is `.cache/review.jsonl`. Keep raw files private. The renderer
uses known labels and numeric measurements. It treats missing selection as
provisional and ignores mismatched attempts, revisions and dirty inputs.
After the build, generated next-env.d.ts changes are expected.

Illustrative handoffs, using the SHA and timings from the actual summary:

- **Chronicle** · supported-chronicle-content, focused checks passed. James
  reviews the changed story, images and links. No application coverage claim.
- **Application** · application-change, source and build passed. Read Jest
  scope separately from the offline fixture results. Review the affected
  interaction and identify any unrun device or connected checks.

Use the [delivery skill](../.agents/skills/delivery-requests/SKILL.md) for
review publication. Report interruptions and unavailable evidence explicitly.
