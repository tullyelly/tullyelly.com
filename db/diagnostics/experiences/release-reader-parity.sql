WITH activity AS (
  SELECT activity_date, activity_type, activity_subtype, source_id, title,
         activity_value, destination_path, metadata
  FROM dojo.v_experience_activity WHERE activity_type <> 'bricks_build'
  UNION ALL
  SELECT activity_date, activity_type, activity_subtype, source_id, title,
         activity_value, destination_path, metadata
  FROM dojo.v_shaolin_site_activity WHERE activity_type = 'bricks_build'
), bounds AS (
 SELECT scroll.id AS release_id, scroll.release_date::date AS release_date,
 (SELECT max(prior.release_date::date) FROM dojo.v_shaolin_scrolls prior
  WHERE prior.id<>scroll.id AND (scroll.release_date IS NULL OR prior.release_date::date<scroll.release_date::date)) AS previous_release_date
 FROM dojo.v_shaolin_scrolls scroll
), first_day AS (SELECT min(activity_date) AS earliest FROM activity),
candidate AS (
 SELECT release_id, coalesce(previous_release_date+1,
 CASE WHEN earliest<=coalesce(release_date,current_date) THEN earliest END,
 release_date,current_date) AS activity_start_date,
 coalesce(release_date,current_date) AS activity_end_date,
 release_date IS NULL AS is_in_progress,previous_release_date FROM bounds CROSS JOIN first_day
), projected AS (
 SELECT c.release_id,a.* FROM candidate c JOIN activity a
 ON a.activity_date BETWEEN c.activity_start_date AND c.activity_end_date
), windows_diff AS (
 (TABLE candidate EXCEPT ALL TABLE dojo.v_shaolin_release_window)
 UNION ALL (TABLE dojo.v_shaolin_release_window EXCEPT ALL TABLE candidate)
), activity_diff AS (
 (TABLE projected EXCEPT ALL TABLE dojo.v_shaolin_release_activity)
 UNION ALL (TABLE dojo.v_shaolin_release_activity EXCEPT ALL TABLE projected)
)
SELECT current_setting('neon.branch_id') branch,(SELECT count(*) FROM candidate) windows,
 (SELECT count(*) FROM projected) activities,(SELECT count(*) FROM windows_diff) window_changes,
 (SELECT count(*) FROM activity_diff) activity_changes;
