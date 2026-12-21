BEGIN;

TRUNCATE week_logs, placements, employers, users RESTART IDENTITY CASCADE;

INSERT INTO users (id, name, email, role) VALUES
  ('user-yusuf', 'Yusuf Al-Hamdan', 'yusuf.alhamdan@yearout.test', 'student'),
  ('user-layla', 'Layla Al-Najjar', 'layla.najjar@yearout.test', 'student'),
  ('user-khaled', 'Khaled Al-Mansour', 'khaled.mansour@yearout.test', 'supervisor'),
  ('user-rana', 'Rana Al-Shami', 'rana.shami@yearout.test', 'supervisor'),
  ('user-salma', 'Salma Al-Khatib', 'salma.khatib@yearout.test', 'coordinator'),
  ('user-admin', 'Mohammed Alfateh', 'admin@yearout.test', 'admin');

INSERT INTO employers (id, name) VALUES
  ('emp-ufuq', 'Al-Ufuq Software'),
  ('emp-mutawassit', 'Al-Mutawassit Logistics');

INSERT INTO placements (id, student_id, supervisor_id, employer_id, required_hours, active, completed_at) VALUES
  ('pl-yusuf', 'user-yusuf', 'user-khaled', 'emp-ufuq', 240, true, NULL),
  ('pl-layla', 'user-layla', 'user-rana', 'emp-mutawassit', 240, true, NULL);

INSERT INTO week_logs (id, placement_id, week_start, hours, note, status, supervisor_comment, submitted_at, decided_at) VALUES
  ('wk-1', 'pl-yusuf', '2026-09-07', 40, 'Set up the development environment and read the codebase with my supervisor.', 'confirmed', NULL, '2026-09-11 16:00+00', '2026-09-12 16:00+00'),
  ('wk-2', 'pl-yusuf', '2026-09-14', 40, 'Fixed two bugs in the customer invoice export and wrote unit tests.', 'confirmed', NULL, '2026-09-18 16:00+00', '2026-09-19 16:00+00'),
  ('wk-3', 'pl-yusuf', '2026-09-21', 40, 'Worked on the reporting dashboard and attended the planning meeting.', 'returned', 'Please list which tasks took the 40 hours.', '2026-09-25 16:00+00', '2026-09-26 16:00+00'),
  ('wk-4', 'pl-yusuf', '2026-09-28', 40, 'Built the filter for the monthly sales report and reviewed a pull request.', 'submitted', NULL, '2026-10-02 16:00+00', NULL),
  ('wk-5', 'pl-yusuf', '2026-10-05', 38, 'Short week. Finished the export tests and updated the documentation.', 'confirmed', NULL, '2026-10-09 16:00+00', '2026-10-10 16:00+00'),
  ('wk-6', 'pl-layla', '2026-09-07', 36, 'Learned the warehouse tracking system and shadowed the dispatch team.', 'confirmed', NULL, '2026-09-11 16:00+00', '2026-09-12 16:00+00'),
  ('wk-7', 'pl-layla', '2026-09-14', 40, 'Cleaned the delivery data and built a first route summary.', 'confirmed', NULL, '2026-09-18 16:00+00', '2026-09-19 16:00+00'),
  ('wk-8', 'pl-layla', '2026-09-21', 40, 'Automated the daily shipment report in the spreadsheet system.', 'confirmed', NULL, '2026-09-25 16:00+00', '2026-09-26 16:00+00'),
  ('wk-9', 'pl-layla', '2026-09-28', 44, 'Covered extra shifts during the busy week and prepared the customs files.', 'confirmed', NULL, '2026-10-02 16:00+00', '2026-10-03 16:00+00'),
  ('wk-10', 'pl-layla', '2026-10-05', 40, 'Tested the new barcode scanner workflow with the night team.', 'confirmed', NULL, '2026-10-09 16:00+00', '2026-10-10 16:00+00'),
  ('wk-11', 'pl-layla', '2026-10-12', 40, 'Wrote the handover notes and presented my work to the manager.', 'confirmed', NULL, '2026-10-16 16:00+00', '2026-10-17 16:00+00');

COMMIT;