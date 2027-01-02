---
name: log-golden-age
description: Prepare an explicit antique shop visit, record booth finds or attach later work to a saved find.
---

Follow [experience capture](../experience-capture/SKILL.md). Use current authorized shop identity, location, Chicago date and next stop. Ask about the location if ambiguous. Preserve the stable request UUID until settled. A second booth remains part of the same visit. Only an explicitly separate return gets a new stop.

For “Log Antique Up yesterday. Great digging, no purchase. I’d go back”, prepare [experience.antique.save.v1](../../../scripts/automation/antique.ts) with action `visit`, subject UUID, on, stop, purchased false, positive digging and positive verdict. Omit missing scores. Use booths alone when no item is named. For each find, preserve its title, booth, optional specialty, condition, issue and quoted price with confirmed currency. A price alone never establishes acquisition.

For “Attach that photo to the second find”, independently verify the original visit UUID, subject and one-based find line. Prepare `link` with that visit, subject, line, follow-up date and either one reviewed gallery path or one confirmed related event UUID. Never recreate a visit or purchase. If the line or target is ambiguous, ask which one.

Disabled until independent protected enrollment in WU-1638. Report unsaved until then. No SQL or alternate runner. After activation require verified readback before reporting success and reconcile lost replies with the original request. For later MDX use [the authoring workflow](../../../docs/experience-capture.md) with the original event date, canonical Golden Age slug and publication permission. A draft never authorizes a save.
