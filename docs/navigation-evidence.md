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
