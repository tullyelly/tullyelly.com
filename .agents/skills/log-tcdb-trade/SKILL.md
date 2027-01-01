---
name: log-tcdb-trade
description: Explicit TCDb trade facts and later processing, for example Finish sorting trade 899599 today.
---

Use [experience capture](../experience-capture/SKILL.md). Resolve only explicit requests from authorized current facts. Keep lookups, stories and previews read-only. Ask one question for an ambiguous match.

Resolve the public trade number as text, exact partner ID and subject. Require the next stop on the Chicago day. Keep sent, received and archived distinct. Record sorting, finished or discovery without changing shipment counts. Link another trade only by confirmed subject. Never assign a source from a mention. Draft with the public tcdbTradeId and saved experienceId.

Prepare one `card.trade.save.v1` envelope per action using [the typed adapter](../../../scripts/automation/trade.ts). Keep the action UUID as requestId across retries. The adapter is disabled pending protected enrollment. Report unsaved. Never invoke SQL, a different writer or an admin fallback. After activation require independent verified readback, reconcile conflicts before retry and return the saved ID. Only draft separately on request through [the authoring workflow](../../../docs/experience-capture.md). Never infer permission to publish.
