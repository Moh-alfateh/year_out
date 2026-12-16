CREATE TABLE users (
  id text PRIMARY KEY,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  role text NOT NULL CHECK (role IN ('student', 'supervisor', 'coordinator')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE employers (
  id text PRIMARY KEY,
  name text NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 1 AND 160)
);

CREATE TABLE placements (
  id text PRIMARY KEY,
  student_id text NOT NULL REFERENCES users (id),
  supervisor_id text NOT NULL REFERENCES users (id),
  employer_id text NOT NULL REFERENCES employers (id),
  required_hours numeric(6, 1) NOT NULL CHECK (required_hours > 0),
  active boolean NOT NULL DEFAULT true,
  completed_at timestamptz,
  CONSTRAINT placements_student_is_not_supervisor CHECK (student_id <> supervisor_id),
  CONSTRAINT placements_completion_matches_status CHECK (
    (active AND completed_at IS NULL) OR (NOT active AND completed_at IS NOT NULL)
  )
);

CREATE TABLE week_logs (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  placement_id text NOT NULL REFERENCES placements (id),
  week_start date NOT NULL,
  hours numeric(4, 1) NOT NULL,
  note text NOT NULL,
  status text NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted', 'confirmed', 'returned')),
  supervisor_comment text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  CONSTRAINT week_logs_one_per_week UNIQUE (placement_id, week_start),
  CONSTRAINT week_logs_week_is_monday CHECK (extract(isodow FROM week_start) = 1),
  CONSTRAINT week_logs_hours_range CHECK (
    hours > 0 AND hours <= 48 AND hours * 2 = trunc(hours * 2)
  ),
  CONSTRAINT week_logs_note_length CHECK (char_length(note) BETWEEN 10 AND 1000),
  CONSTRAINT week_logs_comment_matches_status CHECK (
    (status = 'returned' AND supervisor_comment IS NOT NULL)
    OR (status <> 'returned' AND supervisor_comment IS NULL)
  ),
  CONSTRAINT week_logs_decision_matches_status CHECK (
    (status = 'submitted') = (decided_at IS NULL)
  )
);