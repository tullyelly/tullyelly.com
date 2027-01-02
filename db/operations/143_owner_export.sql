-- James only. Copy the single encrypted cell directly to the host prompt.
SELECT string_agg(encode(packet,'hex'), '.' ORDER BY client::text COLLATE "C") AS encrypted_delivery
FROM collections_private.delivery_143
WHERE current_database()='tullyelly_db' AND session_user=current_user AND current_user='tullyelly_admin'
AND CASE current_setting('neon.branch_id')
 WHEN 'br-crimson-fog-ae22ws22' THEN client='collections_runtime_dev'
 WHEN 'br-withered-snow-aea0yck6' THEN client IN ('collections_runtime_prod','experiences_runtime_prod')
 ELSE false END
HAVING count(*)=CASE current_setting('neon.branch_id') WHEN 'br-crimson-fog-ae22ws22' THEN 1 ELSE 2 END;
