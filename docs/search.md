# Search the dojo

## Search polish review (WU-1667)

Run `npm run test:navigation -- --project facelift --grep "Search polish|dojo |Connected search"`
after content preparation. Compare [the screenshots](evidence/wu-1667/) at
320, 390 and 1440 pixels. The baseline uses the original header at 371a7578
with a routed response modeling duplicate destinations and incidental releases.
The revised fixture runs the suggestion handler against offline readers, published
passages, example records and a synthetic squad tag to exercise both actions.
The shorter 408px viewport simulates reduced keyboard space. Real keyboards,
screen-reader speech and account-specific visibility need integrated review.

1. Type giannis. Hover the player and press Enter for full results. Reopen, type
   Greek Freak and use arrows to choose a profile or its tagged stories.
   Check Escape, focus return, clear and retyping.
2. Check 30732, 880998, v2.7.10 and random sock. Check Giannnis for a correction
   and zzzqxunfindable for no matches. Follow a section jump, go Back and Tab.
3. Open Advanced filters. Apply a date and alter ego, reload and remove one
   choice while the disclosure stays closed. Check paging and reset.

Quick search merges local menu scores with public matches, preserving stable
ties. Exact identity names and aliases, exact record identifiers, name prefixes
and strong references lead. Passage matches outrank incidental context. Weak
release mentions drop out of the six-row list. The full page retains its own
ranking, result counts and links. Clear edits the current field without submitting.

## Baseline

Run `DOJO_BENCH=1 npm run test:prepared -- --runInBand site-search.test`
after content generation. The 433 published posts, four menu destinations
and empty identity snapshot took 100 ms for the first 13-query pass and
57, 53 and 50 ms warm. Each query reads posts, menu, aliases and metadata
once. No database or route lookup. First five title and href JSON bytes
were 94 for homies, 60 for restaurant reviews and 281 for Giannis.

Homies finds both directories, restaurant reviews finds Table Schema,
Giannis finds six stories, Giannis Lovefest finds its title and doom
vomitspit finds vomitspit. Unknown terms should stay empty. Greek Freak
and Giannnis miss Giannis. Missing passage targets are random sock in
vomitspit (1), 30732 in brickhead (2), 880998 and 2001 Upper Deck in lost
(4) and Cardboard Legacy in kohler (4).

## Results with passage search

The same four passes took 171 ms cold and 113, 106 and 129 ms warm while
offline browser checks were also running. Median warm time per batch rose
from 53 to 113 ms, or about 4 to 9 ms per query. These are in-process fixture
measurements. They exclude network, live database latency and rendering.
The first five title and href payloads grew to 277 and 104 bytes for homies
and restaurant reviews. Giannis stayed at 281. Each source still ran 52
times for 52 requests. The browser fixture sent one request for rapid edits
from Greek to Greek Freak and ignored the older delayed response.

| Query              | Before | After | First ordinary destination                |
| ------------------ | -----: | ----: | ----------------------------------------- |
| homies             |      2 |    33 | CardAttack Homies, then The Abbott Homies |
| restaurant reviews |      1 |     2 | Table Schema                              |
| Giannis            |      6 |    44 | daddy-kane                                |
| Greek Freak        |      0 |     4 | 2020-21-championship-binders, section 1   |
| Giannis Lovefest   |      1 |     2 | giannis-lovefest                          |
| Giannnis           |      0 |    44 | daddy-kane with Giannis correction        |
| doom vomitspit     |      1 |     1 | vomitspit                                 |
| random sock        |      0 |     1 | vomitspit, section 1                      |
| 30732              |      0 |     1 | brickhead, section 2                      |
| 880998             |      0 |     2 | lost, section 4                           |
| 2001 Upper Deck    |      0 |     3 | lost, section 4                           |
| Cardboard Legacy   |      0 |     4 | kohler, section 4                         |
| Unknown            |      0 |     0 | None                                      |

The table isolates the published corpus from changing identity data. The
separate browser fixture supplies two eligible identities and a subset of
published posts. Giannis returns the player, the squad and 50 unique stories.
The player has a profile and 49 tagged stories. A nickname can add tagged
stories but only a literal occurrence supplies a jump. Each post appears
once, even when multiple sections match. Public menu links and identity
routes are checked per request. A missing menu hides direct identities.
Empty snapshots from upstream readers can look like zero matches.

## Acceptance

Run the offline facelift project with `--grep dojo` after preparation.
Review both widths in the [screenshot folder](evidence/wu-1558/).

