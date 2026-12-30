# Menu Gating

The menu tree comes from `dojo.v_menu_published` and is filtered server-side before it reaches any React component. Capability enforcement is applied in `lib/menu/getMenu.ts`; the client never sees gated nodes, so there is no hydration flicker.

## Capabilities

- `app/_auth/capabilities.ts` wraps the raw feature list into a `Capabilities` object with a `has()` helper and the backing `Set`.
- `auth.ts` enriches the NextAuth JWT/session with effective features from `dojo.v_authz_effective_features`; the JWT checks `dojo.authz_get_revision` on every request, so grants/revokes become visible immediately after the DB bump touches the revision.
- `app/_auth/session.ts` reads `session.user.features` (or `session.user.capabilities`) from NextAuth and falls back to an empty set, so the default posture is deny.

## requires

Database filtering and NavItem serialization share `resolveMenuRequirements`.
A nonempty normalized `meta.requires` array overrides `feature_key` for visibility;
string entries are trimmed and blank/non-string entries discarded. Every resolved
requirement must pass the existing feature gate. Missing, malformed or empty
normalized requirements fall back to the trimmed feature key. With neither source,
the row is ungated. Explicit requirements do not remove the feature key used for
analytics attribution. Synchronous errors and rejected checks deny access, with
per-feature decisions cached within each filtering operation.

Public browse rows have NULL feature keys and no requirements. Admin retains
`menu.mark2.admin` for attribution, while migration 095 supplies both
`admin.app.view` and `admin.membership.manage` as explicit visibility requirements.
This does not grant permissions or replace server enforcement.

## hidden

- Set `hidden: true` to suppress an item regardless of capability ownership.
- Hidden nodes are removed recursively; if a persona or group ends up with no visible children it disappears from the tree, keeping the UI clean.

## Local override

- Set `NEXT_PUBLIC_MENU_SHOW_ALL=1` (or `true`/`yes`) in `.env.local` to bypass filtering during development. Production runtime ignores this flag.

## Testing guidance

- Unit tests cover the capability builder and the filtering walk; add fixture updates when new meta fields are introduced.
- Snapshot tiny persona trees whenever you tweak the filter so we keep regressions obvious.

## Category counts

Migration 084 adds `menu.cardattack.categories` beneath the existing Cardattack
parent at `/cardattack/categories`, mirroring Clans menu grants. Fallback navigation
uses the same destination; desktop, drawer, command menu and breadcrumbs consume
the shared menu data. Manual SQL changes follow the existing five-minute menu
cache/revalidation behavior. See [category setup](card-category-counts.md).

## Public menu coverage

Migration 094 adds Chronicle tags, five persona release logs, Cardattack Local
Card Shops/USPS, Uncle Jimmy volleyball and four review directories, plus Traffic
statistics and Flowers beneath their existing persona roots. It removes only the
menu gates on eight public browse links: Cardattack Homies/Clans/Categories,
The Abbott Crates/Homies/Clans and Uncle Jimmy Fam/Squads. Server mutation
permissions and `/mark2/admin` remain unchanged.

The [reviewed SQL and DataGrip handoff](public-menu-coverage.md) owns exact routes,
orders, hashes, preservation checks and development-first execution. It retains
custom labels and the curated `/unclejimmy/squad` page separately from Squads.
Dedicated account/search/home controls, detail URLs, diagnostics, redirect aliases
and stale fallback destinations are intentionally excluded. Menu caches keep
their existing 300-second revalidation behavior; applying SQL is not an immediate
refresh of every rendered menu.

## Mobile and protected discovery

The header uses the same filtered tree as command search and the persona
directories. Chronicles opens the published Shaolin landing directly. Its
remaining links, including tags, appear beside the five topic choices in
Explore. Account controls stay separate. On phones use All topics to reach
them from a detail view.

### Explore grouping and maintenance

