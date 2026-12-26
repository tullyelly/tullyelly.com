# lost. for nikkigirl

WU-1427 owns the signed-out, continuous reading at `/unclejimmy/lost`.
Its original order is nikkigirl, unclejimmy, X-MAN, Noahkopia, intermission,
Rent Free, Lululemon, Transformer and closing. Keep the seven IDs in
`app/unclejimmy/lost/acts.ts` stable. Only the original acts receive a mark
from `buildRainbowColourList(7)`, by ordinal. Photographs use their own
dimensions. Browser history owns scroll restoration across all routes.

The running order and seven individually titled Google Docs linked in WU-1427
are editorial sources. All 91 nonblank lines including directions matched the
private transcription on December 24, 2026, treating soft breaks as new lines.
The running order names an intermission and closing. Neither has a surviving
script. Identify both as adaptations. No performance images or recordings exist.
Keep private inputs and review evidence outside public assets and Git. James
reviews the whole reading and sensitive wording before any publication.

## Opening and threads

A fresh visit starts with the separately editable parts in `Unwrapping.tsx`.
The italic live aside is a cue for James. The last line of his new reading
returns under X-MAN. This performance is outside the original 91 passages.

The **Read lost** links select the content below them. The default is
`/unclejimmy/lost`. Missing, unknown and repeated thread values use the same
whole reading. Ordinary links target the focusable `#read-lost` row to skip
replaying the opening, clear old fragments and keep native history. Each
view has a return link. Review a fresh visit, switch threads, reload, and
check Back, Forward and the existing Fam and Reddit fragments. The canonical
stays on the unqualified route.

| Thread           | URL                  | What to review                                                                       |
| ---------------- | -------------------- | ------------------------------------------------------------------------------------ |
| the whole thing  | `/unclejimmy/lost`   | Live opening, cover, all seven acts, six local posts, memories, closing and playbill |
| play & paintings | `?thread=play`       | Same 91 passages and original speakers, five full canvases and the two silent cues   |
| reddit           | `?thread=reddit`     | Six official frames in Chicago time order, each with its own dated local copy        |
| photos           | `?thread=photos`     | Eight uncropped photographs in one viewer, starting with X-MAN                       |
| chronicles       | `?thread=chronicles` | Twelve published excerpts, oldest first, from the promise to sturtevant              |

Edit the script once in `Reading.tsx`. The companion views share `photos.ts`,
`acts.ts`, the source records in `RedditPost.tsx` and the site image viewer.
When editing the original Chronicles, check the paragraph openings in
`chronicle-excerpts.ts` against Contentlayer’s raw MDX. Preserve the Chicago
publication dates. The show on February 6 and the December 26 recollection
are separate dates in 2025.

## Local checks

`SKIP_DB=true npm run test:prepared -- --runInBand __tests__/lost-`
checks order, metadata, source boundaries and the Milwaukee sequence.

`PLAYWRIGHT_BROWSERS_PATH=.pw-browsers npx playwright test --config playwright.lost.config.ts`
builds the reading once and serves its initial HTML inside an isolated Chromium
fixture with site fonts, CSS, pane gutters and local images. All requests are
intercepted. This needs no development server, database or seed. It exercises
native fragment navigation, Back, reverse scroll, reduced motion, enlarged text
and delayed media. Use `--output=.cache/lost-review/after` for private evidence.
For a private HTML capture of each reading and its accessibility tree, add
`LOST_PRIVATE_PROOF=1` to the Playwright environment. Keep this output local.

The fixture renders the AppShell pane and both Fam templates with empty
signed-out data. It follows destinations from the Next redirect configuration
using local navigations. It hydrates the viewer and Reddit components, accepting
simulated readiness messages from the intercepted widget origin. On an
authorized running target check real HTTP redirects, site chrome, signed-out
metadata, hydration, Back and both a live gallery and a music post on Reddit.
Check that each saved copy remains readable when a frame fails.

## Review before publication

Keep the reference files, exact editorial decisions and screenshots in the
ignored `.cache/lost-review/` directory, outside `public/`. Neither the reading
nor the tests load that directory. Check the complete reading in one sitting.

- James reviews the personal context, the invitation in III, public names,
  identity passages, quotations and permission for each family photograph.
  Confirm the speaking parts, prop help, cameo and acknowledgments in the
  playbill against his recollection.
- Rehearse the phone handoff, James’s unscripted pause, his supplied reading,
  the adapted intermission, closing, repeated last line and gift reveal.
  The opening detail and uncropped closing share the 1920 × 2550
  `/images/optimus/unclejimmy/lost/x-man.webp` photograph. Only the opening
  uses a CSS crop. Check the little rainbows against the final frame, including
  the QR label and yellow 32. The leftover paint belongs in the playbill.
- Read aloud. Check a physical phone and screen reader. With an unbriefed
  reader, say “Here’s the phone. Take your time.” Observe the handoff,
  Milwaukee, the return to Act V and the ending without coaching them to
  change threads. Afterwards ask “What stayed with you?”
  Leave the interpretation to the reader.

## Paper proof after an approved release

1. Compare the address on the photographed X-MAN label,
   `https://www.tullyelly.com/unclejimmy/lost`, to the live canonical
   and verify the redirect chain signed out. Confirm a fresh visit starts at
   the opening. Resolve any mismatch before relying on the label.
2. Leave the four existing codes unchanged. Verify the printed squad paths for
   bonnibel, jeff-meff and lulu and the direct Fam path for eeeeeeeemma.
   Check the profile links to the acts and Back, plus nikkigirl’s opening link.
3. Use the confirmed permanent URL without a fragment. Exclude preview and
   temporary addresses. James scans a paper proof at intended size with a
   signed-out phone and checks the opening before affixing anything to X-MAN.
   James owns delivery, final acceptance and Jira closure.