| Check                                                 | Phone                                        | Desktop                                       |
| ----------------------------------------------------- | -------------------------------------------- | --------------------------------------------- |
| Open Search, type Greek Freak and use arrows or touch | [Header](evidence/wu-1558/header-390.png)    | [Header](evidence/wu-1558/header-1440.png)    |
| Submit Giannis and compare the player and squad       | [Profiles](evidence/wu-1558/giannis-390.png) | [Profiles](evidence/wu-1558/giannis-1440.png) |
| Filter to Chronicles, advance and reload              | [Paging](evidence/wu-1558/paging-390.png)    | [Paging](evidence/wu-1558/paging-1440.png)    |
| Find random sock in the excerpt                       | [Prose](evidence/wu-1558/body-390.png)       | [Prose](evidence/wu-1558/body-1440.png)       |
| Open lost from 880998                                 | [Trade](evidence/wu-1558/trade-390.png)      | [Trade](evidence/wu-1558/trade-1440.png)      |
| Go Back, check focus and press Tab                    | [Return](evidence/wu-1558/back-390.png)      | [Return](evidence/wu-1558/back-1440.png)      |
| Search an unknown term and clear                      | [Empty](evidence/wu-1558/empty-390.png)      | [Empty](evidence/wu-1558/empty-1440.png)      |

On preview, repeat with the phone keyboard, real signed-out and restricted
menus and current profile counts. Start in a filtered directory and follow
Search all tullyelly, then use Back to resume the local list. Check that
a modified click opens a separate tab at the section.

## Shared preview handoff

WU-1544 renders ChroniclePreview with the whole-story URL, highlighted title,
date, persona and Stone flag. Its children show the reason, matching tag,
highlighted excerpt and proven section links. Search owns selection, order,
filters and totals. Literal set and shop slugs are searchable as words. Unpublished
catalog labels and inferred affiliations are outside the index.

## Public records

Register a public directory path and a request-time summary reader in
`lib/search/records.ts`. Each reader returns record documents with a canonical
href, public label, short context and optional aliases and date. Only register
public routes. Menu visibility further narrows scope. Set Collector reads its
summary list once and preserves unknown progress separately from zero.

Contentlayer adds visible ScrollAmendment text, literal release IDs, local
Chronicle image alternatives and explicit carousel descriptions to the original
passage. Rebuild after the Optimus catalog changes. Missing images, external
media, dynamic attributes and generated names provide no text. No static
app page.mdx files exist in this revision. Keep future routes out until their
publication rules and canonical menu destinations are verified. Public Shaolin
Scrolls use the latest 500 directory summaries by version, with dated releases
linked by ID. Persona feed prose stays with its source Chronicle.

## Find anything (WU-1559)

All directories below are public. An absent directory in the current server
menu disables that reader. Never register a protected reader without first
checking its server permission. Request results never populate a global cache.
Only immutable post coordinates and normalized prose are reused. A rejected
reader leaves other matches available and marks counts incomplete. Search
reads summaries in parallel with a 2,001-row limit per collection, returns at
most 2,000 and reports truncation. Dated Scrolls have a separate 500-row window.
No per-result lookups or history reads run. The suggestion endpoint sends at
most three record labels, links and categories alongside stories and identities.

| Source                               | Public fields and evidence                                       | Destination                            |
| ------------------------------------ | ---------------------------------------------------------------- | -------------------------------------- |
| Set Collector                        | year, name, manufacturer, slug and known progress                | existing set slug                      |
| TCDb trades and partners             | reference, handle, date, status or count                         | encoded reference or partner ID        |
| Bricks                               | public LEGO ID, name, tag and last build                         | LEGO detail                            |
| LCS and USPS                         | shop or city, state and latest visit                             | shop or city slug                      |
| Crates                               | published song, album, playlist and resolved artist display name | source Chronicle per appearance        |
| Table Schema, Golden Age, Save Point | published review subject, external ID and grouped visits         | owning review directory detail         |
| Volleyball                           | tournament name, record and latest date                          | tournament key                         |
| Shaolin Scrolls                      | dated name, label, version and ID                                | Scroll detail                          |
| Amendments and photos                | public authored wording only                                     | parent Chronicle and supported section |

Review summaries come from published content. Database-only corrections to
those summaries and unsupported locations are outside that projection. For
reviews and volleyball the public record must match the source ID and a unique
body offset must prove the original ordinal for a jump. Other section references
use the validated MDX attribute. Crates uses source links until a playable target
is available. No provider call, roster, address, private note or embed is needed.

### Fixture measurements

Run `DOJO_BENCH=1 SKIP_DB=true npm run test:prepared -- --runInBand site-search.test`.
These are in-process runs on 433 posts with other checks running. Each pass uses
the same thirteen queries. First pass and median of three later passes are in
milliseconds. Bytes measure first-five title and href JSON for 880998.

| Fixture                                             | First | Warm | Bytes | Trade reads per query |
| --------------------------------------------------- | ----: | ---: | ----: | --------------------: |
| Four menu links                                     |   244 |  155 |    85 |                     0 |
| 250 synthetic trades, Crates and three review types |   287 |  263 |   149 |                     1 |
| Same with trade reader rejecting                    |   225 |  261 |    85 |                     1 |

