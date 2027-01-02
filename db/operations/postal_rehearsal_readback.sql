-- WU-1662. Read-only aggregate, run on both existing branches.
SELECT current_setting('neon.branch_id') AS branch,
 (SELECT count(*) FROM dojo.xp_lcs_receipt) AS lcs,
 (SELECT count(*) FROM dojo.xp_postal_receipt) AS postal,
 (SELECT count(*) FROM experiences_private.audit) AS audits,
 (SELECT count(*) FROM pg_stat_activity WHERE usename='experiences_runtime_dev') AS sessions,
 (SELECT count(*) FROM dojo.xp_event WHERE subject='cb22b18d-fe1f-48ca-b8db-d684dec8ab87' AND occurred_on='2026-12-31') AS office_events,
 count(*) AS verified_postal
 FROM dojo.xp_postal_receipt r JOIN experiences_private.audit a USING(request_id)
 JOIN dojo.xp_event e ON e.id=a.event JOIN dojo.xp_postal v ON v.event=e.id
 JOIN dojo.xp_office o ON o.subject=v.subject JOIN dojo.xp_subject s ON s.id=v.subject
 WHERE r.request_id='29a6ca96-901a-4af5-abf1-e333d580fc00'
 AND a.operation='experience.postal.save.v1' AND a.approval='35b801ee-58a9-4ff0-9097-2660dd25d342'
 AND r.caller=a.caller AND a.caller='experiences_runtime_dev'
 AND r.response->>'id'=e.id::text AND r.response->>'fingerprint'=a.fingerprint
 AND v.subject='cb22b18d-fe1f-48ca-b8db-d684dec8ab87' AND e.subject=v.subject
 AND e.withdrawn_at IS NULL AND e.occurred_on=v.day AND v.day='2026-12-31'
 AND e.stop=1 AND s.canonical='menasha' AND o.state='WI'
 AND NOT EXISTS(SELECT FROM dojo.xp_postal_trade WHERE visit=v.event)
 AND NOT EXISTS(SELECT FROM dojo.xp_opinion WHERE event=v.event);
