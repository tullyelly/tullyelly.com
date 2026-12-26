# WU-1482 navigation evidence

## WU-1483

Jira's production observation at ae4023168e lost 1,351 CSS px twice on direct
entry at 390 × 844. The same link moved from about 400 to 1,751. Starting
at lost. sometimes worked. This is prior evidence.

Run `PLAYWRIGHT_BROWSERS_PATH=.pw-browsers node scripts/navigation-return.mjs https://www.tullyelly.com`
against an authorized running origin. Set ENGINE to chromium, webkit or firefox
and SHOTS to an existing output directory. Fresh signed-out contexts allow only
same-origin GETs. Third-party media is excluded. The script fails on misses.
It measures the first inline nikkigirl paragraph link and the #chronicle-water
heading link without scrolling on return. Keyboard activation uses focus then
Enter after reload. The fragment case reloads #page-main before further reading.

On December 26 against www, checkout d2084051 (served SHA unverified), the
initial Chromium probe with immediate Back showed manual restoration on water
and auto via lost. Phone water stayed at 399.59 (scroll 1,331), desktop
1440 × 960 at approximately 400 (scroll 1,746). Keyboard focus returned to
BODY. A quick traversal can mask a delayed failure, so the check also waits
for the destination heading and a reading interval.

## WU-1484 through WU-1486 checkpoint

WU-434 commit 531203b0 added both guards. The inline script set manual mode
and forced the top during startup. The effect then restored the already manual
value. The command dialog already handles its own autofocus and opener.
Removed both guards and the lost. exemption, leaving normal thread anchors.
Homies uses Next links. Clans retains native anchors and server paging.

With Fam settled, the signed-out Chromium production run failed 8 of 20
traversals. Both activation modes on direct and fragment entry returned to
scroll zero. Water drift was +1,331 at 390 × 844 and +1,746 at 1440 × 960.
All 12 lost. traversals passed. After WU-1484, a browser-only experiment on
the same site set history.scrollRestoration to auto before each departure.
All 20 passed with zero drift including the lost. heading at scroll 1,853
and 1,824 respectively. These are controlled comparisons, not a deployed
candidate or a test of guard removal during initial hydration.

WU-1486 disposition after WU-1485 (c52b01d7): omit coordinate storage,
observers for scroll correction and retries. No measured residual scroll
miss justifies them. Focus returned to BODY. Address that separately.
Repeat on a running candidate with live media and changed dimensions.

### WU-1486 revised after cross-engine verification

Firefox 142.0.1 at 1440 × 960 consistently returned water at Y 636.90
instead of 399.83 via lost. with auto enabled (scroll 1,509 vs 1,746).
This changes the earlier decision. In a signed-out browser experiment using
the bundled return listener and native restoration, the direct Enter journey
returned to 399.90, a 0.07 px miss, with focus on the source. The listener
samples a confirmed link for at most five frames once it renders, permits a
single clamped adjustment beyond 2 px and stops on input. No URL position
table, scroll recording, repeated correction or second scroll on success.
The 2-second window bounds waiting for streamed content and the static cue.

## WU-1487 and its subtasks

- WU-1490 batches the Homies reset and marks responsive copies with the same
  entity or slug and sport. Existing server page clamping stays in Clans.
  The focused directory tests passed, including reset and Back. The browser
  fixture covers aliases, page size, tags, archives and multi-sport links.
- WU-1491 restores a folder slide by public image path on explicit reopen.
  Explicit thumbnail indices still win. Viewer tests cover Escape, next,
  focus and reopen. Local lost. tests cover threads, touch, delayed photos,
  enlarged text and the saved Reddit copy.
- WU-1492 revalidates the selected public traffic day and disclosure against
  current rows. Tests cover two charts, remount and a removed observation.
  There are no existing range or series selectors to duplicate from WU-1471.
- The initial Navigation API implementation lost state on Next replacement.
  An intermediate keyed cache worked in Chromium. WebKit reused the same
  key on successive pushes. The final version merges only public selections
  and a compact origin marker into the current history entry. It needs no
  session storage. A fresh tab starts with its own defaults.

## WU-1488 and WU-1489 results

Signed-out phone and desktop comparisons used a 390 × 844 and 1440 × 960
viewport. Each short run included 20 Back or Forward assertions. The
comparison loaded the bundled return listener in a browser context and set
native restoration before departure. Production itself was unchanged.

| Engine                               | Production position misses | Comparison misses | Maximum comparison drift |
| ------------------------------------ | -------------------------: | ----------------: | -----------------------: |
| Chromium 145                         |                          8 |                 0 |                     0 px |
| Firefox 142 baseline, 146 comparison |                         12 |                 0 |       0.14 px rounded up |
| WebKit (Playwright 2248)             |                          8 |                 0 |                     0 px |

Chromium with 500 ms image and font delay also passed all eight direct and
lost. keyboard returns with zero drift. WebKit desktop Forward lost focus
once despite correct position. Two immediate repeats of that journey passed.
The other 29 keyboard returns in the short comparison kept source focus.

The Chromium ten-step probe used water, Fam, lost. chronicles, water and
Fam again, two visits to the lost Chronicle with different selected dates,
Homies, sort, detail and the opening of lost. On public production 24 of
40 positions missed in the original run. Its Homies link was above the
results. The committed probe scopes the link to the filtered list. With
the final listener and auto at departure on production, 18 of 20 Back
positions and 12 of 20 Forward positions passed. Both widths missed the
sorted Homie on Back and Forward (1,585 and 950 px). Forward also missed
the first Fam heading (−1,421 and −1,508), the Homies controls (+1,393
and +766) and #read-lost (+3,531 and +3,726). Seven keyboard focus checks
missed and the deployed chart defaulted on six traversals. An isolated
phone-width Homies sort by name → Aaron Holiday → Back returned to the
focused result at 399.69 with no drift.

These mixed-document experiments still load production startup guards,
directory and chart code. They cannot confirm behavior with all branch
changes installed. Rerun the signed-out probes before integrated acceptance.

Offline checks use real browser history with the branch listener, synthetic
content and selection IDs. They cannot establish production router timing,
BFCache reuse, live external embeds, authenticated views or physical gestures.
The no-server configuration separates the Vite bundles to avoid cross-suite
stylesheet reuse. Check the full branch on a running target before closure.

## Checkout checks

- All 78 Chromium fixture checks passed. The additional Firefox and WebKit
  ten-step tests passed at both widths, 120 position checks across engines.
- With SKIP_DB=true, verify:agent passed (302 Jest suites passed, two
  skipped, 2,336 tests passed, six skipped, production build successful).
  The first run without that setting stopped at two mocked auth imports
  without DATABASE_URL. No connection was configured. Vitest passed 38 tests.
- The final Crates footer follow-up passed 22 focused link tests after the
  build. WU-1471 was on the WU-1472 gallery at 0328dbd4. No chart feature
  work was copied. No database integration writes or physical-device checks.

## James and nikkigirl

1. Open water directly. Put nikkigirl above the video near the middle,
   follow her to Fam and swipe Back. Check the same line. Swipe Forward.
2. Scan X-MAN, choose chronicles and open the water heading. Follow
   nikkigirl, Back twice, then Forward. Repeat with larger type and rotate.
3. Clear a filtered Homies list and go Back. Open a result, return, then
   check a non-default chart day and reopen a gallery after a side trip.
4. With a keyboard, use Enter on the tag, Back and Tab. The tag should
   regain focus and Tab should continue from it. Interrupt a return with
   a swipe and confirm the page stays under your control.