The original WU-1558 warm pass above took 113 ms. The expanded fixture costs
about 20 ms per warm query before network or database time. Exact 880998 moves
from lost to the trade itself, retaining lost once with its fourth section.
When the reader fails, lost leads again. Verify real latency against the
deployed data before deciding whether further optimization is needed.

### Owner acceptance

- Open 880998 by keyboard, go Back, jump to lost section 4, then return again.
  Compare [phone](evidence/wu-1559/trade-390.png) and
  [desktop](evidence/wu-1559/trade-1440.png) with the
  [phone return](evidence/wu-1559/back-390.png) and
  [desktop return](evidence/wu-1559/back-1440.png). Partner and date are fixtures.
- Try 910272, 30732, Cardboard Legacy and 2001 Upper Deck. Check Records,
  Chronicles, sorting and Back on both screen sizes.
- Check DOOM, vomitspit, mm..food, GTA VI, a tournament and a release version.
  Verify no duplicate story links within Chronicles and no invented music anchors.
- Check a caption-only phrase in an opted-in gallery and compare the trade view.
  No existing gallery was bulk edited. Confirm restricted and unavailable
  sources do not remove unrelated public results.

## Search measurement

Search quality events require both the existing opt-in flag and an explicitly installed recorder that accepts the coarse fields only. There is no production sink configured here. Generic SDKs may attach URLs or identifiers, so the search events stop before those adapters. The Vercel browser hook drops search URLs and URLs carrying q. This does not redact server access logs. Do not enable collection for a benchmark.

For submitted searches the denominator is completed, unfiltered query views with outcome complete. A true zero has no eligible result of any type. Divide those zeros by that denominator. Report partial completions separately, including known source failures. A reader retry that completes is another observation. Canceled or abandoned requests before rendering contribute nothing. Same-query rerenders are suppressed within a mounted view. History remounts can count again. Upstream fallbacks that silently return empty data can still resemble true zeroes.

Report selections per completed view, including partial views in that denominator. Count one native link activation, whether keyboard or touch. Repeated deliberate actions can exceed one per view. This is an aggregate action rate, not a percentage of unique readers. Ranks include previous pages. Compare the latency buckets under 100 ms, 100–499 ms, 500–1499 ms and 1500 ms or more over completed requests per surface. Submitted timing covers server search. Suggestion timing covers successful fetch and parsing after debounce. Canceled, stale or failed suggestions do not count. Keep suggestion counts and selections separate from submitted searches. No event links a selection to a particular query.

## Connected search review (WU-1560)

Run `DOJO_BENCH=1 npm run test:prepared -- --runInBand site-search.test search-page.test` after preparation. Compare the same published corpus, menu, empty identity snapshot and mocked source variants on main at `08febaf7` and this branch. The original 13 queries over 433 posts retained their first choices, counts and first-five payloads. Bytes measure JSON title and href pairs only, excluding rendered markup, reasons and passage links.

| Query               | Results | Expected first choice and separate jump where verified | Bytes |
| ------------------- | ------: | ------------------------------------------------------ | ----: |
| homies              |      33 | Homies directory                                       |   277 |
| restaurant reviews  |       2 | Table Schema                                           |   104 |
| Giannis or Giannnis |      48 | daddy kane                                             |   281 |
| Greek Freak         |       4 | 2020-21 championship binders, section 1                |   251 |
| Giannis Lovefest    |       2 | giannis lovefest, section 5                            |   109 |
| 880998              |       2 | lost, section 4                                        |    85 |
| 2001 Upper Deck     |       3 | lost, section 4                                        |   139 |

Additional first choices match the baseline. Both doom vomitspit and random sock return vomitspit once (51 bytes), with a section 1 jump for random sock. 30732 returns brickhead once with section 2 (51 bytes). Cardboard Legacy returns four results led by kohler section 4 (201 bytes). An unknown phrase returns zero. With 250 eligible trade summaries, 880998 opens the trade first (149 bytes). With the source unavailable, expect a partial response with lost first (85 bytes). The title always opens the whole story.

| Fixture         | Baseline batch ms  | Connected batch ms |
| --------------- | ------------------ | ------------------ |
| Standard        | 381, 205, 173, 182 | 247, 150, 148, 148 |
| Trade summaries | 326, 259, 262, 259 | 302, 241, 338, 277 |
| Trade outage    | 252, 239, 223, 235 | 258, 236, 248, 228 |

Each row includes an initial pass and three warm passes. The standard warm median went from 182 to 148 ms. Each side loaded menu, posts, metadata and aliases 52 times each. Shared machine load and mocked I/O limit timing comparisons. Consider another engine only if repeat measurements on representative workloads show sustained latency, poor recall or ranking failures that local changes cannot resolve. Require equivalent access checks, freshness, privacy and fallback coverage first.

