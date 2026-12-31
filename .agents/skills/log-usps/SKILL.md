---
name: log-usps
description: Prepare an explicit USPS stop with optional service assessments and confirmed trade associations, or draft its Chronicle separately.
---

Use [experience capture](../experience-capture/SKILL.md). Resolve the exact office UUID, public city slug, state, Chicago date and next stop from authorized current records. Appleton and Appleton SDC are separate offices. Ask for the branch when ambiguous. Reserve one stable request UUID per confirmed trip, including a genuine repeat.

For “Log one trip to the post office for two outgoing trades. Quick service”, prepare one [experience.postal.save.v1](../../../scripts/automation/postal.ts) input. Use positive service. Never guess the wait, convenience, return verdict or score. Associate only explicitly confirmed trades resolved to both public text IDs and trade subject UUIDs. Leave unresolved links out, report them separately and never invent a shipment or receipt. A package count does not identify a trade. Do not record addresses, tracking numbers, private correspondence, notes or raw prompts.

This operation is disabled pending WU-1638 enrollment. Report unsaved until then. No generic SQL or other writer fallback. Once approved, require verified readback and reconcile lost replies by request ID. Use the [authoring workflow](../../../docs/experience-capture.md) separately with publication consent. Only the public office slug, stable event ID and optional original visit date belong in generated routing. Never attach a trade selector to a USPS section. Later stories reuse the original event.

## Grouped writer hold

Use the [grouped pilot procedure](../../../docs/experience-rehearsal.md) for “show writer health”, “prepare renewals due within 30 days” and “disable LCS”. Keep standalone LCS enrollment paused. LCS and USPS share one Experiences enrollment per environment with separate approvals. Both remain disabled and unsaved. Never request standalone credentials. Preserve installed Bricks and CardAttack access.
