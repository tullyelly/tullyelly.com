# Search the dojo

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

WU-1544 is pending on main. The separate implementation at fc331324 exports
ChroniclePreview from ChronicleListClient. Its search call site overlaps
this page. When integrating, use the shared preview with href as row.url,
date, infinityStone and persona as row.alterEgo. Render highlighted evidence
and section links in its children slot without repeating the summary.
The existing search list receives the title,
whole-story href, date, persona, Stone flag, tags, match reason, excerpt
and proven section links. Replace its Chronicle presentation when the
shared preview is available. Keep selection, order, filters and totals in
search. Literal set and shop slugs are searchable as words. Unpublished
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