The separate connected fixture adds public identities, a disabled identity and a verified alias. Six searches took 99 ms together. Giannis Bucks in either order returned 20 distinct shared Chronicles (319 bytes for the first five), led by 2020-21 championship binders with both subjects in section 3. Giannis Lovefest identifies the Squad. The written phrase “our boi” identifies manager. An alias alone cannot prove wording. Disabled names supply no profile choice. Unit cases cover ambiguous choices, missing sources and aggregate events without recording search text or result URLs.

### Review on phone and desktop

Run `npm run test:navigation -- --project facelift -g "Connected search"`. Compare the [phone filters](evidence/wu-1560/filters-390.png) and [desktop filters](evidence/wu-1560/filters-1366.png), then the [phone jump](evidence/wu-1560/joint-390.png) and [desktop jump](evidence/wu-1560/joint-1366.png).

1. Type Greek Freak in the header. Select Giannis with ArrowDown and Enter. Follow Milwaukee Bucks and open lost. The Bucks tag is direct. Giannis reaches lost through the fixture membership only. Check focus on Back and the story URL on Forward.
2. Open `/search?q=Giannis&related=only` and find lost once via Milwaukee Bucks. Submit Giannis Bucks. Expect lost to disappear from the shared list.
3. Choose cardattack and a start date of 2000-01-01. Apply, reload, follow the first section jump and check its target in the viewport. Go Back to the focused jump and reset filters.

Both viewport runs verified Back restored the profile and results scroll offsets within five pixels, including a 250 ms delay on the results response. The offline browser uses the header with a routed suggestion, fixture profiles and published passage metadata. It exercises touch and keyboard at 390 × 844 and keyboard at 1366 × 768. Check live permissions, real suggestion data, delayed layout and exact scroll restoration across Back and Forward on an integrated build with the profile and directory branches. No live telemetry or database writes are needed for this review.

On this branch, verify:agent passed with 330 Jest suites, 2,499 tests passing, six skipped and a successful production build. The component suite passed 68 tests. Offline navigation passed 110 tests and reduced-motion coverage passed both tests. Both connected journeys also passed separately after the delayed response check was added. Database-writing integration, live collection, deployment and authenticated production journeys were excluded.

## Canonicals and sitemap (WU-1607)

Automatic canonicals use the sharing origin regardless of the browsing host.
The homepage is `https://www.tullyelly.com/`. A list return to Lost resolves
to `https://www.tullyelly.com/shaolin/lost`. Filtered Homies resolves to
`https://www.tullyelly.com/cardattack/homies`. Search keeps its controls and
submitted terms but advertises `https://www.tullyelly.com/search` with
`noindex, follow`. Allow crawling so readers of robots metadata see noindex.
Explicit sharing of a validated view or section remains separate.

| Source at main b50ad2e1                                           | Before | After |
| ----------------------------------------------------------------- | -----: | ----: |
| Home, credits, public stats, archive and tag directory            |      2 |     5 |
| Five persona roots and their public release logs                  |      0 |    10 |
| mark2 Scrolls directory                                           |      1 |     1 |
| cardattack collections, trades, partners, Hall of Fame and visits |      0 |     9 |
| theabbott music directories and writing                           |      2 |     5 |
| tullyelly Ruins                                                   |      1 |     1 |
| unclejimmy family directories, activities, reviews and writing    |      0 |    11 |
| Published Chronicles                                              |    436 |   436 |
| Scroll details with release windows                               |    190 |   190 |
| Total with complete runtime data                                  |    632 |   668 |

These are inventory counts, not a crawl. The old build could omit all Scroll
details (442 URLs). The 2026-12-31 read-only production count matched 188
released, one archived and one planned Scroll to their public detail windows.
The detail route serves all three. The dynamic sitemap reads pages at request
time, logs an unavailable page and retains prior results. Without Scrolls it
still serves 478 URLs. Publication dates, release dates and build times do
not establish last modification, so these entries omit lastmod.

For a new directory, verify signed-out access in the route and its data reader,
a self-canonical unfiltered URL, index permission and no redirect. Add it to
`app/sitemap.ts` and cover it in the sitemap test. Never derive this list from
a session menu. Exclude search, paged and filtered copies, login, profile,
admin, forbidden, test and Blueprint fixtures, the singular trade redirect,
tag aliases and individual identity or collection records. Fam and Squads
are public directories. Their members stay out. Only published self-canonical
Chronicles and public Scrolls expand automatically. Preserve authored alternate
destinations without advertising a duplicate. WU-1608 owns preview copy.
WU-1609 retains signed-out browser checks and the two trade 859536 gallery
fixture failures from PR #828 at 390 and 1440 px.
