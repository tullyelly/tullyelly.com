# Shared UI conventions

Inspect neighboring routes and shared primitives before adding abstractions.
Reuse components/ui shells, SectionHeader, DataToolbar, TableSearch, TablePager,
and responsive data cards where their existing contracts fit. Keep search,
filters, pagination, and row actions with their semantic owner.

Dialogs use Radix through existing wrappers:
[DialogPanel](../components/ui/DialogPanel.tsx),
[Modal](../components/ui/Modal.tsx), and
[dialog](../components/ui/dialog.tsx). Preserve title/description, focus return,
close behavior, and closed-state pointer events. Test the interaction changed,
including keyboard behavior; include screenshots in UI PRs.

Tailwind and [app/globals.css](../app/globals.css) own design tokens; do not add
inline hex colors or change palettes/personas. Use existing cn utilities.
Server authorization remains mandatory even when UI hides actions.
CipherSays, LuluLearns, and ScrollAmendment share ScrollCallout typography:
16px body text on small screens and 18px from the medium breakpoint, with matching
14px tab labels. Rich MDX paragraphs, lists, and inline content inherit the body
size; headings retain their MDX heading scale.
Follow [hydration](hydration.md) and [validation](validation.md) for deterministic
rendering and the appropriate Jest, Vitest, and browser checks.

The command search is non-modal so header and background controls remain
interactive. Radix mounts its content only while open, handles Escape and outside
dismissal, and loops Tab navigation. Its open autofocus targets the search input;
its close autofocus callback returns to the captured opener, retains focus on an
outside control used to dismiss it, or falls back to the connected search button
and then main content if navigation removed the opener. Closed command content
must be unmounted rather than hidden around a focused descendant.

Recharts charts with reserved pixel or calculated heights pass that same numeric
height to ResponsiveContainer while keeping responsive width. The TCDb traffic
chart uses a reserved responsive height (250px below md, 320px above) and
passes the numeric height to its container using a hydration-safe media-query
effect that updates only at the md breakpoint. Its existing Recharts resize callback
updates only label-capacity buckets; all daily data points remain plotted. Exact
values use an in-flow day selector and readout, with expandable daily data. The card-count
sparklines and category count/ranking history charts use Recharts' responsive LineChart measurement with 100% width and
height inside their h-24 wrappers; their height follows the root font size.
Do not guess positive initial dimensions or add a second resize observer around
Recharts. Real chart layout and warning coverage lives in
[chart-sizing.spec.ts](../tests/browser/chart-sizing.spec.ts).

SetCollector MDX entries stay inline in paragraphs and lists. Recognized sports
use labeled emojis before the linked set name; other categories retain text. Counts and formatted percentages
come from the selected summary snapshot. The compact completion bar uses the raw
owned/total ratio clamped to 0–100, with a solid HSL hue interpolated from red
through orange, yellow and yellow-green to green. Its scale and neutral track use
`--collector-progress-*` tokens in `app/globals.css`. Missing snapshots or invalid
progress omit the counts and bar; only actual completion earns 💯.

## Frontend facelift

The WU-1000 rollout follows the [design contract](facelift/design.md) and
[route/capability inventory](facelift/routes.md). WU-1288 owns the design fixture;
rollout stories adopt the shared patterns in sequence without changing domain
semantics or expanding write permissions.

Shared directory state lives in `lib/directory-state.ts` and
`components/directory/useDirectoryField.ts`. Use one field hook for each supported
public query key, with an explicit default and allowed enum/page-size values.
Search replaces history; other changes push history and reset page. Read from
`window.location` only in the external-store snapshot and event handlers so SSR
and initial hydration agree. Clamp the displayed page before slicing rows.
Server-paged directories retain their server queries instead of adopting a
client full-dataset load. Keep private edit drafts in local React state.

