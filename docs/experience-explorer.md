# WU-1661 | Discovery review

Open Search the dojo, then Explore experiences. The opt-in URL is `/search?view=experiences`. Existing searches retain their normal ranking and canonical metadata. The new mode uses the request's existing public search loaders, their visibility and partial-result rules and one published passage index. No new database permission or build-time query. Each source retains its 2,000-record cap and reports truncation. The page shows 20 matches at a time. The count is matching directory records or appearances, never a visit total.

Use a subject or location and an inclusive date interval. The interval accepts a record's latest date or any linked publication date. An unknown date alone cannot qualify. Reference counts can include unrated mentions. Direct jumps use full-post section ordinals or fall back to the post. Search for a named person or group on the original search page to follow contextual connections.

## Owner walkthrough

Try each row on a phone and desktop. Bookmark filtered results, reload, use Tab and Enter, open a story, then use Back. Confirm the filter state, focus, branding, entity identity and section. Also test no results and partial availability.

| Type             | Verify                                                                |
| ---------------- | --------------------------------------------------------------------- |
| Card shop        | City and state, latest visit, two sections on a single visit          |
| Trade            | Public trade number, partner and direction on detail                  |
| Card set         | Set slug and progress, unknown counts stay unknown                    |
| Restaurant       | Historical numeric alias, correct restaurant and Chronicle            |
| Antique shop     | Distinct shop and story even without a purchase                       |
| Post office      | Office slug and local city, multiple stops on detail                  |
| Game             | Seven GTA VI posts with two sections in skyfall, no invented playtime |
| LEGO set         | Public set number, build date independent of later publication        |
| Music appearance | Chronicle appearance, no inferred listen or purchase                  |

## Evidence on December 30, 2026

[Browser fixture](../tests/explorer-browser.mjs) exercised the actual explorer with 1,320 synthetic rows and mocked catalog, page chrome and navigation. All nine selections, keyboard submit, reload, overflow and automated WCAG checks passed in Chromium at 320, 390 and 1440 px. One intercepted document load at each width took 137.3, 68.9 and 56.7 ms respectively. These are fixture timings only. No server was started.

[Applied baseline](../db/diagnostics/experiences/applied.json) and [new plans](../db/diagnostics/experiences/explorer-plans.json) use the same three read-only SQL statements. Single execution times in ms exclude planning and network.

| Query                   | Dev earlier | Dev now | Prod earlier | Prod now |
| ----------------------- | ----------: | ------: | -----------: | -------: |
| Latest card shop events |       0.287 |   0.335 |        0.309 |    0.324 |
| Historical scores       |       0.084 |   0.076 |        0.076 |    0.072 |
| Set snapshots           |       0.929 |   0.912 |        0.910 |    0.868 |

Development shop time rose by about 17% in the single sample. Repeat controlled measurements before judging the 10% regression threshold. These plans do not establish the full search query budget.

## Acceptance remains open

Both databases have zero public imported subjects, events and revisions. The current search route supplies public catalog data only. The shared projection and filter tests cover dated reviews after withdrawal and consent filtering. Reviewer, criterion, verdict and minimum rating controls stay hidden until an approved published detail loader is connected. All active review predicates must match one observation. Never turn undated legacy scores into dated reviews. No cross-domain ranking.

Before switch, verify approved attribution, agreement, private withdrawals and historical corrections with James. Complete full-site Back and focus proof, contextual links on detail pages, statement counts, load percentiles, cache invalidation and parity for charts, statistics, feeds and Shaolin activity. Existing consumers retain current authority pending integrated acceptance. No cutover or retirement is implied.
