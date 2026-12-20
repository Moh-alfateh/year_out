SELECT left(id, 10) AS token_hash_starts_with, user_id, last_seen_at, expires_at, revoked_at
FROM sessions
ORDER BY created_at DESC
LIMIT 8;