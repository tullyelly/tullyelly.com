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

## USPS preparation under WU-1657

After 119, use the [manual procedure](manual-migrations.md) for [120](../db/migrations/120_xp_postal_save_v1.sql), then its [ledger](../db/operations/120_record_applied.sql) only after success. Expect three criteria, empty receipt and association tables, a reverse trade index and one private invoker function. Existing visits and trade milestones stay unchanged. Both targets had 12 Wisconsin visits on December 30, 2026. Menasha and Appleton SDC each had five and Appleton had two. The 208 trades had 300 milestones.

The [USPS skill](../.agents/skills/log-usps/SKILL.md) checks a subject, state and public slug together. Every linked trade requires the original subject and public ID. Several trades can belong to one visit. Linking records no package status. Roll back a stale association together with its pending stop and reconcile receipt state before retrying. Never store correspondence in the operation or copy private_reference to a public result.

For later publication, uspsDate selects the visit day while the post keeps its publication date and original full-post ordinal. Historical sections without uspsDate retain post-day matching. For cutover use [postalHistory](../lib/experiences/postal.ts) with one authorized record per event, pregrouping published links by stable ID. Same-day repeats remain distinct. Expose only the projected visit and reviewed story metadata. The existing public office pages still use the legacy visit-day source until WU-1638. Independent protected enrollment, live write tests, reader cutover and release approval are outstanding.

## Save Point (WU-1658)

On December 30, 2026 both Neon targets recorded the repository checksum for 120. Read-only checks found 12 postal visits, 300 trade milestones and no new postal receipts or links. Both had three games, zero play sessions and zero runs. Preserve seven unrated GTA VI database references (eight authored sections across seven posts because skyfall has two), one unrated Minecraft reference and one rated Mewgenics reference credited to bonnibel in call-a-save-point. The example inside the post is not another review.

James runs [121](../db/migrations/121_xp_play_save_v1.sql) in development, then [its ledger](../db/operations/121_record_applied.sql) only after success. Stop on failure. Repeat in approved production after development validation. Expect five criteria, an empty receipt table, no inferred sessions or runs and an owner-only invoker. No credential, runtime grant or writer activation is included.

[log-save-point](../.agents/skills/log-save-point/SKILL.md) uses [playCapture](../scripts/automation/play.ts). In WU-1638 verify an unrated session with unknown minutes, a same-day repeat with a new request and incremented stop, a return to the same run and an explicit new run. Verify a separate guest review creates no event. A changed review appends a revision to the same opinion. Replay must return the same ID, changed payload or stale revision must fail, and no action creates MDX. Verify independently before considering production activation.

For reader cutover group approved sessions by game and passage links by event UUID for [gameHistory](../lib/experiences/play.ts), then use readExperiences. Keep independent reviews in opinions, published mentions in stories and unverified historical dates unknown. Keep legacy guest credit on the existing feed. A game-only opinion has no event. Resolve it by opinion UUID and revision separately from the event chooser before drafting. Never manufacture a session to link a post. Existing routes stay unchanged.

## Bricks (WU-1659)

On December 30, 2026 both targets matched the reviewed 121 checksum and CRLF routine digest, five criteria and zero play receipts, sessions or runs. All nine LEGO kits and eleven build days were present in each environment. All eleven matched legacy set, date and bags. The existing runtime role retained execute on the protected Bricks routine.

James runs [122](../db/migrations/122_xp_build_save_v1.sql) in development, then [its ledger](../db/operations/122_record_applied.sql) only on success. Stop on error. Repeat after development validation in approved production. Expect five criteria, no new build changes or receipts, unchanged historical days and an owner-only invoker. The old protected runner remains the sole active writer. Its receipts, credentials, installed bundle and policy stay in place.

The [candidate adapter](../scripts/automation/build-capture.ts) is development-only and unregistered. For WU-503 and WU-1408 use one confirmed LEGO number from packaging, never the number on the inner bag. A new kit needs an explicit new identity, verified name and unused UUID. A rating is optional in the candidate only. Store confirmed daily totals as text. Use replace with expectedBags and latest change revision (zero on imported days). A fresh request appends a change to the same day. Participants, themes and approved local image paths are additive. A supplied review is a separate dated observation. Do not infer a score or completion from a legacy header.

