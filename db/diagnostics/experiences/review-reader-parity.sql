WITH reviews AS (
    SELECT s.kind,s.canonical AS external_id, s.display_name AS name, s.url,
           r.post_slug, r.post_url, r.post_date, r.post_title,
           r.section_ordinal, r.rating_raw, r.rating_numeric
    FROM dojo.xp_subject s
    LEFT JOIN (
      SELECT c.subject, d.slug AS post_slug, d.url AS post_url,
             d.published_on AS post_date, d.title AS post_title,
             c.original_ordinal AS section_ordinal,
             h.raw_score AS rating_raw, h.score AS rating_numeric
      FROM dojo.xp_citation c
      JOIN dojo.xp_passage p ON p.id=c.passage AND p.verified
      JOIN dojo.xp_document d ON d.id=p.document AND d.status='published'
        AND d.published_on <= (now() AT TIME ZONE 'America/Chicago')::date
      LEFT JOIN dojo.xp_historical_score h ON h.subject=c.subject
        AND h.source_table='review_reference' AND h.source_id=c.reference_id
    ) r ON r.subject=s.id
    WHERE s.kind IN ('table-schema','save-point','golden-age')
      AND s.public AND s.retired_at IS NULL
  ), original AS (
 SELECT t.slug AS kind,s.external_id,s.name,s.url,r.post_slug,r.post_url,r.post_date,r.post_title,
 r.section_ordinal,r.rating_raw,r.rating_numeric
 FROM dojo.review_subject s JOIN dojo.review_type t ON t.id=s.review_type_id
 LEFT JOIN dojo.review_reference r ON r.review_subject_id=s.id
), delta AS (
 (TABLE original EXCEPT ALL TABLE reviews) UNION ALL (TABLE reviews EXCEPT ALL TABLE original)
)
SELECT current_setting('neon.branch_id') branch,
 (SELECT count(DISTINCT (kind,external_id)) FROM reviews) subjects,
 (SELECT count(post_slug) FROM reviews) citations,
 (SELECT count(*) FROM delta) differences;