`DirectoryReturnLink` validates `returnTo` against its exact directory path and
keeps only supported public query keys. `withDirectoryReturn` adds that public
context to local detail links. Canonicals continue to use the route path.
`PageSections` composes optional section navigation with caller-owned content;
`PageIntro` accepts a persona eyebrow; `PageState compact` uses h2 for an inline
state below the page's existing h1. Existing defaults remain unchanged.

Database-free browser coverage runs with
`PLAYWRIGHT_CHROME_PATH=/usr/bin/chromium npx playwright test --config playwright.facelift.config.ts`.
It covers real native history, reload, invalid queries, page-size changes, no
matches and responsive layouts without environment files, seeding or app startup.
It does not establish live Next/database integration.

The Homies pilot keeps all directory subjects and card-count ordering, with name
and rank alternatives (missing values last). Search includes aliases; trend,
sort and paging persist in the URL. Cards and tables show measurement dates and
explicit unavailable values. Profiles use wrapping grid headers, safe directory
return links and section anchors. Alias redirects retain validated return state;
canonical metadata and missing-ranking detail behavior remain unchanged. Existing
snapshot/edit validation, permissions, conflict preservation and feedback remain.

Clans retain server pagination. The reader whitelists cards/name/rank SQL ordering
and uses stable clan/sport tie-breakers; the cache key includes sort. A stale page
past the final result page is reread at the last valid page. Explicit search,
filter, sort and page actions push Next history, preserving Back/Forward. The
client displays the supplied server order and carries safe directory context to
profiles. Each sport retains its own dated metrics/history and profile anchor;
no member/collection counts are combined into a new distinct-card metric.

The complete rollout and intentional exceptions are tracked in
[the final route matrix](facelift/routes.md) and [verification](facelift/verification.md).
Use `IdentityDirectoryPage` with an explicit directory path; the superseded
unfiltered card branch has no remaining route consumers. Use `ArchiveReturnLink`
for recognized content archives and `DirectoryReturnLink` for a fixed domain
fallback. Persona application discovery must consume the existing filtered menu;
never introduce a second hardcoded route/permission inventory. Shared primitives
do not own relationship queries, release extraction, authorization or calculations.

## Explore navigation

