# In the Chronicles

## Route inventory

| Surface                                               | Selection and destination                                                                                                                                                                                 |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| /shaolin and /shaolin/tags/[tag]                      | Published posts, canonical tags and alias search. Tag archives show the requested tag first. The title opens the story. A persona filter can add the first proven section jump.                           |
| CardAttack Homies and Clans                           | Direct tags plus existing ancestor clans for a person or eligible descendant people for a clan. Names I’ve used preserves each spelling, mention count and distinct Chronicle count.                      |
| unclejimmy Fam and Squads, theabbott Homies and Clans | IdentityDetailPage supplies the same relationship directions. Collection motivations and music appearances stay independent. Bonnibel and Jeff Meff keep direct histories and authored sections.          |
| Set Collector                                         | One row per published story with separate links for each proven section. An unsectioned mention still qualifies the story.                                                                                |
| TCDb trade partners                                   | Tag and relationship reasons remain visible. Only a single matching passage gives a jump. Multiple matches keep the whole story.                                                                          |
| Home and Chronicle footer                             | Blog Boi takes four after excluding the supplied slug. Infinity Stones retains source order. View All is outside the total. Home can supply a featured slug. Related Chronicles keeps its ranked reasons. |
| Persona landings and legacy squad spotlights          | Preserve each excerpt and original section link, release and amendment grouping, and the seven-story spotlight limit.                                                                                     |
| Mixed search                                          | ChroniclePreview consumes the supplied result. WU-1565 owns result selection, authorization, matching, ranking, counts, filters and paging. Page and identity actions remain separate.                    |

Full MDX, Lost, release logs, trade narratives, visits, builds, reviews, tournament
feeds, comments and linked media keep their reading layouts. A small source
link within another item can stand alone.

## Inputs and state

The consumer supplies eligible published posts. The [mapper](../lib/chronicle-row.ts)
projects public fields and canonical tags. A row has a stable slug, whole-post
URL, title, optional summary text, date, persona, Stone flag, tags and optional
search terms, reasons and jumps. Use one row for a story with both direct and
inherited evidence. Either scope can include it. Mentions count occurrences,
tag archives count directly tagged stories, and profiles add eligible affiliated
stories. Passage links never increase a story count.

[ChronicleRows and EmbeddedChronicles](../app/shaolin/_components/ChronicleListClient.tsx)
use one DOM row across widths. Supply a unique stable id per embedded list.
Both archives and embedded rows share TagPills. The caller puts the matching
tag first and supplies labels and directory return state. Expanding a row
changes only its visible tags.
The default fields are `chronicles.q`, `chronicles.sort`, `chronicles.scope`,
`chronicles.page` and `chronicles.size`. Typing replaces history. Other actions
push one entry. Reset preserves page size, host filters, directory context and
fragment. ReadingReturn uses the list and slug to find the originating link.
Public sharing remains with the host. Pass null for unavailable data and an
empty array for a successful empty selection.

## Existing links and WU-1609

The [content validator](../scripts/release/validate-content.ts) compares an
existing published source at the verified profile baseline with the candidate.
[changedPassages](../scripts/check-published-passages.ts) accepts a slug and
two MDX strings. It parses literal trade IDs, section personas and SetCollector
mentions through inferPassages. It reports an old fragment that loses evidence,
with a unique new fragment, removed, or ambiguous. Repeated evidence cannot
identify a specific occurrence after a move. A change within indistinguishable
occurrences may be undetectable. Drafts, prose edits and appending a section
do not shift existing targets. Review a conflict before publishing and preserve
the previous target where possible. This check never rewrites MDX.

## Review evidence

The [offline fixture](../tests/browser/facelift.spec.ts) renders public metadata
from three generated posts with selected membership examples and fixture set
statistics. These are component captures. Counts are limited to the samples.
Run the facelift project with the Follow the story and Connected Chronicles
tests after content preparation.

| Example     | Phone                                   | Desktop                                   |
| ----------- | --------------------------------------- | ----------------------------------------- |
| Shaolin     | [390](evidence/wu-1536/archive-390.png) | [1440](evidence/wu-1536/archive-1440.png) |
| Giannis-tag | [390](evidence/wu-1536/tag-390.png)     | [1440](evidence/wu-1536/tag-1440.png)     |
| Giannis     | [390](evidence/wu-1536/giannis-390.png) | [1440](evidence/wu-1536/giannis-1440.png) |
| Milwaukee   | [390](evidence/wu-1536/bucks-390.png)   | [1440](evidence/wu-1536/bucks-1440.png)   |
| Lulu        | [390](evidence/wu-1536/lulu-390.png)    | [1440](evidence/wu-1536/lulu-1440.png)    |
| DOOM        | [390](evidence/wu-1536/artist-390.png)  | [1440](evidence/wu-1536/artist-1440.png)  |
| Upper-Deck  | [390](evidence/wu-1536/set-390.png)     | [1440](evidence/wu-1536/set-1440.png)     |

1. On the freak archive expand and collapse i got next. Compare the direct
   Giannis match with the Bucks result via Giannis. Compare lost via Milwaukee
   with the direct Bucks and Lulu results. Check blank canvas once in both scopes.
2. On an artist with a long history change Crates and Chronicle filters separately.
   Reload, open a result, go Back and press Tab. Check the next focus stop.
3. Filter Set Collector to 2001 Upper Deck. Try lost section 4 and madvillainy
   section 2. Compare both photos for trade 859536 in the Chronicle and timeline.
   The fixture uses the same two manifest images with a delay in each view.
   The gallery binding tests exercise the separate MDX integrations.
4. Review the full pages locally for live counts, themed hosts, authorized actions,
   physical touch and integrated navigation. The fixtures use abbreviated stories
   and do not authenticate or contact the application.
