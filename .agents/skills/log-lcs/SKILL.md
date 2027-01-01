---
name: log-lcs
description: Explicit card shop or retail visits, for example Log Three Stars yesterday.
---

Use [experience capture](../experience-capture/SKILL.md). Resolve only explicit requests from authorized current facts. Keep lookups, stories and previews read-only. Ask one question for an ambiguous match.

Match one shop UUID including city and state. Confirm hobby or retail. Resolve Chicago day and next stop from saved events. A later story reuses the visit. A same-day repeat requires explicit intent. Save an acquisition only for a confirmed purchase or haul. Omit unknowns. Map excellent, average and disappointing to positive, neutral and negative per named category. Keep price, inventory, return recommendation and personal score separate. Draft with canonical lcs, original lcsDate and saved experienceId.

Prepare one `card.lcs.save.v1` envelope per action using [the typed adapter](../../../scripts/automation/shop.ts). Keep the action UUID as requestId across retries. The adapter is disabled pending protected enrollment. Report unsaved. Never invoke SQL, a different writer or an admin fallback. After activation require independent verified readback, reconcile conflicts before retry and return the saved ID. Only draft separately on request through [the authoring workflow](../../../docs/experience-capture.md). Never infer permission to publish.

## Grouped writer hold

Use the [grouped pilot procedure](../../../docs/experience-rehearsal.md) for “show writer health”, “prepare renewals due within 30 days” and “disable LCS”. Keep standalone LCS enrollment paused. LCS and USPS share one Experiences enrollment per environment with separate approvals. Both remain disabled and unsaved. Never request standalone credentials. Preserve installed Bricks and CardAttack access.
