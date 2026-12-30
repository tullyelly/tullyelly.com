# Chart gallery and route checklist · WU-1471

Run `npm run test:charts -- -g "offline chart gallery"` with the [chart browser prerequisites](validation.md#chart-component-layout).
Open `.cache/charts/gallery.html` directly. The same folder contains
`gallery-375.png` and `gallery-1440.png`. These are local build products.
The fixture bundles React, Recharts, site CSS and fixed examples. It needs no
server, login, connected analytics or application route.

## Approved examples

- **Compact.** Milwaukee keeps the latest dated metric and change beside a
  small trend. Expand for precision. Baseball gets one dated fact. Keep the
  inline Set Collector meter, its existing thresholds and its accessible percentage.
- **Standard.** Try Giannis in both spacings. Elapsed days are the default.
  Equal spacing is a review aid only. The slider steps through observations
  even when dates almost coincide. Switch Basketball to Rank to see a gap
  and improvement toward #1. Keep counts and ranks on separate scales.
- **Comparison.** Let names wrap above zero-based bars with counts outside
  them. Select a Homie to see mentions and the distinct Chronicle count.
- **Inspection.** Use Bucks green for the primary series, dashed Great Lakes
  blue for received cards, Cream City Cream for grid lines and a persistent
  readout for selection. Use the arrow keys on the slider, tap the plot,
  expand, open View data and press Escape to return.
- **Advanced.** Select 30 or seven UTC days to compare the preceding window.
  Read coverage alongside each subtotal. Try CSV and PNG under Download.
  All archive rows including the owner example are invented. The range applies to the chart, its data view and its downloads. The surrounding report retains its own full scope.

## Route checklist

The baseline at main d2084051 had eight Recharts renderers, nine fixture views
and 13 route templates. TrafficChart serves two audiences. Category has two
anchored metrics. All consumers now use the shared plots in
`components/charts/Plots.tsx`. Review each route below with its normal access.
The offline gallery uses those plots and synthetic data. The standalone
fixtures also exercise the actual page adapters and the selected Homie link.

| Parent route and component                                                              | Renderer and source                                             | Meaning, actions and exact values                                                                                                             | Rollout |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `/cardattack/homies/[tagSlugOrId]` profile                                              | HomieCardCountSparkline, listHomieTcdbSnapshotHistory           | Dated cards and rank. Try /cardattack/homies/freak, switch metrics and expand.                                                                | WU-1475 |
| `/cardattack/clans/[slug]` sport section                                                | ClanCardCountSparkline, listClanTcdbSnapshotHistory             | Same inspection per sport. Never aggregate sports.                                                                                            | WU-1475 |
| `/cardattack/categories/[slug]` count and rank sections                                 | CategoryHistoryChart twice, listCategoryHistory                 | Owned cards and TCDb position by date. Retain anchors, dated list, authorized entry and corrections.                                          | WU-1475 |
| `/cardattack/homies` HomieTagUsageSummary                                               | HomieTagUsageChart, listChroniclePersonTagCounts                | Published top ten across aliases and filters. Select a bar to reveal the profile hashtag beside the name.                                     | WU-1476 |
| `/unclejimmy/squad` commentary                                                          | SquadCommentaryChart, dojo.v_secret_identity_comment_summary    | Comments per identity, all returned totals. Check wrapped names, ties and exact values.                                                       | WU-1476 |
| `/tullyelly`, `/cardattack`, `/theabbott`, `/unclejimmy`, `/mark2` PersonaActivityChart | PersonaActivityChartClient, assemblePersonaActivity             | Published Chronicles across ten Chicago Monday weeks. Give full week dates and counts, exclude partial week from complete-week summary.       | WU-1477 |
| `/shaolin/[slug]` TcdbCardTrafficChart                                                  | TcdbCardTrafficChartClient, tcdb-trade-db and tcdb-card-traffic | Ten calendar days, Chronicle selected. Keep day control, daily sent and received card and trade counts. Check each series alone and together. | WU-1478 |
| `/stats` archive                                                                        | TrafficChart, analytics-archive/public                          | Allowlisted views over latest 90 UTC days in coverage. Preserve Daily values and exact strings through gaps.                                  | WU-1479 |
| `/mark2/admin/analytics` Report                                                         | TrafficChart, analytics-archive/report                          | Authorized sitewide views for up to 366 completed UTC days. Retain range form and Daily values on owner path only.                            | WU-1479 |

## Capability matrix

| View               | Default                                             | Additional actions                                                                                                           |
| ------------------ | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Compact collection | All snapshots on elapsed days, one metric at a time | Last 90 days ending at the latest snapshot when useful. Expand for axes and downloads. Category links to dated measurements. |
| Name comparison    | Full supported set, largest first                   | Select a named bar, read counts, follow the Homie details link.                                                              |
| Weekly activity    | Ten Chicago weeks                                   | Inspect full ranges including the explicitly partial current week.                                                           |
| Chronicle          | Ten calendar days, Chronicle selected               | Choose Sent, Received or Both. Dashed vertical line identifies the reference date.                                           |
| Archive            | Whole authorized window                             | Narrow to 90, 30 or seven days when shorter. Compare only adjacent complete calendar windows with coverage shown separately. |

Every plotted chart offers exact values, expansion and CSV/PNG downloads.
The previous period is contextual. Exports contain the selected series and
date window. No visitors, page rankings or other report details enter exports.
The owner report's server form still controls authorization and the maximum
366 completed UTC days. Return to All to see the original detailed table.
Set Collector keeps its inline progress meters alongside the directory comparison.

## Fixture verification

The [browser test](../tests/browser/chart-sizing.spec.ts) rendered at 320,
375, 768 and 1440 CSS pixels without page overflow. At 320px, a separate
20px root font check also kept the page and articles within their bounds.
The keyboard check used Home and Right Arrow, opened the dialog with Enter
and confirmed Escape restored trigger focus. Touch checks changed spacing,
rank and series. The test also checked missing ranks, the 197:8 interval ratio,
the 30-day CSV including an oversized integer and PNG output. These checks
use Chromium emulation. Physical devices and screen readers remain unverified.

## Directory comparisons

Only Homies, Clans and Set Collector opt in. Follow the
[adoption rule](ui.md#directory-overviews) for future manual reviews.
Use one scale across columns, with the first five observations on the left.
Phones preview five. Expand to select later rows, inspect exact values or
download the full comparison. A later selection replaces the fifth preview row.
Run `npm run test:charts -- -g "directory overview"` to capture fresh offline
screens in `.cache/charts/directories`.

### WU-1522 review

The screenshots show anonymous Chromium requests to the local Next.js
production build using the existing database connection with read-only
transactions. Desktop is 1366 × 768 at default zoom. Phone is 390 × 844.
Measurements are bottom edges in CSS pixels including the site header and
breadcrumbs. Search, filters and the full first result fit on desktop.

| Directory     | Search | Filters | First row | Screens                                                                                              |
| ------------- | -----: | ------: | --------: | ---------------------------------------------------------------------------------------------------- |
| Homies        |    494 |     492 |       648 | [Desktop](evidence/wu-1522/homies-1366.png) · [Phone](evidence/wu-1522/homies-390.png)               |
| Clans         |    494 |     492 |       664 | [Desktop](evidence/wu-1522/clans-1366.png) · [Phone](evidence/wu-1522/clans-390.png)                 |
| Set Collector |    474 |     472 |       735 | [Desktop](evidence/wu-1522/set-collector-1366.png) · [Phone](evidence/wu-1522/set-collector-390.png) |

1. Expand Chronicle mentions on a phone. Select the last name, close and
   follow its hashtag. Back should restore the selected name and counts.
2. Compare the ten most mentioned clans. Direct tags and clan snapshots
   count toward mentions. Each published Chronicle counts once per clan.
   Check the profile link and the separate card counts and ranks for a
   multi-sport clan. Changing the sport filter leaves the chart unchanged.
3. Open a Set Collector bucket from a filtered page. Compare the count,
   share the view, follow a detail link and return. Try Clear and Back.

#### Localhost investigation

At the reviewed checkout (`cb7d3537`), the saved development log recorded a
hydration mismatch. The server sent “Chronicle mentions” and compact spacing.
The browser rendered “Homie mentions” and the standard layout. React replaced
the compact subtree. The generated server module passed `overview: true` and
the on-disk browser bundle included the compact path. The log cannot establish
which client assets the original tab executed. Port 3000 was offline during
review. The running preview on port 4179 belonged to a different checkout.

The [earlier local production build](evidence/wu-1522/homies-before.png)
hydrated correctly but revealed a second issue. Its 597px plot fell below
the generated 42rem container query, while the original 709px fixture fit.
The route now composes the compact comparison on the server. The split
starts at 36rem and the fixture exercises the narrower application width.
Fresh navigation and reload on the rebuilt route both showed two columns
with all ten names, with no hydration error. A mobile selection beyond the
preview remained visible after Escape. The original development session
and browser cache could not be retested.

Offline checks also cover 320px, tablet widths, enlarged text, simulated
clipboard sharing, keyboard focus, ties and full CSV and PNG downloads.
The built routes verified profile and set navigation with browser Back.
Authenticated controls, physical devices and screen readers remain manual.

## Directory openings

DirectoryComparison previews the ten highest positive observations with stable name and ID ties. Supply a unique visit key and details with a separate action. Fewer than two eligible observations use the chart-free opening. Use the original DirectoryOverview chart slot for specialized plots.

### Explore the dojo

| Directory                                  | Whole-directory measure                                           | Separate action                  |
| ------------------------------------------ | ----------------------------------------------------------------- | -------------------------------- |
| Shaolin                                    | Distinct stories per represented alter ego, including mixed posts | Apply alter ego                  |
| Tags                                       | Distinct published stories per canonical tag                      | Open archive or eligible profile |
| TCDb Trade Partners                        | Recorded trades, independent of sent and received cards           | Open partner history             |
| LCS and USPS                               | Recorded visits grouped by known state                            | Apply state                      |
| Bricks                                     | Recorded build sessions per public set                            | Open build                       |
| Crates                                     | Credited appearances per canonical artist, including repeats      | Open latest source story         |
| Fam, Squads and music identity directories | Directory size only                                               | Open eligible identity           |

Homies, Clans and Set Collector retain their specialized comparisons. The archive review snapshot had 433 published stories. Counting each represented persona once per story gave 289 cardattack, 220 unclejimmy, 191 george, 175 theabbott, 171 tullyelly and 44 mark2. The repeated cardattack and unclejimmy sections in lost count once each alongside tullyelly. These are review observations. The comparison reads current rows.