[Explore](../lib/menu/explore.ts) groups existing links under Trading cards
(cardattack), Music (theabbott), Family, hobbies & reviews (unclejimmy),
Plans & prototypes (mark2) and About the site (tullyelly), in that order.
Collection, Trading and Places divide the card links. Family, Hobbies and
Reviews divide Uncle Jimmy's. The original labels and hints distinguish
players from artists and teams from music groups.

Publish an application beneath its existing owner through the usual reviewed
menu process. Unknown links appear in that topic's Explore group automatically.
For a more specific grouping adjust groupFor and extend the
[discovery fixture](../vitest/menu.discovery.test.tsx). Keep source order
within groups. Empty groups disappear. Neither a missing landing nor an
unavailable child can be restored from the vocabulary.

On open, compare the current path with allowed internal links, ignoring
query, fragment and trailing slash. Exact links alone get the current-page
marker. A detail uses the longest matching directory at a segment boundary.
Persona roots, /stats and /credits match exactly. Home, Search and unknown
paths start with no selection. The two layouts share the CommandMenu opener.
MobileHeader uses one nav-mobile-search button (WU-1564)
and the shared search provider. Keep the drawer free of search inputs.

[Desktop](evidence/wu-1580/explore-1440.png) and
[phone](evidence/wu-1580/explore-390.png) show the signed-out Chromium
fixture on the Giannis profile. To review, start at home, choose Trading cards
and Homies, then open Giannis and reopen Explore. Choose Clans, go Back,
then compare Music and Homies. Find restaurant reviews under Family, hobbies
& reviews. Return to the topics for Chronicle tags. Try Escape and Ctrl or
Command + K from inside Explore.

Analytics administration lives in the request-scoped Admin layout, behind
`admin.app.view`, owner session identity and strict `admin.analytics.manage`.
There is no global Analytics menu row or shared cached owner decision. The Admin
landing retains its additional membership-management boundary.

The [095 handoff](admin-menu-discovery.md) owns application-before-metadata order,
exact SQL/hashes, development-first validation, fresh production preflight and
manual ledger handling. Fallback data matches the public inventory and removes
stale internal aliases; runtime database navigation remains authoritative. Account,
home and search controls, diagnostics, redirects and entity details stay outside
persona-menu coverage.

## Lowercase menu labels

Migration 096 lowercases published, non-hidden database menu labels, including
capability-gated destinations. It preserves custom wording, routes, ordering,
requirements and all unrelated fields; suppressed content stays unchanged.
See the [096 DataGrip and ledger handoff](lowercase-menu-labels.md) for exact
files/hashes, preservation checks and development-first manual execution.
Future authored database menu labels should be lowercase. Applied migration
files remain immutable; 096 supersedes earlier title-case label expectations.

## Persona application discovery; WU-1298

The five persona landing pages use `PersonaLandingIntro` and
`PersonaApplications`. They reuse `getRootRequestData` and the same already
permission-filtered `menu.tree` as global navigation. React request caching avoids
another root data lookup; no user/session decision is put into a shared cache.
The component uses the existing `flattenLinks` traversal, preserves database
labels/order and external targets, omits the current landing link and deduplicates
identical destinations. An empty authorized menu renders no application section.
It never substitutes a hardcoded public or administrative fallback.

The route audit found existing coverage in 094/095 and the matching fallback:
Cardattack Homies, Clans, Categories, Set Collector, Trades, Trade Partners, Hall
of Fame, LCS and USPS; Theabbott Crates, Homies, Clans and curated music pages;
Unclejimmy Fam, Squads, the legacy squad, volleyball, Bricks and review directories;
Shaolin Chronicles/tags; Mark2 Scrolls; and all five release logs. Entity details
and compatibility aliases remain reachable through their directories rather than
becoming top-level menu entries. Home persona cards, menu breadcrumbs, mobile
drill-down and command/site search continue using their existing contracts.

No menu SQL is required by this facelift. This is a code/fixture coverage audit,
not evidence that an earlier migration was applied to either connected database.
Existing SQL application ownership, cache timing and server authorization remain
unchanged. The shared stylesheet is unchanged. Desktop menu dismissal preserves focus
when a visitor has already moved to another control or opened command search;
the closing animation must not steal focus back to the old menu trigger.

