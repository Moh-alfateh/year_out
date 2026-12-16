CREATE UNIQUE INDEX placements_one_active_per_student
  ON placements (student_id)
  WHERE active;

CREATE INDEX placements_supervisor_idx ON placements (supervisor_id);

CREATE INDEX week_logs_status_idx ON week_logs (status);