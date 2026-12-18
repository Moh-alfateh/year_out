ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
  CHECK (role IN ('student', 'supervisor', 'coordinator', 'admin'));

ALTER TABLE users ADD COLUMN blocked_at timestamptz;
ALTER TABLE users ADD COLUMN blocked_reason text
  CHECK (blocked_reason IS NULL OR char_length(blocked_reason) BETWEEN 5 AND 300);
ALTER TABLE users ADD CONSTRAINT users_block_fields_match
  CHECK ((blocked_at IS NULL) = (blocked_reason IS NULL));

CREATE TABLE audit_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  level text NOT NULL CHECK (level IN ('info', 'warn', 'error')),
  event text NOT NULL CHECK (char_length(event) BETWEEN 1 AND 80),
  security boolean NOT NULL DEFAULT false,
  actor_id text REFERENCES users (id),
  data jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX audit_events_time_idx ON audit_events (occurred_at DESC, id DESC);
CREATE INDEX audit_events_security_idx ON audit_events (occurred_at DESC) WHERE security;