## Destination descriptions and everyday search

Maintain short hints and synonyms in [destination-copy.ts](../lib/menu/destination-copy.ts).
Use an existing internal path and check the page introduction. Explain the
destination in a few words when the name alone leaves room for doubt. For
example, Homies means players in cardattack and music artists in theabbott.
Skip hints for self-explanatory labels. Add synonyms for common queries that
the label, hint and existing keywords miss.

Look up copy only while rendering an existing link or persona. Never enumerate
the vocabulary to build navigation or decide access. The homepage keeps its
existing five links. Menu surfaces use the filtered tree. The visible hint
is also the control's accessible description. The label stays its name.
Both searches use `flattenLinks`, which retains authored keywords and adds
the hint and synonyms for internal links. Check both searches against the
signed-out and restricted fixtures in `vitest/menu.discovery.test.tsx`.
The phone header, desktop header and keyboard shortcut open one command menu.
It ranks up to six current menu destinations immediately. Cached recent links
must still occur in that menu or match a currently published Chronicle.
The server supplies fresh Chronicle titles for up to eight recent paths.
After 180 ms a private, uncached POST supplies verified identities, records,
releases and Chronicles. The merged list keeps at most six distinct rows.
Profile and tagged stories are sibling options in one row. Only authorized
destinations appear. Local results remain available during errors.
Changing the text or closing cancels pending work. Enter submits the entire
query until an arrow selects a destination. Search events omit query text
and suggestion titles. See [Search the dojo](search.md) for evidence.

## People and groups in submitted searches

Choosing See all results or visiting `/search?q=Giannis` uses the same
server search. Direct identities and ordinary results share pages of 15.
Exact public names lead, followed by exact tags, reviewed aliases and published
nicknames. Prefixes require three characters. Names and canonical slugs settle
ties. Membership and collecting reasons never supply search names.

The filtered menu must contain the subject's directory. The tag snapshot must
confirm the kind, role and clickability. Profiles require an exact local route.
CardAttack checks matching ranking rows in one batch. The archive requires
Chronicle tags access and at least one published post. Repeated tags and aliases
in one post count once. Missing archive access hides the count. A verified zero
has no link. If profile validation fails, an eligible archive can still appear.
Missing metadata leaves ordinary results available. Direct destinations are
removed from ordinary results before counting and paging.

### Acceptance walkthrough

1. Signed out, submit Giannis from command search. Compare the CardAttack player
   and Uncle Jimmy squad. Try Greek Freak, freak and Giannis Lovefest separately.
2. Tab to Profile and press Enter. Go Back, open the tagged Chronicles and
   compare the count. Repeat with touch and use Back and Forward.
3. Check lebron-james and king-james for one canonical person. Try music artists,
   doom vomitspit, an unknown term and Clear search.
4. With restricted navigation, check that a missing directory supplies no
   direct match. Use the search Jest fixtures for metadata failure and stale links.

[Desktop](evidence/wu-1496/desktop.png) and [phone](evidence/wu-1496/phone.png)
show the server-rendered search page with site CSS, local published Chronicles
and two controlled public identities. Chromium exercised native links and
history against intercepted destinations. Live navigation remains a preview check.

## Favorites and recent destinations

Explore starts with the same five topics on a new device. Use the pin beside a
public page to save it without leaving Explore. On a phone, use All topics
to reach favorites from inside a topic. The first three pins stay in the order
chosen. Unpin one to make room. Your choices stay in this browser profile,
including across account changes. Anyone sharing this profile can see them.

Explore and Search read the existing eight-entry history (`te_cmdk_recent_v1`).
Explore shows the first three distinct eligible pages after excluding the
current page and favorites. The existing visit tracker and command selections
update history. Clear in Explore clears that shared history only. Later visits
can populate it again. Use browser Back and Forward for filters and position.

