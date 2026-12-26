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
