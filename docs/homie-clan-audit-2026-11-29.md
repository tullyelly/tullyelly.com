# Homie/clan reference refresh; November 29, 2026

WU-1301, parent WU-1285, epic WU-1245; shared branch
`epic/WU-1245-cardattack`. James subsequently executed migration 104 and its
separate ledger in both existing databases. Read-only verification at
21:33-21:35 America/Chicago November 29 found all 147 memberships with exact
basis, scope, evidence, participation and comic continuity/character metadata.
Both 104 ledger rows match canonical SHA-256
`9949360323caec4ede083a294da4a5c0cadeeada39c884afb7dea65aae38e02e`, with applied
status, applied timestamps and no error. All 18 recorded migrations per target
match local canonical SHA-256 values. Exact endpoint checks returned zero drift.
See the [applied evidence](evidence/wu-1301-applied-readonly.json).

Do not rerun the applied SQL or ledger files. The preparation observations and
handoff below are historical. James requested the final local Chronicle changes,
full deployment readiness review and an App-owned approval PR; merge and deployment
remain outside this request. He explicitly approved refreshing the application-only
compatibility record for the current production baseline and migration 104.

## Preparation-time read-only review

Both existing targets in project `rough-bush-94516855`, database `tullyelly_db`,
were independently inspected. Development is `br-crimson-fog-ae22ws22`;
production is `br-withered-snow-aea0yck6`. The refreshed inventories were read at
20:32/20:33 UTC; all 147 exact endpoint predicates passed independently at
20:37 UTC November 29 (14:32-14:37 America/Chicago). See
[sanitized observations and installed definitions](../db/audits/2026-11-29-observations.json).

Both inventories contain 2,402 homies, 271 named, 2,131 literal backfill
placeholders, 46 clans, 529 tags and 536 stored relationships. Every assigned
named homie and every clan has the expected current tag, route and CardAttack
identity metadata. No duplicate current ownership or dangling endpoint was found.
Card counts were not an exclusion. All 46 clans and all named homies were
structurally reviewed; this does not establish exhaustive playing careers.

098 through 103 have matching canonical applied ledger records in both targets.
This supersedes the November 19 development-ledger gap for 103; do not replay it.
The older 56 repaired direct memberships remain present. Julius Erving 106 now
uses `dr-j`, tag 620; his Sixers membership is present. The retired
`julius-erving` tag records homie owner 106. A stale evidence slug is not a new
missing relationship. Installed identity protection/synchronization definitions
were read independently in both databases. No synchronization change is needed.

## Reviewed missing memberships

[Positive evidence](../db/audits/2026-11-29-reviewed-memberships.json) records all
147 missing pairs with exact homie/clan IDs, names, current slugs, draft year,
tag IDs, membership basis/scope, source URL, source location and participation rationale.
The total is 143 sports affiliations and four comic team memberships across 29 clans.
All 147 are absent in both databases and all exact endpoints pass. Thirteen clans
added since the prior audit have no direct memberships; the repairs include
supported homies for all thirteen and additional supported gaps in older clans.
Sports links are historical playing affiliations; comic links record actual team
membership in the reviewed continuity. Neither is a current-roster assertion.

