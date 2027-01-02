-- WU-1662. Read-only aggregate for both existing environments.
SELECT current_setting('neon.branch_id') AS branch,
 (SELECT count(*) FROM dojo.xp_lcs_receipt) AS receipts,
 (SELECT count(*) FROM experiences_private.audit) AS audits,
 (SELECT count(*) FROM dojo.xp_postal_receipt) AS postal,
 (SELECT count(*) FROM pg_stat_activity WHERE usename='experiences_runtime_dev') AS sessions,
 count(*) AS verified_fixture
 FROM dojo.xp_lcs_receipt r JOIN experiences_private.audit a USING(request_id)
 JOIN dojo.xp_event e ON e.id=a.event JOIN dojo.xp_visit v ON v.event=e.id
 JOIN dojo.xp_shop_report s ON s.event=e.id
 WHERE r.request_id='7c51af02-c41d-4a91-92ac-df7a94684ad8'
 AND a.operation='card.lcs.save.v1' AND a.approval='226fbc14-8314-47ab-8acb-8a55f07d1470'
 AND r.caller=a.caller AND a.caller='experiences_runtime_dev'
 AND r.response->>'id'=e.id::text AND r.response->>'fingerprint'=a.fingerprint
 AND v.subject='7126c17e-2783-40aa-ad15-1a1c3680b4e5' AND e.subject=v.subject
 AND e.withdrawn_at IS NULL AND e.occurred_on=v.day AND v.day='2026-12-31'
 AND e.stop=1 AND s.venue='hobby' AND s.reference_text='WU-1662 development fixture only';
