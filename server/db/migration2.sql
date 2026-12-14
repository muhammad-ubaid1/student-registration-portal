-- Department-based course visibility migration
-- Run this after migration_v2.sql on an existing database.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'students' AND column_name = 'program')
       AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'students' AND column_name = 'department') THEN
        ALTER TABLE students RENAME COLUMN program TO department;
    END IF;
END $$;

ALTER TABLE courses ADD COLUMN IF NOT EXISTS department VARCHAR(120);

CREATE INDEX IF NOT EXISTS idx_students_department ON students(department);
CREATE INDEX IF NOT EXISTS idx_courses_department_semester ON courses(department, semester);

-- Semester 1 and 2 courses are common to all departments.
-- For Semester 3 and above, edit existing course records in the Admin dashboard
-- and assign the appropriate department.
