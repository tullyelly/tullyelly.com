---
name: log-table-schema
description: Prepare an explicit restaurant meal or a separate later Chronicle draft, keeping diner opinions distinct.
---

Use [shared capture](../experience-capture/SKILL.md). Resolve the exact restaurant and location, confirmed Chicago meal date and next stop from authorized records. Ask for the location if ambiguous. Use the verified subject UUID. Resolve historic numeric MDX aliases through the [reviewed crosswalk](../../../lib/experiences/restaurant-aliases.json). Never use a numeric token as an internal ID.

For “Log dinner at Draft Gastropub yesterday. I gave it 7 and nikkigirl 7.5. Great service, fair value”, prepare one [meal envelope](../../../scripts/automation/meal.ts) with operation `experience.meal.save.v1`, stable requestId and one input. Attribute each score to its diner. Use positive service and neutral value only for the speaker when clear. Distinguish cuisine style from cuisine quality. Omit unmentioned facts. An unrated breakfast needs only subject, on and stop. Two confirmed meals need separate stops and request IDs.

Use the owner identity for James and the verified guest reviewer UUID for each other diner. A newly confirmed guest gets a fresh UUID and newLabel. No guessed Homie links or assumed publication consent. Include only authorized existing image paths. Later corrections, photos and posts must reuse the event, never create a second meal.

Disabled pending WU-1638. Report unsaved while the named capability is unavailable. No SQL or other writer fallback. After activation return only independently verified IDs and reconcile lost replies with the same request. For an explicit later draft, use [the authoring workflow](../../../docs/experience-capture.md) with the original event and canonical restaurant key. Require independent publication permission. Preserve existing Chronicle URLs and source ordinals.
