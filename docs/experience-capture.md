# Conversational activity workflow

Cipher interprets speech already transcribed by the client. No microphone, transcript store or model service is involved. The shared [skill](../.agents/skills/experience-capture/SKILL.md) resolves actions through [the versioned contract](../lib/experiences/capture.ts). Only the fixture is available for new-operation tests. Existing Bricks and membership authority stays separate.

## Collection skill template

Register exactly one collection code from the contract. Provide an isolated operation profile and strict typed detail schema. Document the trigger, required identity and date, optional facts, missing-fact question, duplicate rule, approved roles, privacy, receipt, independent read, correction, authoring example and conformance tests. Include this skill in the index only after validating it. Names below describe planned capabilities.

| Code         | Example                                   | Detail required by the collection       |
| ------------ | ----------------------------------------- | --------------------------------------- |
| lcs          | Log Three Stars yesterday                 | location and distinct stop              |
| trade        | Log T42 sent today                        | partner for new trade and explicit side |
| sets         | Log S at 81 today                         | integer balance within capacity         |
| table-schema | Log lunch at Draft today, Sam gave it 7.5 | location and guest identity if scored   |
| golden-age   | Log a second stop at Originals today      | location and second-stop intent         |
| usps         | Log the Main Street office today          | exact branch, omit mailing details      |
| save-point   | Append progress to run two                | verified session or new play day        |
| bricks       | Log bags 3 and 4 today                    | kit and unique day through log-bricks   |
| crates       | Log another listen to album A today       | recording, never assume ownership       |

An action has version 1, unique actionId UUID, collection and explicit intent. Use log for a new record, append for continuing a known record and correct for a reviewed replacement. Append and correct require event and expectedRevision. Use lookup for questions, preview for hypothetical text and mdx for later drafting. Supply only confirmed subject, location, date, separate-stop flag and attributed opinions. Resolve relative dates once when preparing the request. Keep a per-request map from the original stop to its UUID in the trusted client until settled. Retry with the exact resolved payload. Another identical visit gets another UUID. Never persist the prompt.

For “Log Three Stars and Great Lakes yesterday, then draft the first stop”, resolve two log actions with separate IDs and one read action. A partial reply reports each successful receipt separately. A missing receipt requires independent lookup before retry. “Didn't like parking” is negative when attributed. No parking statement means no answer. “I went there” is narrative. “Don't save, just show me” is a preview. Resolve nicknames from the authorized catalog. Do not fuzzy-match similar people or street addresses.

## Private chooser

Use the [read-only projection](../db/diagnostics/experience-chooser.sql) only under existing authorization. Keep results private. Use chooseSaved from the [authoring helper](../scripts/experience-authoring.mjs) with id, collection, on, name and state filters. Return to the original rows by ID before drafting. Fetch the current revision from the applicable operation receipt, plus measuredOn for a set. Never assume revision one from a legacy row. If revision, public consent, verified status or authority is unavailable, withhold the draft and report why. The chooser is independent of any write capability.

## Adopting the reader

On a dynamic server route, call [readExperiences](../lib/experiences/reader.ts) with the existing request permission check and one authorized batch loader. It denies builds and failed checks before loading. Restrict the source by collection and permitted scope before mapping. Include withdrawal heads, stable assertion IDs, explicit guest consent and UTC revision timestamps. Pass original score strings. Use full-post ordinals from verified published revisions only. The projection drops extra fields. Never send raw results, permission state or notes to the client.

Use [ExperienceOverview](../components/experiences/ExperienceOverview.tsx) with a complete single-collection summary and one appropriate metric. Retain the persona shell and route. Use [ExperienceDirectory](../components/experiences/ExperienceDirectory.tsx) for bounded client result sets with public summary rows, location disambiguation, search, sort, story filter and return state. For large collections compute summaries and paging in the owning query before adoption. Do not load every subject's full timeline to produce a list.

[ExperienceDetail](../components/experiences/ExperienceDetail.tsx) receives one projected record. Supply public typed detail, gallery and chart slots from the collection. Count a post once across multiple passages. Use an unverified ordinal only to locate the whole published post. A missing score stays missing even when an older criterion remains visible with its own date. Undated historical scores have no reviewer attribution. Do not compare guest ratings across subjects.

Run the offline browser fixture with `node tests/experience-browser.mjs` and an installed Playwright Chromium, optionally pointing EXPERIENCE_CHROMIUM to a local executable. It intercepts all pages and substitutes plain anchors for framework navigation. It checks keyboard navigation, return focus, overflow and automated accessibility at 320, 390 and 1440 pixels. Real route integration, screen reader listening and collection-specific permissions remain adoption checks.

## Table Schema preparation under WU-1655

After verifying 117 on both targets, use the [manual procedure](manual-migrations.md) for [118](../db/migrations/118_xp_meal_save_v1.sql) and only after success its [ledger](../db/operations/118_record_applied.sql). Expect five criteria, empty diner, photo and receipt tables and an owner-only invoker function. No automatic conversion of historical reviews into meals. Keep the [skill](../.agents/skills/log-table-schema/SKILL.md) disabled until independent protected operation approval and enrollment in WU-1638.

The December 30 read-only comparison found three restaurant identities and zero meal events on each branch. Match published restaurant tokens using the checked-in MDX alias data from 113. Colossal Cafe (1) retains 7.7, Draft Gastropub (2) retains 7.4 and Great Harvest Bread Company (10) retains 8.9. Keep canonical keys for database lookups and existing numeric paths for published links. Validate future aliases against the MDX namespace in both targets before updating the crosswalk. Never use review_subject IDs for this mapping.

For reader adoption pass one complete row per authorized meal to [mealHistory](../lib/experiences/meals.ts) after applying guest consent and latest revisions. Exclude unscored diners from averages. Keep actual visit dates independent of later stories, photo additions and review counts. Live application writes, amendments, reader cutover, policy enrollment and deployment remain unverified. The existing application remains authoritative.

## Golden Age preparation under WU-1656

With 118 verified, use the [manual procedure](manual-migrations.md) for [119](../db/migrations/119_xp_antique_save_v1.sql) followed only on success by its [ledger](../db/operations/119_record_applied.sql). Expect four criteria, empty booth, link and receipt tables, and an owner-only invoker function. No writer activation. Both targets had three dealers and zero recorded shopping visits and finds on December 30. Retain ORIGINALS Mall of Antiques 7.2, Half Price Books 8.7 and Antique Up 8.2 as historical scores. The ORIGINALS review is section 2 of self-care.

The [skill](../.agents/skills/log-golden-age/SKILL.md) keeps one stop per event. A find is identified by the original event and its line number. Reuse those keys across gallery and collection links. Preserve unknown acquisition status when the user describes a discovery. The [reader adapter](../lib/experiences/antique.ts) expects one authorized head per visit with pregrouped finds and independently approved visibility. Keep prices and private references out of public summaries. Existing pages remain authoritative until coordinated reader adoption. Live saves, concurrency, independent role enrollment and public cutover remain unverified.
