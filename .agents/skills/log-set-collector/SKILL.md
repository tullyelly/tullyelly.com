---
name: log-set-collector
description: Explicit Set Collector updates, for example Add two cards to my set today.
---

Use [experience capture](../experience-capture/SKILL.md). Resolve only explicit requests from authorized current facts. Keep lookups, stories and previews read-only. Ask one question for an ambiguous match.

Resolve the canonical slug and UUID including edition and variant. Confirm capacity, the latest snapshot ID and owned balance at or before the measurement date, and next stop. Use null for both absent starting fields and require an absolute count then. Distinguish increments from replacements. Require the correction reason for a same-day replacement. Keep existing trade IDs. Link only explicit source quantities via the separate snapshot action. Draft separately using measuredOn and the set slug.

Prepare one `card.sets.save.v1` envelope per action using [the typed adapter](../../../scripts/automation/set-progress.ts). Keep the action UUID as requestId across retries. The adapter is disabled pending protected enrollment. Report unsaved. Never invoke SQL, a different writer or an admin fallback. After activation require independent verified readback, reconcile conflicts before retry and return the saved ID. Only draft separately on request through [the authoring workflow](../../../docs/experience-capture.md). Never infer permission to publish.
