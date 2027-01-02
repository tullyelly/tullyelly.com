-- Ordered comparison of the 72e2508f queries and 148 readers. Return counts only.
WITH checks AS (
SELECT 'lcs' kind, count(*) subjects,
 (ARRAY(SELECT ROW(
        header.lcs_slug,
        header.lcs_name,
        header.city,
        header.state,
        header.rating,
        header.url,
        TO_CHAR(MIN(day.visit_date), 'YYYY-MM-DD'),
        TO_CHAR(MAX(day.visit_date), 'YYYY-MM-DD'),
        COUNT(day.id) ) FROM dojo.lcs_header AS header
      LEFT JOIN dojo.lcs_day AS day
        ON day.lcs_header_id = header.id
      GROUP BY
        header.id,
        header.lcs_slug,
        header.lcs_name,
        header.city,
        header.state,
        header.rating,
        header.url
      ORDER BY
        MAX(day.visit_date) DESC NULLS LAST,
        header.lcs_name ASC,
        header.lcs_slug ASC
      LIMIT NULL) IS DISTINCT FROM ARRAY(SELECT ROW(
        slug,
        title,
        city,
        state,
        rating,
        url,
        TO_CHAR(MIN(visit_date), 'YYYY-MM-DD'),
        TO_CHAR(MAX(visit_date), 'YYYY-MM-DD'),
        COUNT(visit_date) ) FROM dojo.v_experience_visits
      WHERE kind = 'lcs'
      GROUP BY
        slug,
        title,
        city,
        state,
        rating,
        url
      ORDER BY
        MAX(visit_date) DESC NULLS LAST,
        title ASC,
        slug ASC
      LIMIT NULL)) directory_changed,
 count(*) FILTER (WHERE ARRAY(SELECT ROW(
        header.lcs_slug,
        header.lcs_name,
        header.city,
        header.state,
        header.rating,
        header.url,
        TO_CHAR(MIN(day.visit_date), 'YYYY-MM-DD'),
        TO_CHAR(MAX(day.visit_date), 'YYYY-MM-DD'),
        COUNT(day.id) ) FROM dojo.lcs_header AS header
      LEFT JOIN dojo.lcs_day AS day
        ON day.lcs_header_id = header.id
      WHERE header.lcs_slug = k.key
      GROUP BY
        header.id,
        header.lcs_slug,
        header.lcs_name,
        header.city,
        header.state,
        header.rating,
        header.url
      LIMIT 1) IS DISTINCT FROM ARRAY(SELECT ROW(
        slug,
        title,
        city,
        state,
        rating,
        url,
        TO_CHAR(MIN(visit_date), 'YYYY-MM-DD'),
        TO_CHAR(MAX(visit_date), 'YYYY-MM-DD'),
        COUNT(visit_date) ) FROM dojo.v_experience_visits
      WHERE kind = 'lcs'
        AND slug = k.key
      GROUP BY
        slug,
        title,
        city,
        state,
        rating,
        url
      LIMIT 1)) detail_changes,
 count(*) FILTER (WHERE ARRAY(SELECT ROW(
        TO_CHAR(day.visit_date, 'YYYY-MM-DD') ) FROM dojo.lcs_header AS header
      JOIN dojo.lcs_day AS day
        ON day.lcs_header_id = header.id
      WHERE header.lcs_slug = k.key
      ORDER BY day.visit_date ASC) IS DISTINCT FROM ARRAY(SELECT ROW(
        TO_CHAR(visit_date, 'YYYY-MM-DD') ) FROM dojo.v_experience_visits
      WHERE kind = 'lcs'
        AND slug = k.key
        AND visit_date IS NOT NULL
      ORDER BY visit_date ASC)) day_changes
 FROM (SELECT lcs_slug AS key FROM dojo.lcs_header UNION SELECT slug FROM dojo.v_experience_visits WHERE kind='lcs') k
UNION ALL
SELECT 'usps' kind, count(*) subjects,
 (ARRAY(SELECT ROW(
        header.city_slug,
        header.city_name,
        header.state,
        header.rating,
        TO_CHAR(MIN(day.visit_date), 'YYYY-MM-DD'),
        TO_CHAR(MAX(day.visit_date), 'YYYY-MM-DD'),
        COUNT(day.id) ) FROM dojo.usps_header AS header
      LEFT JOIN dojo.usps_day AS day
        ON day.usps_header_id = header.id
      GROUP BY
        header.id,
        header.city_slug,
        header.city_name,
        header.state,
        header.rating
      ORDER BY
        MAX(day.visit_date) DESC NULLS LAST,
        header.state ASC,
        header.city_name ASC,
        header.city_slug ASC
      LIMIT NULL) IS DISTINCT FROM ARRAY(SELECT ROW(
        slug,
        title,
        state,
        rating,
        TO_CHAR(MIN(visit_date), 'YYYY-MM-DD'),
        TO_CHAR(MAX(visit_date), 'YYYY-MM-DD'),
        COUNT(visit_date) ) FROM dojo.v_experience_visits
      WHERE kind = 'usps'
      GROUP BY
        slug,
        title,
        state,
        rating
      ORDER BY
        MAX(visit_date) DESC NULLS LAST,
        state ASC,
        title ASC,
        slug ASC
      LIMIT NULL)) directory_changed,
 count(*) FILTER (WHERE ARRAY(SELECT ROW(
        header.city_slug,
        header.city_name,
        header.state,
        header.rating,
        TO_CHAR(MIN(day.visit_date), 'YYYY-MM-DD'),
        TO_CHAR(MAX(day.visit_date), 'YYYY-MM-DD'),
        COUNT(day.id) ) FROM dojo.usps_header AS header
      LEFT JOIN dojo.usps_day AS day
        ON day.usps_header_id = header.id
      WHERE header.city_slug = k.key
      GROUP BY
        header.id,
        header.city_slug,
        header.city_name,
        header.state,
        header.rating
      LIMIT 1) IS DISTINCT FROM ARRAY(SELECT ROW(
        slug,
        title,
        state,
        rating,
        TO_CHAR(MIN(visit_date), 'YYYY-MM-DD'),
        TO_CHAR(MAX(visit_date), 'YYYY-MM-DD'),
        COUNT(visit_date) ) FROM dojo.v_experience_visits
      WHERE kind = 'usps'
        AND slug = k.key
      GROUP BY
        slug,
        title,
        state,
        rating
      LIMIT 1)) detail_changes,
 count(*) FILTER (WHERE ARRAY(SELECT ROW(
        TO_CHAR(day.visit_date, 'YYYY-MM-DD') ) FROM dojo.usps_header AS header
      JOIN dojo.usps_day AS day
        ON day.usps_header_id = header.id
      WHERE header.city_slug = k.key
      ORDER BY day.visit_date ASC) IS DISTINCT FROM ARRAY(SELECT ROW(
        TO_CHAR(visit_date, 'YYYY-MM-DD') ) FROM dojo.v_experience_visits
      WHERE kind = 'usps'
        AND slug = k.key
        AND visit_date IS NOT NULL
      ORDER BY visit_date ASC)) day_changes
 FROM (SELECT city_slug AS key FROM dojo.usps_header UNION SELECT slug FROM dojo.v_experience_visits WHERE kind='usps') k
)
SELECT current_setting('neon.branch_id') branch,jsonb_agg(checks ORDER BY kind) results FROM checks;
