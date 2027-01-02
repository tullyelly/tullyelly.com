# First Off The Line design review

These offline Chromium captures use original number 17 artwork, a simulated
certificate and a sample dedication. No first gift has been chosen.

| Front at 390 × 844        | Halfway through the turn | Note at 390 × 844          |
| ------------------------- | ------------------------ | -------------------------- |
| ![Front](phone-front.jpg) | ![Turning](turn.jpg)     | ![Reverse](phone-note.jpg) |

Compare the [desktop front](desktop-front.jpg) and [desktop note](desktop-note.jpg)
at 1280 × 900. Compare the [pointer reflection](sweep.jpg) with
[reduced motion](still.jpg). An [unavailable image](missing.jpg) retains
its description and both controls.

Review the balance of the label and artwork, the strength of the reflection,
and whether the dedication and story action read clearly on a phone. All
three are design decisions independent of any real recipient or launch.

## Recipient checks

| Example   | Resolved local link                          | Result         |
| --------- | -------------------------------------------- | -------------- |
| the lazer | `/shaolin/the-lazer#release-section-2`       | BOX-17-HEISMAN |
| nikkigirl | `/unclejimmy/lost?thread=play#act-iii-x-man` | X-MAN          |
| Craig     | `/cardattack/tcdb-trades/1152101`            | Trade 1152101  |

The [browser suite](../../../tests/browser/stones.spec.ts) exercises both
faces with touch on the phone and keyboard on desktop. Each link opened in
the same tab and Back returned to the sample. The actual WU-1704 resolver
uses mocked public reads and destination headings. Only one face is mounted.
The flip control retains focus. Long notes grow with text size.

Run `npm run test:navigation -- --project stones` with the installed Chromium
fixture browser to reproduce the captures in test-results. No application
server, production request, real issuance or physical scan is involved.
