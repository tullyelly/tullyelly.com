# lost. for nikkigirl

WU-1427 owns the signed-out, continuous reading at `/unclejimmy/lost`.
Its original order is nikkigirl, unclejimmy, X-MAN, Noahkopia, intermission,
Rent Free, Lululemon, Transformer and closing. Keep the seven IDs in
`app/unclejimmy/lost/acts.ts` stable. Only the original acts receive a mark
from `buildRainbowColourList(7)`, by ordinal. Photographs use their own
dimensions. The route opts out of the first-load scroll guard.

The running order and seven individually titled Google Docs linked in WU-1427
are editorial sources. All 91 nonblank lines including directions matched the
private transcription on December 24, 2026, treating soft breaks as new lines.
The running order names an intermission and closing. Neither has a surviving
script. Identify both as adaptations. No performance images or recordings exist.
Keep private inputs and review evidence outside public assets and Git. James
reviews the whole reading and sensitive wording before any publication.

## Local checks

`SKIP_DB=true npm run test:prepared -- --runInBand __tests__/lost-reading.test.tsx`
checks order, metadata, source boundaries and the Milwaukee sequence.

`PLAYWRIGHT_BROWSERS_PATH=.pw-browsers npx playwright test --config playwright.lost.config.ts`
builds the reading once and serves its initial HTML inside an isolated Chromium
fixture with site fonts, CSS, pane gutters and local images. All requests are
intercepted. This needs no development server, database or seed. It exercises
native fragment navigation, Back, reverse scroll, reduced motion, enlarged text
and delayed media. Use `--output=.cache/lost-review/after` for private evidence.
This fixture does not exercise the live Next middleware or shell hydration.
