-- Owner-only standalone game and recording opinions. Never infer a session.
SELECT o.id, o.kind AS collection, s.canonical AS key,
       coalesce(s.display_name,s.canonical) AS name, v.effective_on AS "on",
       v.revision, v.public AND s.public AND s.retired_at IS NULL
       AND (g.identity_kind='owner' OR (g.identity_kind='guest' AND g.consent)) AS publishable,
       coalesce(links.entries,'[]'::jsonb) AS links
FROM dojo.xp_opinion o
JOIN dojo.xp_subject s ON s.id=o.subject
JOIN dojo.xp_reviewer g ON g.id=o.reviewer
JOIN LATERAL (
 SELECT revision,effective_on,public,withdrawn FROM dojo.xp_revision
 WHERE opinion=o.id ORDER BY revision DESC LIMIT 1
) v ON true
LEFT JOIN LATERAL (
 SELECT jsonb_agg(jsonb_build_object(
   'slug',d.slug,'ordinal',p.ordinal,'sourceHash',d.source_hash,
   'status',d.status,'verified',p.verified AND d.status='published'
 ) ORDER BY d.published_on,d.slug,p.ordinal) AS entries
 FROM dojo.xp_passage_revision pr
 JOIN dojo.xp_passage p ON p.id=pr.passage
 JOIN dojo.xp_document d ON d.id=p.document
 WHERE pr.opinion=o.id AND pr.revision=v.revision AND pr.removed_at IS NULL
) links ON true
WHERE o.event IS NULL AND o.kind IN ('save-point','crates') AND NOT v.withdrawn
ORDER BY v.effective_on DESC,o.id;
