SELECT occurred_at, level, event, security, actor_id, left(data::text, 80) AS data
FROM audit_events
ORDER BY occurred_at DESC, id DESC
LIMIT 15;