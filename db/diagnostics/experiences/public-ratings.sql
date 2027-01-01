-- Only structured ratings. Resolve the latest revision before testing eligibility.
SELECT s.kind, s.canonical, e.occurred_on, e.stop, v.effective_on, v.score, v.verdict
FROM dojo.xp_opinion o
JOIN dojo.xp_subject s ON s.id=o.subject
JOIN dojo.xp_reviewer r ON r.id=o.reviewer
LEFT JOIN dojo.xp_event e ON e.id=o.event AND e.subject=s.id
JOIN LATERAL (
 SELECT effective_on, score, verdict, public, withdrawn
 FROM dojo.xp_revision WHERE opinion=o.id ORDER BY revision DESC LIMIT 1
) v ON true
WHERE s.public AND s.retired_at IS NULL AND v.public AND NOT v.withdrawn
 AND (o.event IS NULL OR (e.public AND e.withdrawn_at IS NULL))
 AND (r.identity_kind='owner' OR (r.identity_kind='guest' AND r.consent))
 AND (v.score IS NOT NULL OR v.verdict IS NOT NULL);
