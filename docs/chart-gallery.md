# Chart review · WU-1472

Run `npm run test:charts -- -g "offline chart gallery"` with the [chart browser prerequisites](validation.md#chart-component-layout).
Open `.cache/charts/gallery.html` directly. The same folder contains
`gallery-375.png` and `gallery-1440.png`. These are local build products.
The fixture bundles React, Recharts, site CSS and fixed examples. It needs no
server, login, connected analytics or application route.

## Decisions for visual review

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
  All archive rows including the owner example are invented. Full export
  policy and production integration belong to WU-1480.

## Inventory at main d2084051

Eight Recharts renderers, nine fixture views (Category draws two), 13 route
templates. TrafficChart serves two audiences. No additional renderer since
the epic inventory. The table records existing consumers and the proposed
inspection path. Preserve existing navigation, authorization and data ownership.

| Parent route and component                                                              | Renderer and source                                             | Meaning, actions and exact values                                                                                                       | Rollout |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `/cardattack/homies/[tagSlugOrId]` profile                                              | HomieCardCountSparkline, listHomieTcdbSnapshotHistory           | Dated card snapshots, tooltip. Add Rank, dated data and expansion.                                                                      | WU-1475 |
| `/cardattack/clans/[slug]` sport section                                                | ClanCardCountSparkline, listClanTcdbSnapshotHistory             | Same inspection per sport. Never aggregate sports.                                                                                      | WU-1475 |
| `/cardattack/categories/[slug]` count and rank sections                                 | CategoryHistoryChart twice, listCategoryHistory                 | Owned cards and TCDb position by date. Retain anchors, dated list, authorized entry and corrections.                                    | WU-1475 |
| `/cardattack/homies` HomieTagUsageSummary                                               | HomieTagUsageChart, listChroniclePersonTagCounts                | Published top ten across aliases and filters. Keep linked profile table with mentions and distinct posts.                               | WU-1476 |
| `/unclejimmy/squad` commentary                                                          | SquadCommentaryChart, dojo.v_secret_identity_comment_summary    | Comments per identity, all returned totals. Replace scrolling tooltip dependence with named bars and exact list.                        | WU-1476 |
| `/tullyelly`, `/cardattack`, `/theabbott`, `/unclejimmy`, `/mark2` PersonaActivityChart | PersonaActivityChartClient, assemblePersonaActivity             | Published Chronicles across ten Chicago Monday weeks. Give full week dates and counts, exclude partial week from complete-week summary. | WU-1477 |
| `/shaolin/[slug]` TcdbCardTrafficChart                                                  | TcdbCardTrafficChartClient, tcdb-trade-db and tcdb-card-traffic | Ten calendar days, Chronicle selected. Keep day control, daily sent and received card and trade counts. Add series choice.              | WU-1478 |
| `/stats` archive                                                                        | TrafficChart, analytics-archive/public                          | Allowlisted views over latest 90 UTC days in coverage. Preserve Daily values and exact strings through gaps.                            | WU-1479 |
| `/mark2/admin/analytics` Report                                                         | TrafficChart, analytics-archive/report                          | Authorized sitewide views for up to 366 completed UTC days. Retain range form and Daily values on owner path only.                      | WU-1479 |

After visual approval, WU-1473 and WU-1474 own shared rendering and
interactions. Keep this prototype isolated until then. WU-1481 owns the
final cross-route review. Fixture checks do not establish connected behavior.

## Fixture verification

The [browser test](../tests/browser/chart-sizing.spec.ts) rendered at 320,
375, 768 and 1440 CSS pixels without page overflow. At 320px, a separate
20px root font check also kept the page and articles within their bounds.
The keyboard check used Home and Right Arrow, opened the dialog with Enter
and confirmed Escape restored trigger focus. Touch checks changed spacing,
rank and series. The test also checked missing ranks, the 197:8 interval ratio,
the 30-day CSV including an oversized integer and PNG output. These checks
use Chromium emulation. Physical devices and screen readers remain unverified.