| Clan ID / current slug    | Additions | Homie IDs / current slugs                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------- | --------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 / `noles`               |         3 | 510/`malik-osborne`, 722/`tharon`, 801/`raiquan`                                                                                                                                                                                                                                                                                                                                                                                      |
| 2 / `t-wolves`            |         2 | 127/`gobert`, 1403/`jaden`                                                                                                                                                                                                                                                                                                                                                                                                            |
| 4 / `heat-culture`        |         2 | 331/`goran`, 509/`thunder-dan`                                                                                                                                                                                                                                                                                                                                                                                                        |
| 5 / `bucky`               |         1 | 701/`johnny-davis`                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 6 / `lombardi`            |         1 | 1107/`magic-man`                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 9 / `rockets`             |         2 | 331/`goran`, 507/`melo`                                                                                                                                                                                                                                                                                                                                                                                                               |
| 16 / `brew-crew`          |         1 | 922/`yeli`                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 17 / `blazers`            |         2 | 507/`melo`, 1303/`drazen`                                                                                                                                                                                                                                                                                                                                                                                                             |
| 18 / `suns`               |         2 | 331/`goran`, 509/`thunder-dan`                                                                                                                                                                                                                                                                                                                                                                                                        |
| 21 / `purple-and-gold`    |         2 | 507/`melo`, 512/`vlade-da-di`                                                                                                                                                                                                                                                                                                                                                                                                         |
| 22 / `green-beer`         |         1 | 534/`the-truth`                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 24 / `raptors`            |         1 | 331/`goran`                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 27 / `splash-bros`        |         1 | 104/`timeout`                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 28 / `cavs`               |         2 | 432/`diesel`, 509/`thunder-dan`                                                                                                                                                                                                                                                                                                                                                                                                       |
| 32 / `aspiration`         |         1 | 534/`the-truth`                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 35 / `magic-kingdom`      |         4 | 342/`sideshow-bob`, 800/`avent`, 822/`franz`, 911/`gary-harris`                                                                                                                                                                                                                                                                                                                                                                       |
| 36 / `wizards`            |         9 | 23/`mike`, 104/`timeout`, 125/`juwan`, 202/`mitch-richmond`, 310/`bob-dandridge`, 430/`marty`, 534/`the-truth`, 701/`johnny-davis`, 708/`moses`                                                                                                                                                                                                                                                                                       |
| 37 / `zombie-sonics`      |         9 | 35/`kd`, 102/`shai-gilgeous-alexander`, 107/`impossible-chet`, 142/`davis-bertans`, 213/`beard`, 324/`desmond`, 507/`melo`, 608/`joe-smith`, 1203/`cp3`                                                                                                                                                                                                                                                                               |
| 38 / `big-red-machine`    |         2 | 24/`ken-griffey-jr`, 244/`eric-davis`                                                                                                                                                                                                                                                                                                                                                                                                 |
| 39 / `detroit-basketball` |         7 | 91/`the-worm`, 104/`timeout`, 111/`zeke`, 304/`joe-dumars`, 433/`drinks-sprite`, 607/`thon-maker`, 1103/`bucks-in-six`                                                                                                                                                                                                                                                                                                                |
| 40 / `sonics`             |        12 | 35/`kd`, 40/`not-magic`, 42/`vin`, 140/`reign-man`, 143/`jack-sikma`, 220/`the-glove`, 240/`brickowski`, 324/`desmond`, 333/`the-ewing-theory`, 334/`jesus`, 422/`ricky-pierce`, 1003/`dale`                                                                                                                                                                                                                                          |
| 41 / `pacers`             |        14 | 100/`tyrese`, 105/`jalen`, 109/`justin`, 110/`utep-two-step`, 113/`malcolm-brogdon`, 117/`chris-mullin`, 131/`reggie-miller`, 203/`aaron-holiday`, 305/`jeff`, 422/`ricky-pierce`, 511/`t-j-ford`, 513/`nwora`, 703/`blm`, 1503/`haywoode`                                                                                                                                                                                            |
| 42 / `pelicans`           |         8 | 21/`jrue`, 201/`injured`, 206/`bledsoe`, 324/`desmond`, 342/`sideshow-bob`, 503/`ad`, 630/`orange-julius`, 1203/`cp3`                                                                                                                                                                                                                                                                                                                 |
| 43 / `fire-nico`          |        25 | 5/`tim-thomas`, 10/`alien`, 37/`kostas-antetokounmpo`, 41/`dirk-nowitzki`, 44/`justin-jackson`, 77/`luka`, 91/`the-worm`, 109/`justin`, 110/`utep-two-step`, 115/`vinsanity`, 125/`juwan`, 142/`davis-bertans`, 209/`wes`, 212/`fat-lever`, 306/`andrew-bogut`, 323/`sterling-brown`, 325/`gatling`, 413/`nash`, 415/`danny-manning`, 424/`fin-dawg`, 522/`johnny`, 603/`jason-terry`, 705/`j-kidd`, 803/`shawn-respert`, 1003/`dale` |
| 44 / `the-jordanaires`    |        20 | 5/`tim-thomas`, 7/`toni`, 9/`bobby`, 23/`mike`, 91/`the-worm`, 103/`flash`, 105/`jalen`, 109/`justin`, 133/`scottie-pippen`, 200/`robert-parish`, 228/`andrew-lang`, 331/`goran`, 342/`sideshow-bob`, 344/`p-funk-fsu`, 412/`jabari`, 417/`pau`, 608/`joe-smith`, 613/`joakim`, 622/`playoff-jimmy`, 811/`lindsey`                                                                                                                    |
| 45 / `tar-heels`          |         6 | 23/`mike`, 44/`justin-jackson`, 115/`vinsanity`, 135/`pete-nance`, 150/`cole`, 231/`whitefish-bay`                                                                                                                                                                                                                                                                                                                                    |
| 46 / `lsu-tigers`         |         2 | 432/`diesel`, 1007/`pistol-pete`                                                                                                                                                                                                                                                                                                                                                                                                      |
| 47 / `uwgb`               |         1 | 225/`tony-bennett`                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 48 / `avengers`           |         4 | 39/`wolverine`, 45/`americas-ass`, 62/`peter-tingle`, 69/`deadpool`                                                                                                                                                                                                                                                                                                                                                                   |

