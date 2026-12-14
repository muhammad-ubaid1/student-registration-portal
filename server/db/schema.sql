CREATE TABLE IF NOT EXISTS admins (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(120) NOT NULL DEFAULT 'System Administrator',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS students (
    id SERIAL PRIMARY KEY,
    enrolment_no VARCHAR(40) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(30),
    full_name VARCHAR(120) NOT NULL,
    father_name VARCHAR(120),
    date_of_birth DATE,
    gender VARCHAR(30),
    address TEXT,
    program VARCHAR(120),
    semester INTEGER,
    profile_picture TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS courses (
    id SERIAL PRIMARY KEY,
    course_no VARCHAR(30) NOT NULL UNIQUE,
    course_name VARCHAR(160) NOT NULL,
    semester INTEGER NOT NULL CHECK (semester > 0),
    credits INTEGER NOT NULL CHECK (credits > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS system_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    minimum_registration_credits INTEGER NOT NULL CHECK (minimum_registration_credits > 0)
);

CREATE TABLE IF NOT EXISTS registrations (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL UNIQUE REFERENCES students(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SUBMITTED')),
    submitted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS registration_courses (
    registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
    selected_mode VARCHAR(1) NOT NULL CHECK (selected_mode IN ('A', 'B', 'C')),
    PRIMARY KEY (registration_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_registration_courses_course ON registration_courses(course_id);
CREATE INDEX IF NOT EXISTS idx_students_created_at ON students(created_at);
CREATE INDEX IF NOT EXISTS idx_courses_course_no ON courses(course_no);
CREATE INDEX IF NOT EXISTS idx_courses_semester ON courses(semester);

INSERT INTO system_settings (id, minimum_registration_credits)
VALUES (1, 12)
ON CONFLICT (id) DO NOTHING;

-- Admin user is seeded by the Node.js startup routine using bcrypt.
