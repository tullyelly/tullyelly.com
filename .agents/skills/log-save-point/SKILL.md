---
name: log-save-point
description: Record an explicitly requested play session or independent game review, or draft a later Save Point Chronicle from a verified record.
---

Follow [experience capture](../experience-capture/SKILL.md). The protected operation is disabled pending WU-1638. Report unsaved while disabled. Never use direct SQL or another writer.

Resolve the active game UUID and Chicago date. Ask about ambiguous editions, reviewers or runs. A mention alone is never a session. After activation use only `experience.play.save.v1` with a stable request UUID per confirmed action.

- For “another night of Minecraft with the family” use `session` and the verified next stop. Keep “family” as supplied. Omit unknown minutes, platform, progress, achievement and completion. Reuse an identified run UUID or supply newRun only for a confirmed new playthrough. Leave both absent when unknown.
- For `review` confirm the owner or explicit guest UUID and supply a score, verdict or any stated assessments. Never assign a guest opinion to the owner. New guests require a confirmed label and new UUID. A change replaces the review snapshot. Confirm retained fields, opinion UUID, expected revision and reason. A session and review require independent receipts.
- Save authorized facts immediately after activation. Reconcile uncertain replies by the same request and payload. Report verified event or opinion ID, date and any unresolved action. Never retry a conflict as a new request.

Draft only on a separate request using [the authoring workflow](../../../docs/experience-capture.md). Verify publication permission and guest credit. Keep the original date, canonical game key and stable record identity across stories. Omit private details.
