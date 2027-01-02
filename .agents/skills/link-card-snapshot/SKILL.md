---
name: link-card-snapshot
description: Explicit acquisition links, for example Associate five Giannis cards with the shop visit and three with the received trade.
---

Use [experience capture](../experience-capture/SKILL.md). Resolve only explicit requests from authorized current facts. Keep lookups, stories and previews read-only. Ask one question for an ambiguous match.

Verify the family, snapshot and owner IDs, exact measurement date, balance, existing link count and lot key. Use the recorded gift, private purchase or online order date for a new external source. Reuse its returned lot ID later. Omit unknown quantities and unconfirmed sorting dates. Submit one confirmed source at a time. Refresh link count before the next association. A duplicate or changed allocation requires reconciliation. Never remeasure. Generate MDX separately with generate-snapshots.

Prepare one `card.link.save.v1` envelope per action using [the typed adapter](../../../scripts/automation/snapshot-link.ts). Keep the action UUID as requestId across retries. The adapter is disabled pending protected enrollment. Report unsaved. Never invoke SQL, a different writer or an admin fallback. After activation require independent verified readback, reconcile conflicts before retry and return the saved ID. Only draft separately on request through [the authoring workflow](../../../docs/experience-capture.md). Never infer permission to publish.