Before WU-1638 cutover reconcile any later legacy writes, preserve lookup by old request ID and reuse the protected runner's scoped authorization, audit, expiry and recovery controls. Never submit an old request to the candidate. Prove in development that a lost reply reuses the receipt even after a newer total, stale totals and changed retries fail, and an explicit additional bag updates one day. Exercise new unrated kits, revoked access, conflicting IDs and image input. Remote clients remain with WU-1408. No live write or enrollment proof is claimed.

For [buildHistory](../lib/experiences/build-history.ts) load each visible day once with its highest change revision and group published links by event UUID. No change means unknown status. The latest explicit status by build date wins, including a later resume. For deferred authoring verify the saved event and current revision, retain the LEGO number, and apply WU-1401 [authoring checks](authoring.md) including bricksDate only for a different publication day. Keep the current shelf, feed and public routes until reader parity is approved.

## Crates (WU-1660)

December 30, 2026 readback on both Neon targets matched 122's checksum and reviewed CRLF body, owner-only invoker and five Bricks criteria. Eleven build days remained with no new receipts or changes. Neither environment contained recording subjects in xp_recording, listens or an owned music shelf.

James runs [123](../db/migrations/123_xp_listen_save_v1.sql) in development and [its ledger](../db/operations/123_record_applied.sql) only after success. Stop on error. Repeat after development validation in approved production. Expect one production assessment criterion, an optional edition field, no new listens or receipts and an owner-only invoker. No active writer or shelf changes.

[log-crates](../.agents/skills/log-crates/SKILL.md) uses the unregistered [listen adapter](../scripts/automation/listen.ts). The canonical recording key identifies the subject. Preserve printed artist text and edition in xp_recording, optional Discogs release as discogs:<id>, and verified canonical credits in xp_subject_tag. Existing aliases remain lookup evidence. Never use a title alone to collapse distinct artists or editions. An explicit listen creates an event and xp_listen row. Store replay in the verdict, the user's own words in assessment and production as an optional criterion. A standalone opinion has a null event. Keep guest attribution and consent independent.

Use the [event chooser](../db/diagnostics/experience-chooser.sql) for sessions and the [standalone review chooser](../db/diagnostics/experience-review-chooser.sql) for Crates and Save Point reviews. Check the current revision and publication permission before drafting. A later theabbott section reuses the stable ID. [listeningHistory](../lib/experiences/listens.ts) supplies entries to the shared reader. Existing Crates aggregation continues to count authored music appearances only.

WU-826 and WU-1332 through WU-1334 own copy storage, canonical credit links, editing and shelf routes. Until actual copy IDs exist, leave associations absent. At integration use a foreign key to the real copy and expose only authorized explicit matches to linkedCopies. Two copies of one edition stay distinct. Never join the shelf to a listen by release number alone.

Under WU-1638 verify an unrated listen without a copy, another stop on the same date, an independent guest opinion, ambiguous title handling and two later passages. Expect one event per confirmed stop, no event for the standalone opinion and no MDX during save. Verify lost-response recovery, changed-payload rejection, stale stops, revoked permissions and independent readback in development before separately authorized production activation. Reader cutover and live write tests remain pending.

## Grouped writer hold

Use the [grouped pilot procedure](experience-rehearsal.md) for “show writer health”, “prepare renewals due within 30 days” and “disable LCS”. Keep standalone LCS enrollment paused. LCS and USPS share one Experiences enrollment per environment with separate approvals. Both remain disabled and unsaved. Never request standalone credentials. Preserve installed Bricks and CardAttack access.

## Public collection facts

After [146](experience-launch.md#146-public-defaults-wu-1663), new subjects, events and rating revisions default to public eligibility. Explicit false remains available. Public activity requires both an active public subject and its public nonwithdrawn event. Use the [rating projection](../db/diagnostics/experiences/public-ratings.sql) for numeric scores and verdicts. A private or withdrawn latest revision suppresses older scores. Guest consent is independent and revocable. Keep historical unattributed scores separate. Never expose reviewer identities, free text, private references, actor IDs, audit data or draft passages through this projection. Chronicle publication remains independent.
