---
name: log-crates
description: Resolve a recording, log an explicitly requested listen or independent music review, or prepare a later Crates Chronicle.
---

Use [experience capture](../experience-capture/SKILL.md). The candidate operation is disabled pending WU-1638. Report unsaved until activated. No direct SQL, alternate writers or shelf writes.

1. Resolve the recording's active UUID and key from title, credited artist, existing aliases and any supplied edition. For ambiguous titles ask which artist or edition. Do not require a release number or a remote lookup. A new subject requires confirmed title, artist credit and a distinct key. Resolve explicit profile aliases to canonical tag IDs once. A group never implies its members.
2. Use the Chicago listening date and next stop for a confirmed listen. A repeat needs its own request ID. A review alone uses the review date and no stop. Record only factual context and the user's own assessment. “Liked the production, would play again” supports positive production and replay without a numeric score. Never infer a guest's identity, purchase, listen or music appearance.
3. After activation use only `experience.listen.save.v1`. Reconcile an uncertain reply by the original request ID and unchanged payload. Report verified event or opinion UUID and date. An incompatible replay or stale stop needs reconciliation. An unresolved copy never blocks a clear listen.
4. Save independently of MDX. Draft only when requested using the [authoring workflow](../../../docs/experience-capture.md), verified identity, consent and theabbott. Reuse the original record across stories. Do not add a music embed or copy claim from a listen.
