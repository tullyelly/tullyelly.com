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