The UWGB addition uses the university's [Tony Bennett Hall of Fame biography](https://greenbayphoenix.com/honors/hall-of-fame/tony-bennett/58),
which establishes his Phoenix playing career rather than inferring membership
from coaching. The existing 1992 draft year and custom identity remain unchanged.

Marvel's [Avengers comics history](https://www.marvel.com/teams-and-groups/avengers/in-comics)
establishes Steve Rogers' membership and the post-Raft team with Spider-Man and
Wolverine. Its [Rogue reading list](https://share.marvel.com/comics/discover/1018/rogue)
includes the Uncanny Avengers (2015) #1 solicitation; the
[Rogue comics history](https://www.marvel.com/characters/rogue/in-comics) corroborates
Wade Wilson's role in the Avengers Unity Squad. That unit supports the existing
Avengers clan; no additional clan, hierarchy edge or implied crossover membership
is created. Main Marvel pages returned 403 on direct fetch; their indexed publisher
text and the accessible publisher reading list provided the reviewed evidence.

Comic rows use `membership_basis: fictional_team_member`, `affiliation_scope: comics`,
`continuity: marvel-comics-earth-616` and `character_identity` for Steve Rogers,
James Howlett (Logan), Peter Parker and Wade Wilson. They preserve the existing
homie names, slugs and stored draft years; those years are identity guards, not
claims about publication dates. The requested character identities refer to their
mainline comic incarnations, not actors or MCU variants. Groot and Cypher receive
no Avengers link: shared Marvel provenance or crossover appearances alone do not
establish membership. The audit helper now accepts evidenced comic memberships,
rejects missing/mixed basis/scope or character/continuity data, and flags stored
continuity mismatches. Sports checks and family ownership protection remain.

104 was independently confirmed unrecorded in both targets before this extension.
James requested the same files, so this revises the prepared 104 package and its
hashes instead of allocating a new migration. Use the regenerated files together.

Team-authored historical statistics in the Mavericks, Pacers, Pelicans, Bulls,
Wizards and Magic publications were compared with the named inventory. The
Wizards 2014-15 publication is an archived team publication; its age limits
coverage of later players. Later supported cases use separately recorded NBA
or team releases. UNC, LSU, Florida State and Wisconsin university records establish twelve college pairs; UWGB adds a thirteenth.
The Reds alumni directory establishes two baseball pairs; a Brewers game report supports Yelich and the Packers Hall of Fame supports Majkowski. Other NBA career,
award and game records support the individually listed positives. Every source
was inspected during this review; no draft-rights-only or signing-only link is
in the seed. See each evidence row for its exact source and location.

Seattle `sonics` and Oklahoma City `zombie-sonics` remain separate existing
clans. A player receives an era-specific edge only when that era has playing
evidence. New Orleans Hornets playing history belongs to `pelicans`, including
its temporary Oklahoma City home games; those games alone do not establish a
Thunder affiliation. No franchise merger, alias or transitive shortcut is added.

## Exclusions and remaining research

- Johnny Davis 701 is the 2022 draftee, not the older Pacers player; his Wizards
  playing affiliation is supported. Glenn Robinson 13 is the 1994 draftee,
  not Glenn Robinson III. Neither receives a Pacers edge. Tim Hardaway 110 is
  the 1989 draftee; his Dallas playing record is distinguished from his son.
- Wes Matthews 209 is the 2009 Marquette player. The older Wisconsin-playing
  Wes Matthews in the Bulls/Wizards books is excluded. Jimmy Jones 145 has
  draft year 1982, inconsistent with the older Wizards basketball player;
  no basketball identity or affiliation is inferred for him.
- Goran Dragic's Spurs rights and Ersan Ilyasova's Bulls signing alone are not
  playing evidence. No membership is added for either from those facts.
- Tiger Woods 82 and Peter Warrick 808 remain unassigned duplicate-name rows.
  All placeholders and fictional homies remain outside athlete inference. Four
  previously classified fictional homies now have separately evidenced Avengers
  memberships; the remaining fictional identities and Cypher have no reviewed
  Avengers affiliation. Empty Texans,
  Phillies and Pirates clans are not errors solely because they are empty.
- The offline helper flags 35 older edges: 31 with no current homie assignment,
  four without structured playing evidence. These flags are not proven errors.
  Racer 403/`danny` still has basketball edges 135, 281 and 417; LaMelo Ball's
  edge 65 to `t-wolves` still requires participation/identity resolution. The
  additive repair preserves these and all historical source edges/metadata.
- Full careers across all 46 clans, the remaining old unassigned source tags,
  and every 2026 transfer were not independently exhausted. Further plausible
  positives require research before SQL. This report is not a clean global
  career audit. The helper compares reviewed positives and structure only.

## Historical two-file handoff

Originally prepared for James to run in existing development first,
then approved production:

1. [104_refresh_homie_clan_memberships.sql](../db/migrations/104_refresh_homie_clan_memberships.sql)
2. Only after success, [104_record_applied.sql](../db/operations/104_record_applied.sql)

Both files check database, READ COMMITTED isolation, prerequisites and exact
reviewed identities, including draft year and observed tag IDs. Locks protect
fresh checks and effects. Alias/family ownership conflicts stop execution. The
migration inserts only missing direct edges, never updates existing ones, and
asserts preservation of every existing homie, clan, tag and relationship with
metadata. Exact membership basis, scope, source, participation and comic character/continuity
are checked after insertion. An unrecorded
rerun preserves matching edges; recorded migration history stops for review.
The separate ledger independently checks effects before recording the canonical
filename/hash; it never replays migration SQL. The
[manifest](../db/operations/104_record_applied.json) pins finalized hashes.
The assertions source is an offline engineering input, not a third manual step.

Stop on failure; roll back a failed transaction and do not run the ledger after
a failed migration. If migration succeeds but ledger recording fails, investigate
recording without automatically replaying the migration. Nothing has been applied
by Cipher. James-operated PostgreSQL write/idempotence/concurrency checks and
post-application read-only verification remain unrun. Release compatibility,
reviewed application revision, CI and protected human approval remain pending;
no existing compatibility record was changed. Current Neon project configuration
retains 24 hours of history; independent backup coverage and successful recovery
were not established, and no recovery drill was run.

## Validation

Exact canonical endpoint predicates passed independently in both live targets:
zero endpoint problems, 147 reviewed pairs, zero already-present edges and zero
104 ledger rows. The original read-only negative CTE changed Goran's seed slug and reported five
endpoint problems per target. The extended seed repeats that test and separately
checks missing comic continuity; neither modifies stored data.
Offline simulation adds the reviewed direct edges and confirms that the helper
stops proposing all 147 while retaining unrelated findings. These are safe
checks, not evidence of actual migration application.

Database-disabled validation passed workflow checks, content preparation, lint,
TypeScript, Prisma generation and full thresholded Jest coverage: 268 suites /
2,157 tests passed, two opt-in suites / six tests skipped. Coverage is 88.63%
statements, 81.90% branches, 86.79% functions and 90.06% lines. The Next build
compiled and rendered routes, then stopped for the existing installed-version
security reminder. Its normal build-stage retry completed successfully with the
same warning; the installed Next version still needs a separate security update.
No dependency or guard was changed. Documentation checks, formatting, skill
validation, offline migration/ledger hash checks and final seed simulation pass.
James-operated database write tests remain unrun. No dev server was started.
