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
