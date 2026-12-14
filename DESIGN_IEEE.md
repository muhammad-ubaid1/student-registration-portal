# Software Design Document
## Student Registration Portal

**Document style:** IEEE 1016-inspired concise design description  
**Version:** 1.0

### 1. Architecture

The solution uses a layered web architecture:

```text
+-----------------------+
| React 19 + Vite       |
| Login / Dashboards    |
+-----------+-----------+
            |
            | JSON / Bearer JWT / Multipart image
            v
+-----------------------+
| Express / Node.js API |
| Auth + RBAC + Rules   |
+-----+-------------+---+
      |             |
      | SQL         | HTTP JSON -> PDF
      v             v
+-----------+   +------------------+
|PostgreSQL |   | Python ReportLab |
|Persistent |   | PDF Service      |
+-----------+   +------------------+
```

The core application is PERN. Python is isolated to PDF generation because ReportLab is a Python library.

### 2. Component Design

#### 2.1 React Client
- `Login`: switches between Student and Admin authentication.
- `StudentDashboard`: profile display/edit, image upload, course selection, minimum-credit calculation, submission, final PDF download.
- `AdminDashboard`: student CRUD, course CRUD, minimum-credit configuration, PDF report actions.
- `AuthContext`: stores JWT/role in browser local storage and exposes login/logout.
- `api.js`: centralized HTTP client and file-download helpers.

#### 2.2 Express API
- `auth.js`: authenticates both roles and returns JWT.
- `admin.js`: all administrator CRUD/report endpoints.
- `student.js`: student profile and registration endpoints.
- `auth.js middleware`: verifies JWT and role.
- `pdf.js`: calls the ReportLab service.

#### 2.3 Database
Tables:

```text
admins
  1 ────< (not relationally linked; authentication role)

students 1 ───── 1 registrations 1 ─────< registration_courses >───── 1 courses

system_settings (singleton row, id = 1)
```

`registration_courses` resolves the many-to-many relationship between registrations and courses.

### 3. Registration Workflow

1. Student logs in.
2. API loads profile, active course list, and current registration.
3. Student checks courses. The client calculates total credits for immediate feedback.
4. Student saves the draft; the API validates that all selected course IDs exist and replaces draft mappings transactionally.
5. Student submits. The API locks the registration row, recomputes total credits from PostgreSQL, compares against `system_settings.minimum_registration_credits`, and changes status to `SUBMITTED` only when valid.
6. A submitted registration is read-only from the student UI.
7. Student requests a PDF; Express sends the profile and registered course data to ReportLab and streams the returned PDF.

### 4. Security Design

- Passwords are hashed with bcrypt.
- JWT contains only role and principal identifier needed by API authorization.
- Express middleware enforces role boundaries.
- PostgreSQL queries use parameters rather than string concatenation.
- Enrolment number is not included in student-edit payloads.
- Uploaded profile pictures are limited to JPEG/PNG/WebP and 3 MB.
- Helmet, CORS restrictions, and JSON request limits are enabled.

### 5. Transaction and Integrity Design

Course selection updates execute inside a PostgreSQL transaction. Submission also executes transactionally and locks the student's registration row before checking the authoritative credit total. Database constraints prevent duplicate course registration, duplicate enrolment numbers, duplicate emails, and duplicate course numbers.

### 6. PDF Design

The Python service exposes `POST /generate`. It receives `{type, data}` and generates:

- `students`: landscape tabular student report.
- `courses`: course catalog report.
- `registration`: student details + registered course table + total credits + submission timestamp.

ReportLab Platypus `Table`, `Paragraph`, and `SimpleDocTemplate` are used for structured layout.

### 7. Deployment Design

Development can run three local processes:

```text
React:    localhost:5173
API:      localhost:5000
PDF:      localhost:5001
Postgres: localhost:5432
```

For production, the same components can be placed behind a reverse proxy, with secrets supplied through environment variables and the upload directory moved to persistent/object storage.
