-- Run this migration on an existing database created from the original schema.
-- It changes courses so each course is offered in all three modes and stores
-- the student's selected mode in registration_courses.

ALTER TABLE courses ADD COLUMN IF NOT EXISTS semester INTEGER;
UPDATE courses SET semester = 1 WHERE semester IS NULL;
ALTER TABLE courses ALTER COLUMN semester SET NOT NULL;

ALTER TABLE registration_courses ADD COLUMN IF NOT EXISTS selected_mode VARCHAR(1);
UPDATE registration_courses SET selected_mode = 'A' WHERE selected_mode IS NULL;
ALTER TABLE registration_courses ALTER COLUMN selected_mode SET NOT NULL;
ALTER TABLE registration_courses DROP CONSTRAINT IF EXISTS registration_courses_selected_mode_check;
ALTER TABLE registration_courses ADD CONSTRAINT registration_courses_selected_mode_check CHECK (selected_mode IN ('A','B','C'));

ALTER TABLE courses DROP CONSTRAINT IF EXISTS courses_mode_check;
ALTER TABLE courses DROP COLUMN IF EXISTS mode;

CREATE INDEX IF NOT EXISTS idx_courses_semester ON courses(semester);