Use [the shared topic model](menu.md#explore-grouping-and-maintenance) for
both breakpoints. At lg and above the popover keeps topics beside one
scrollable section. Below lg the sheet keeps Close and All topics above
the scrolling list. Topic choices are buttons and destinations are native
links. All topics restores the previous button without changing history.
Keep the active search input focused during overlay dismissal. Test at
320 px and in short landscape with enlarged text.

## Returning to the reader’s place

Go anywhere. Explore anything. Come back to exactly where you were.

- Use a real anchor or Next Link. MDX uses SmartLink for same-tab site links,
  including absolute site URLs. Preserve fragments, downloads, modifier keys
  and deliberate new tabs. Keep full document links for server-driven journeys
  where needed. A labeled archive link navigates to a validated directory.
  Browser Back retraces the actual journey.
- Leave scroll restoration native. Never lock startup scroll, refocus the page
  on mount or reapply a fragment on traversal. Reserve media dimensions. Keep
  section IDs stable. Give responsive copies the same data-result-key based
  on entity ID or slug plus sport, with one visible copy and unique DOM IDs.
- Store shareable state in validated URLs. Replace while typing and push once
  per deliberate sort, filter, reset or page action. Clamp stale pages before
  slicing. Reconstruct the view before locating its content.
- For temporary public selections use components/nav/visit.ts with a stable
  component key, a small public identifier and validation against current
  options. The server snapshot is empty. Never copy visit fields into new
  entries, log them, or save data rows, permissions, credentials, drafts,
  media playback or open overlays. An explicit thumbnail wins over saved
  gallery state. WU-1471 owns future chart controls and interaction design.
- ReadingReturn matches the originating link occurrence, respects reader
  input and active dialogs, restores keyboard focus without scrolling and
  adds a brief static cue. Only correct a measured miss after native return.
  Preserve native focus on successful returns. Test the next Tab.
- Measure at the same viewport position after settling. Allow 2 CSS px on
  stable layouts and 8 with late media. For reflow check visibility. Record
  clamping and missing targets. See [validation](validation.md#return-navigation).

## Shared chart plots

Use the [chart inventory](chart-gallery.md) to choose a view. Give each
observation a stable ID, ordered numeric x position, full label, short tick
and one reading per named series. Each reading carries a safe plot number
or null, exact display text and optional status and raw export text.
A dated example is `dated("2026-07-25", [measured(1027, "cards")])`.
Pass ordered rows, selected row and an ID selection callback to HistoryPlot
or ComparisonPlot. The adapter owns calendars and units. Use extent for
snapshot counts, rank for positions and zero for volume. Bar rows share a
zero baseline and maximum. Recharts owns width measurement.

### Add a chart

Keep data loading, permission checks and calendars with the page. In a client
adapter, build ordered observations and pass them to Explorer.

```tsx
import { Explorer } from "@/components/charts/Explorer";
import { dated, measured } from "@/components/charts/model";

const rows = snapshots.map(({ date, cards }) =>
  dated(date, [measured(cards, "cards")]),
);
return (
  <Explorer
    title="Card history"
    scope="Cards owned at each snapshot"
    rows={rows}
    series={[{ name: "Cards", unit: "cards" }]}
    scale="extent"
    testId="card-history"
  />
);
```

Compose inside the page's Card and SectionHeader. Choose compact for an
inline sparkline or Comparison for categorical totals. Preserve the ordering
of readings and series. Mark the secondary series with `secondary` for a
dashed blue line. Use `reference` for a selected calendar ID. Use `dataHref`
to link an existing accessible table or `data` for server-rendered detail.
The adapter supplies the selected rows, summary, controls and optional reset.
Only include authorized data in those rows. Downloads load on demand and
use the same rows and active series. Keep exact decimal strings in `raw`
when the plot cannot represent a count. Never interpolate missing dates.
See [validation](validation.md#chart-component-layout) for browser coverage.

## Collection links to Chronicles

| Existing feed                        | Evidence for a section                                                                             |
| ------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Bricks, LCS, USPS                    | Original MDX offset of each build or visit, independent of its effective date                      |
| TCDb trades and partners             | Explicit trade ID at the occurrence, or exactly one section matching the partner’s verified trades |
| Save Point, Golden Age, Table Schema | Review source offset, independent of the database review number                                    |
| Volleyball tournaments               | Explicit tournament section at the extracted offset                                                |
| Set Collector                        | Literal set mention within a section, including its trade only when present                        |
| Persona feeds and logs               | Existing full-post ordinals                                                                        |

Keep whole-post destinations for tag-only associations, ambiguous partner
matches, mentions outside sections and missing source positions. A tag alias
alone never identifies a passage. Preserve normal browser history and existing
directory return links. Playlist and photo navigation are unchanged.

### Follow the story walkthrough

1. Open `/shaolin?alterEgo=cardattack` and search for lost. Compare the
   whole-post title with the separate jump to section 3. Reload, then use
   Back to Chronicles to check the search and filter. Repeat in the Cardattack
   tag archive. In the tullyelly filter, bonnie should jump to section 2.
2. Open **In this Chronicle** on lost. Choose trade 880998, follow 2001 Upper
   Deck and use **In the Chronicles** to return to section 4. Try Back and
   Forward. Repeat from a filtered Set Collector list and return through
   the set to the filtered list.
3. Check trade 910272 at section 5, Cardboard Legacy in kohler at section 4,
   LEGO 30732 in brickhead at section 2 and the first GTA VI review in
   interviews at section 4. A partner with several matching trades in one
   story should open the whole post. The single section in wildfires has
   no contents control.

The database-free navigation suite uses generated lost metadata with
abbreviated section bodies and fixture set statistics. Run the
[offline browser checks](validation.md#return-navigation) after preparing
content. The two Follow the story cases exercise Enter, direct fragments,
reload, the sticky offset, Back and Forward, tag return URLs and filtered
set return. The generated-content Jest cases check the original MDX positions.

| Chromium fixture | Archive                                              | Contents                                               | Set                                          |
| ---------------- | ---------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------- |
| 390 × 844        | [Phone archive](evidence/wu-1493/archive-390.png)    | [Phone contents](evidence/wu-1493/contents-390.png)    | [Phone set](evidence/wu-1493/set-390.png)    |
| 1440 × 844       | [Desktop archive](evidence/wu-1493/archive-1440.png) | [Desktop contents](evidence/wu-1493/contents-1440.png) | [Desktop set](evidence/wu-1493/set-1440.png) |

## Directory controls and public links

Use `clearDirectoryFields` for a deliberate client reset. Supply only the
directory's search, filters and sort. It clears the page in the same push and
retains page size, the selected Hall of Fame view and the fragment. Typing
replaces the current entry. Clans submits its search and uses server navigation.
`TablePager` offers Go to page from three pages onward. Enter or Go commits one
valid change. Changing the page, size, result count or pending state discards
unfinished input.

The optional `DataToolbar` view supplies the directory path, filtered total and
any dynamic options. Keep [public directory rules](../lib/public-directory.ts)
aligned with the controls. Share this view reads the applied address at activation.
It includes search text, omits defaults and clamps the page to the result count.
The recipient sees current public data, which can change after sharing.

| Public directory                                                                   | Additional controls beyond search, order and pagination |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------- |
| /shaolin and /shaolin/tags/[tag]                                                   | Persona                                                 |
| /shaolin/tags                                                                      | None                                                    |
| /cardattack/set-collector and /theabbott/crates                                    | Category                                                |
| /cardattack/lcs and /cardattack/usps                                               | State                                                   |
| /cardattack/homies and /cardattack/clans                                           | Trend, plus sport on Clans                              |
| /cardattack/hof                                                                    | Partners or inductions                                  |
| /cardattack/tcdb-trades and /cardattack/tcdb-trade-partners                        | Status and recognition respectively                     |
| /cardattack/categories, /unclejimmy/bricks and /unclejimmy/squad/volleyball        | None                                                    |
| /theabbott/homies, /theabbott/clans, /unclejimmy/fam and /unclejimmy/squads        | None                                                    |
| /unclejimmy/table-schema, /unclejimmy/call-a-save-point and /unclejimmy/golden-age | None                                                    |

Exclude internal, admin, draft, detail and site search pages. Return links,
tracking, edit state, unsubmitted Clans text and fragments stay out of the link.
All three actions use https://www.tullyelly.com even on localhost and previews.
Ordinary Share uses the resolved public path or an authored first-party canonical
without query or fragment. Pass only records available to signed-out readers.
Share this view alone includes the validated directory state described above.
Copy section link uses the original published Chronicle and its source anchor.
It writes directly without navigating. Native cancellation stops sharing.
If native sharing fails or is unavailable, Share tries the clipboard. Failed
copies offer a selectable production URL. No action checks publication on click,
so local-only content may still be unavailable to recipients.

[Phone and desktop screenshots](evidence/wu-1494/) use the database-free
Playwright fixtures. The Clans fixture simulates server responses. The sharing
test captures the native payload and opens the URL in a separate browser context.

## Directory overviews

Adopt DirectoryOverview only after reviewing whether one comparison from
trustworthy existing data helps readers browse the list. Start with one h1,
one sentence and up to four whole-collection measures. Put the comparison
beside them on desktop and below them on phones. Keep the result count
and filters with the directory. Preserve the accessible section heading,
anchors and authorized actions. Other directories can omit the chart.
See the [chart examples](chart-gallery.md#directory-comparisons).

For contextual details, supply a public visit key and one detail per
comparison ID in the same order. Explorer validates the saved selection
against its rows. The summary follows the same ID and falls back to the first
item. Keep it beneath the desktop statistics and immediately after the chart
on smaller screens. The expanded dialog has its own accessible details.
Selection previews an item. Use an explicit link to navigate or a separate
button to change the directory. Keep profile metadata out of chart exports.

## In the Chronicles

See the [route inventory, passage check and responsive captures](chronicle-surfaces.md)
for the shared Chronicle views and integrated review path.

## Search the dojo

The header uses one non-modal command dialog at both breakpoints. The drawer
closes when search opens. SearchField owns the magnifier, text input and
44px clear action on both surfaces. Its green focus outline surrounds the
whole field, with a separate inset outline on keyboard focus of Clear.
The command list places the default option first for cmdk and displays it
as a stationary footer. Only suggestions scroll. A cream fill and green
edge mark the selected option. Pointer movement leaves selection alone.
Advanced filters use a native disclosure. Keep removal links outside it
and expose date errors when the page loads. The [results page](../app/search/page.tsx)
keeps submitted text, type, order and page in links. It uses DataToolbar
without a share view. Directory callers can pass siteQuery to offer an
explicit site search for their local text, including empty results. Clans
passes the applied server query. ReadingReturn identifies each result by
its canonical destination or identity slug and preserves section fragments.
See the [phone and desktop walkthrough](search.md).

## Directory openings

Use DirectoryOverview for a single title, one sentence and at most four whole-directory facts. Preserve measured zero. Omit absent facts and leave filtered counts with the toolbar. Use the overview slot in CollectionDirectoryPage to replace the hero.

### WU-1538 directory review

Use [the directory captures](evidence/wu-1538) to compare the 1366 × 768 and 390 × 844 fixtures with header navigation. The state previews count visits separately from places. On desktop the first complete row fits for LCS and USPS. Bricks starts with Fixture 01 and Set Collector with Set 01. On phones the chart, selected detail and full-size controls precede the results, so scroll for the first row.

In the offline Directory review with navigation test, open and close the expanded comparison, apply Wisconsin, reload and clear. In Set Collector choose the one-card shortfall, apply it, filter to basketball, page forward and share. Open the URL in an independent context. Compare visible results, open the first set, go Back to the focused link, clear and go Back again. Confirm that the original browser stays on page two.

These are intercepted public fixtures. Check real route hydration, populated and unavailable sources, authorized actions and the longest production names separately. Local fixtures cannot establish live first-row positions or production response timing.

## Tag overflow

Use [TagPills](../components/tags/TagPills.tsx) for ordered navigation badges.
It shows three by default. Pass a different limit when needed. The final button
keeps focus while a decorative chrome drop follows the measured change in
position. Reduced motion skips the effect. Scrolling or resizing ends it early.
Relationship lists and schema disclosures reveal structured details and keep
their own controls.

## Infinity Stone presentation

Pass a serializable StoneCard to [InfinityStone](../components/stones/InfinityStone.tsx).
The future WU-297 adapter can map an authorized artifact title, year, recipient,
collection, finish and artwork without loading a database in the component.
Keep the 1/1 edition separate from the certificate. Use the sample variant
for previews. A display model never authorizes print or issuance.

Resolve filenames with resolveChronicleImagePath and use getOptimusImageMetadata
on the server for intrinsic dimensions. Send only the logical Optimus path,
dimensions, alternative text and optional percentage focal coordinates.
The default fit preserves the entire picture. A focal point opts into cropping.
The test illustration and DEMO-017 are replaceable examples. No real recipient
or first gift has been selected.

Pass the current result of resolveStoneDestination separately. Only a ready
result supplies a same-tab link. Supply the preformatted dateLabel, occasion
and approved display copy. Include a publicProfile only after verifying
signed-out access and consent. Omit private fields entirely. The sample
[design review](evidence/wu-1705/README.md) includes both faces and the
offline navigation results.
