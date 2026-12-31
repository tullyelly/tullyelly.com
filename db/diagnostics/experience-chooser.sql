-- Private owner-authorized inspection only. No application grant or publication.
-- Scope to a confirmed ID, collection or occurrence date as needed.
SELECT e.id, e.kind AS collection, s.canonical AS key,
       coalesce(s.display_name,s.canonical) AS name, e.occurred_on AS "on",
       e.public AND s.public AND s.retired_at IS NULL AS publishable,
       coalesce(links.entries,'[]'::jsonb) AS links
FROM dojo.xp_event e
JOIN dojo.xp_subject s ON s.id=e.subject
LEFT JOIN LATERAL (
 SELECT jsonb_agg(jsonb_build_object(
   'slug',d.slug,'ordinal',p.ordinal,'sourceHash',d.source_hash,
   'status',d.status,'verified',p.verified AND d.status='published'
 ) ORDER BY d.published_on,d.slug,p.ordinal) AS entries
 FROM dojo.xp_passage_event pe
 JOIN dojo.xp_passage p ON p.id=pe.passage
 JOIN dojo.xp_document d ON d.id=p.document
 WHERE pe.target=e.id AND pe.removed_at IS NULL
) links ON true
WHERE e.withdrawn_at IS NULL
ORDER BY e.occurred_on DESC,e.id;