The versioned `te_explore_pins_v1` list stores only canonical public menu paths.
Both lists use the current server-filtered menu for labels and exclude gated,
external and admin links. Only recent Chronicles may also resolve through
the published-story check. A missing link can mean a menu change, an unpublished
story or a failed check. Reopen Explore after refreshing the page. If changes
do not persist, check browser storage permissions or private browsing settings.
Other tabs in the same profile observe storage changes. Clearing browser site
data removes both lists and can also sign you out.

## Evaluating Explore with fixtures

Use `npm run test:components -- vitest/nav.analytics.test.tsx` with the injected
recorder and the opt-in flag enabled only inside the test. Explore emits only surface, state and a coarse selection type to that
recorder. It bypasses global analytics stubs and providers. No path, title,
query, account, history or profile identifier belongs in these events.
Command search measurement is separate.

Count one open when the overlay becomes visible. Divide selections, handoffs
to Search and dismissals without selection by opens on each surface. A click
or Enter activation counts once. Exclude modified clicks, same-route no-ops,
topic switches and pin controls from selections. A close without selection
or Search counts as dismissal. Report incomplete runs separately. A selection
does not establish arrival. Verify the resulting URL and page content in the
fixture. Pageviews alone cannot establish a successful menu journey.

For each layout repeat the same task with empty storage and with a saved
favorite. Count deliberate activations from the closed menu to arrival,
including wrong topics, backtracks and any search handoff. Compare the same
starting route across versions. Keep topic order and placement stable unless
repeatable evidence shows an improvement. These scripted checks cannot
estimate visitor preferences or real-world completion rates.

## Discovery in Explore

**What’s new** labels each topic’s existing Releases link. The server derives
one date and title per supported log using the same published sections and
tie-breaking rules as the release page. It shares only the public summaries
and decorates the current viewer’s permitted links. No full Chronicle body
crosses this boundary. Opening a topic makes no request for discovery data.
Without a summary, Releases still works. Without a log, no entry appears.
Shaolin Scrolls remains the release schedule.

On player profiles, Clans explains how to browse by team. On artist profiles,
The Crates explains how to browse by album. These are directory suggestions,
not claims about a particular player or artist. The explanation replaces the
ordinary hint only when both directories are available and the target is absent
from favorites and visible recents. The original link stays in its group.

### Controlled comparison

Run `npm run test:navigation -- --project facelift -g 'Explore journey|shortcuts|Discover more'`.
Count activations including opening Explore. Exclude scrolling and browser Back.
These are direct paths on both layouts from the same starting state.

| Task                                         | Phase 1 | Phase 2 | Phase 3 |
| -------------------------------------------- | ------: | ------: | ------: |
| Home to Trading cards releases               |       3 |       3 |       3 |
| Player profile to teams                      |       2 |       2 |       2 |
| Artist profile to albums                     |       2 |       2 |       2 |
| Home to Set Collector, pinned when supported |       3 |       2 |       2 |

The scripted paths take zero wrong turns by construction. The phone and
desktop checks cover keyboard or emulated touch, Back, Search and narrow
reflow. The release fixture checks that opening and drilling down need no
network request. This is a responsiveness guard, not a latency benchmark.
There is no traffic sample or evidence that unfamiliar readers make fewer
mistakes. Keep the current order and inline hints. A separate recommendations
panel would repeat links without saving an activation on these paths.

Compare [Phase 1](evidence/wu-1580/explore-390.png) and
[Phase 2](evidence/wu-1581/phone.png) with the release log on
[phone](evidence/wu-1582/release-phone.png) and
[desktop](evidence/wu-1582/release-desktop.png), and the album suggestion on
[phone](evidence/wu-1582/artist-phone.png) and
[desktop](evidence/wu-1582/artist-desktop.png).

For owner review, open Trading cards, follow Releases and go Back. Check
Shaolin Scrolls under Plans & prototypes. Open Explore from a player and
then an artist, pin The Crates, reopen and confirm the extra explanation
is gone. Hand off to Search and check that only one overlay remains.
