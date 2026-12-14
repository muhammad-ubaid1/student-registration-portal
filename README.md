# Student Registration Portal (PERN + ReportLab)

A full-stack student course-registration portal with two roles:

- **Admin**: manage students, courses, minimum registration credits, and download PDF reports.
- **Student**: log in using enrolment number/password, view profile, edit allowed profile fields, select courses, submit registration, and download the final registration PDF.

## Stack

- PostgreSQL
- Express.js / Node.js
- React 19 + Vite
- JWT + bcrypt authentication
- Python + ReportLab for PDF generation

The application is intentionally split into three processes:

```text
React client  <----HTTP---->  Express API  <---->  PostgreSQL
                                  |
                                  +----HTTP----> ReportLab PDF service
```

## Prerequisites

- Node.js 24+ and npm 11+
- PostgreSQL 14+
- Python 3.10+

## Setup

### 1. Database

Create the database:

```sql
CREATE DATABASE student_portal;
```

Then run:

```bash
psql -U postgres -d student_portal -f server/db/schema.sql
```

### 2. PDF service

```bash
cd pdf-service
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Default PDF service URL: `http://localhost:5001`.

### 3. Express API

```bash
cd server
npm install
copy .env.example .env
# Linux/macOS: cp .env.example .env
npm run dev
```

Update `.env` with your PostgreSQL credentials.

### 4. React client

```bash
cd client
npm install
npm run dev
```

Open the Vite URL shown in the terminal, normally `http://localhost:5173`.

## Default admin

The schema creates an admin with:

- Username: `admin`
- Password: `Admin@123`

The API creates this admin only when it does not already exist. Configure `ADMIN_USERNAME` and `ADMIN_PASSWORD` in production and change the demo credentials immediately.

## Main API endpoints

### Authentication

- `POST /api/auth/login` — admin or student login
- `GET /api/auth/me` — current authenticated account

### Admin

- `GET /api/admin/students`
- `POST /api/admin/students`
- `GET /api/admin/students/:id`
- `PUT /api/admin/students/:id`
- `DELETE /api/admin/students/:id`
- `GET /api/admin/courses`
- `POST /api/admin/courses`
- `PUT /api/admin/courses/:id`
- `DELETE /api/admin/courses/:id`
- `GET /api/admin/settings`
- `PUT /api/admin/settings/minimum-credits`
- `GET /api/admin/reports/students.pdf`
- `GET /api/admin/reports/courses.pdf`

### Student

- `GET /api/student/profile`
- `PUT /api/student/profile`
- `POST /api/student/profile/photo`
- `GET /api/student/courses`
- `GET /api/student/registration`
- `PUT /api/student/registration`
- `POST /api/student/registration/submit`
- `GET /api/student/registration.pdf`

## Notes

- Enrolment number is the immutable student identifier and is never exposed as an editable field in the student UI.
- A submitted registration becomes read-only.
- Duplicate course registrations are prevented at the database level.
- PDF generation uses ReportLab as required.

## Course semester and mode update

Courses are now defined by **course number, course name, semester and credits**. A course is considered available in all three modes (A, B and C). The student selects the mode while adding the course to registration. Student course lists are filtered by the student's semester.

If you are using an existing database from an earlier version, run `server/db/migration_v2.sql` once after connecting to `student_portal`. Existing courses are assigned semester 1 by the migration so they remain available; update their semester from the Admin dashboard afterward.
