# lost. for nikkigirl

WU-1427 owns the continuous reading experience at `/unclejimmy/lost`.
WU-1428 establishes the first review passage: Act IV, the later Milwaukee and
birthday memories, and the opening of Act V. Later acts and profile integration
remain separate work. No source links or editorial instructions appear in the
passage.

`app/unclejimmy/lost/acts.ts` reserves stable IDs for the original seven acts.
Only authored acts render. Colors come from `buildRainbowColourList(7)` by
original ordinal; memories never consume a color. Keep these IDs for future Fam
links. Text and photographs stay in document order with ordinary vertical scroll.
The route skips the shared first-load scroll guard to preserve native scrolling.

The reading uses existing Inter and JetBrains Mono fonts, site surface/text
tokens, a narrower text measure and wider uncropped figures. Dimensions reserve
image space. Directions remain italic script text, never visitor controls.

The original scripts and running order are editorial references in Jira.
New first-person memory adaptations must stay distinguishable from Christmas
2024 dialogue. Do not invent performance photographs, missing dialogue or handoff
dates. James reviews public names, sensitive passages and wording before release.

The first review does not authorize the other acts, printed QR changes, profile
changes, database writes, publication or issue transitions.

## Local checks

`SKIP_DB=true npm run test:prepared -- --runInBand __tests__/lost-reading.test.tsx`
checks the running order, original act colors, metadata and surviving cue order.

`PLAYWRIGHT_BROWSERS_PATH=.pw-browsers npx playwright test --config
playwright.lost.config.ts` mounts the real reading with site CSS, fonts and local
photographs in an isolated Chromium document. It starts no server, opens no
database or environment files, and blocks external hosts. Screenshots are saved
under `test-results/`. It checks narrow/desktop layout, reverse scrolling,
fragment history, reduced motion, enlarged type and delayed image loads.
The fixture supplies reading-pane padding; it does not verify the live Next
layout, signed-out middleware, route hydration, rendered metadata or initial
server HTML fragment resolution. The ordinary app E2E seed is not authorized.

## First-passage source record

The complete WU-1427 hierarchy and dependency links were inspected live on
December 23, 2026. WU-1428 is first; it blocks WU-1432 and WU-1435. All later
stories remain outside this implementation.

| Passage               | Source and treatment                                                                                                                                  |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Emma’s Noahkopia      | Original Act IV script, read through connected Drive; dialogue and directions retained in order                                                       |
| Christmas Eve promise | Exact Reddit sentence transcribed in WU-1427; Reddit itself was unavailable to the web reader                                                         |
| Milwaukee             | Higher-resolution `bonnibel/chromakopia.webp`, shown once; event date independently checked against Fiserv Forum                                      |
| Birthday ride         | `content/chronicles/jeff-meff.mdx`, February 16, 2026; shortened first-person memory with its distinct back-seat photograph                           |
| QR aside              | `content/chronicles/blank-canvas.mdx`, February 17, 2026; adapted memory, no handoff claimed                                                          |
| Return to Act V       | Original Rent Free script, read through connected Drive; one teammate cue, wallet joke and swap, ending at the borrowed shirt and its real photograph |

The running order and all seven original scripts were read for context. Later
acts, the original dedication and new ending have not been adapted here.
The `bonnibel` Chronicle supplies editorial memory context; no extra explanation
was placed after the concert photograph. Existing optimized assets were reused
without modification; their intrinsic dimensions were inspected from the bytes.

James’s first review is pacing, type, image scale and the adapted QR aside.
Full app-shell/signed-out routing and rendered SEO, real assistive-technology
testing, physical phone testing and an unbriefed reader remain unrun.
Before later publication, James still selects X-MAN imagery, sensitive public
names/passages, credits, adaptation wording, family image permissions and the
gift reveal. The missing X-MAN original does not block this IV–V review.

Local review evidence: workflow/content/lint/docs/type/Prisma stages and full
thresholded Jest passed with `SKIP_DB=true`: 294 suites and 2,268 tests passed;
two suites and six opt-in tests were skipped. Coverage: statements 89.34%,
branches 82.40%, functions 86.79%, lines 90.76%. Four isolated Chromium checks
passed. Metadata, formatting and punctuation checks passed. The production build
passed through `build:validated` after replacing an external dependency symlink
with local dependencies; the successful source checks were not repeated.
No server was started. Database-writing integration and rendered app/SEO checks
remain unrun. Phone screenshots are in `.cache/lost-review/`; they show the
reading fixture, not the running app shell.
