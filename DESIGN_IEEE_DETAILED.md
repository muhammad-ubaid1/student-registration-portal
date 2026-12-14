# Software Design Description (SDD)
## Student Registration Portal

**Document No.:** SRP-SDD-001  
**Version:** 2.0  
**Status:** Baseline  
**Style:** IEEE 1016-inspired

---

## 1. Purpose and Design Goals

This Software Design Description defines the architecture and detailed technical design for the Student Registration Portal described in the SRS.

The design goals are:

1. Clear separation between presentation, business logic, persistence, and PDF generation.
2. Strong server-side enforcement of role permissions and registration rules.
3. PostgreSQL as the authoritative system of record.
4. Immutable student enrolment numbers.
5. Transaction-safe registration operations.
6. Simple integration of ReportLab without coupling Python PDF logic into the Node.js application.
7. Maintainable project structure with independently testable modules.
8. Responsive web UI suitable for common desktop and mobile browsers.

---

## 2. System Architecture

### 2.1 Architectural Style

The system uses a layered client-server architecture with a separate document-generation service.

```text
                           +----------------------+
                           |      Web Browser     |
                           | React + Vite Client  |
                           +----------+-----------+
                                      |
                              HTTPS / JSON / JWT
                                      |
                           +----------v-----------+
                           | Express / Node.js API|
                           |----------------------|
                           | Authentication       |
                           | Authorization / RBAC  |
                           | Validation            |
                           | Business Rules        |
                           | Registration Logic    |
                           | PDF Coordination      |
                           +----+-------------+---+
                                |             |
                             SQL|             |HTTP/JSON
                                |             |
                   +------------v--+     +----v----------------+
                   |  PostgreSQL    |     | Python PDF Service  |
                   |                |     | Flask + ReportLab   |
                   +---------------++     +---------------------+
```

### 2.2 Technology Stack

| Layer | Technology | Responsibility |
|---|---|---|
| UI | React + Vite | Views, forms, client interaction |
| API | Node.js + Express | REST APIs, authentication, business rules |
| Database | PostgreSQL | Persistent relational data |
| Authentication | JWT + bcrypt | Identity verification and authorization context |
| Upload | Multipart HTTP | Profile-image upload |
| PDF Service | Python + Flask | PDF-generation API |
| PDF Library | ReportLab | PDF document creation |

### 2.3 Architectural Responsibilities

#### Presentation Layer
Responsible for:
- Rendering login and dashboards.
- Collecting input.
- Showing validation results.
- Calling REST endpoints.
- Displaying registration credit totals.
- Handling PDF download responses.

The frontend shall not be trusted with business-critical authorization or submission validation.

#### Application/API Layer
Responsible for:
- Authentication.
- Role authorization.
- Input validation.
- Student CRUD.
- Course CRUD.
- Profile updates.
- Registration draft handling.
- Final submission logic.
- PDF-service communication.

#### Persistence Layer
Responsible for:
- Relational persistence.
- Unique constraints.
- Foreign keys.
- Registration/course associations.
- Transactional changes.

#### Document Service
Responsible only for transforming structured JSON data into PDF documents using ReportLab.

---

## 3. Deployment Architecture

### 3.1 Development Deployment

```text
Browser
  |
  +--> React/Vite :5173
          |
          +--> Express API :5000
                    |
                    +--> PostgreSQL :5432
                    |
                    +--> PDF Service :5001
```

### 3.2 Production Deployment

A production installation may be deployed as:

```text
                    Internet
                       |
                       v
                +-------------+
                | Reverse Proxy|
                | HTTPS / TLS  |
                +------+------+ 
                       |
            +----------+----------+
            |                     |
            v                     v
       React Static          Node/Express API
                                  |
                    +-------------+-------------+
                    |                           |
                    v                           v
               PostgreSQL                 PDF Service
                                                |
                                              ReportLab
```

The reverse proxy may provide TLS termination, compression, static-file delivery, and request routing.

---

## 4. Frontend Design

### 4.1 Frontend Module Structure

```text
client/
├── src/
│   ├── components/
│   │   ├── Field.jsx
│   │   └── Layout.jsx
│   ├── context/
│   │   └── AuthContext.jsx
│   ├── pages/
│   │   ├── Login.jsx
│   │   ├── StudentDashboard.jsx
│   │   └── AdminDashboard.jsx
│   ├── services/
│   │   └── api.js
│   ├── App.jsx
│   ├── main.jsx
│   └── styles.css
│
└── package.json
```

### 4.2 Application Routing

Conceptually:

```text
/login
   |
   +---- Student --> /student
   |
   +---- Admin   --> /admin
```

The frontend should also check the authenticated role before rendering a dashboard. However, server-side authorization remains the actual security boundary.

### 4.3 AuthContext

`AuthContext` shall provide:

- Current authentication state.
- Current role.
- Login function.
- Logout function.
- Access token handling.
- Restoration of authentication state after page refresh where appropriate.

### 4.4 Student Dashboard Design

```text
+--------------------------------------------------------+
| Student Dashboard                         Logout       |
+--------------------------------------------------------+
| Profile                                                |
|                                                        |
| [ Photo ]  Name: ______________________                |
|           Enrolment: XXXXXXX  (read-only)             |
|           Program: _____________________               |
|           Semester: ____________________               |
|           Email: [_____________________]               |
|           Phone: [_____________________]               |
|           [Update Profile] [Change Photo]              |
+--------------------------------------------------------+
| Course Registration                                    |
| Min Credits: 20        Selected: 18                   |
|                                                        |
| [ ] CS101  Programming        A   4                   |
| [ ] CS102  Networks            B   4                  |
| [ ] CS103  Database            A   4                  |
| ...                                                    |
|                                                        |
| [Save Draft]                       [Submit]            |
+--------------------------------------------------------+
```

After submission:

```text
Registration Status: SUBMITTED

[Download Registration PDF]

Course selection controls: READ ONLY
```

### 4.5 Admin Dashboard Design

```text
+--------------------------------------------------------+
| Admin Dashboard                            Logout      |
+--------------------------------------------------------+
| Students | Courses | Settings | Reports               |
+--------------------------------------------------------+
```

Student management shall support create/edit/delete operations.

Course management shall support create/edit/delete operations.

Settings shall provide the minimum-credit configuration.

Reports shall provide:

```text
[Download Students PDF]
[Download Courses PDF]
```

---

## 5. Backend Component Design

### 5.1 Project Structure

```text
server/
├── db/
│   └── schema.sql
├── src/
│   ├── db.js
│   ├── index.js
│   ├── middleware/
│   │   └── auth.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── admin.js
│   │   └── student.js
│   └── utils/
│       ├── auth.js
│       ├── pdf.js
│       └── validation.js
└── package.json
```

### 5.2 `index.js`

Responsibilities:
- Initialize Express.
- Configure security middleware.
- Configure CORS.
- Parse JSON requests.
- Register API routes.
- Configure static/upload handling where required.
- Handle unknown routes.
- Handle centralized errors.

### 5.3 Authentication Route

`/api/auth` is responsible for authenticating Admin and Student credentials.

Conceptual flow:

```text
credentials
    |
    v
validate input
    |
    v
find principal
    |
    v
compare password hash
    |
    +---- invalid --> 401
    |
    v
create JWT
    |
    v
return role + token + safe profile summary
```

### 5.4 Authorization Middleware

The authorization middleware shall:

1. Extract the Bearer token.
2. Verify token signature and expiration.
3. Attach authenticated principal information to the request.
4. Enforce required role.
5. Reject invalid/expired/insufficient permissions.

Conceptual API patterns:

```text
requireAuth
requireRole('ADMIN')
requireRole('STUDENT')
```

### 5.5 Validation Utility

The validation module shall validate:

- Email format.
- Phone format.
- Required strings.
- Enrolment number format.
- Course number format.
- Course mode.
- Credit values.
- File metadata where applicable.

Validation shall be reused by relevant routes rather than duplicated inconsistently.

---

## 6. Database Design

### 6.1 Entity Relationship Model

```text
                   +------------------+
                   |      admins      |
                   +------------------+

+------------------+       1       1   +-------------------+
|     students     |-------------------|   registrations   |
+------------------+                   +-------------------+
| id PK            |                   | id PK             |
| enrolment_no UQ  |                   | student_id FK UQ  |
| password_hash    |                   | status            |
| name             |                   | submitted_at      |
| email UQ         |                   +---------+---------+
| phone            |                             |
| profile...       |                             | 1
+------------------+                             |
                                                 | M
                                      +----------v-----------+
                                      | registration_courses |
                                      +----------------------+
                                      | registration_id FK  |
                                      | course_id FK        |
                                      | UNIQUE pair         |
                                      +----------+-----------+
                                                 |
                                                 | M
                                                 | 1
                                      +----------v-----------+
                                      |       courses        |
                                      +----------------------+
                                      | id PK                |
                                      | course_no UQ         |
                                      | course_name          |
                                      | mode                 |
                                      | credits              |
                                      +----------------------+

                         +----------------------+
                         |   system_settings    |
                         +----------------------+
                         | id PK / singleton    |
                         | minimum_credits      |
                         +----------------------+
```

### 6.2 Student Table

Suggested logical fields:

```text
students
---------
id
 enrolment_no
 password_hash
 full_name
 father_name
 date_of_birth
 gender
 address
 program
 semester
 email
 phone
 profile_picture
 created_at
 updated_at
```

The actual schema may omit optional profile attributes when not required by the deployment.

### 6.3 Course Table

```text
courses
--------
id
course_no
course_name
mode
credits
created_at
updated_at
```

Constraints:

```text
UNIQUE(course_no)
CHECK(mode IN ('A','B','C'))
CHECK(credits > 0)
```

### 6.4 Registration Table

```text
registrations
-------------
id
student_id
status
submitted_at
created_at
updated_at
```

Recommended:

```text
FOREIGN KEY(student_id) REFERENCES students(id)
CHECK(status IN ('DRAFT','SUBMITTED'))
UNIQUE(student_id)
```

The `UNIQUE(student_id)` rule represents the current baseline assumption of one registration per student. A production system supporting multiple semesters should instead include a registration-period/semester entity.

### 6.5 Registration Course Table

```text
registration_courses
--------------------
registration_id
course_id
created_at
```

Constraint:

```text
UNIQUE(registration_id, course_id)
```

This prevents the same course from being registered twice within the same registration.

### 6.6 System Settings

```text
system_settings
---------------
id
minimum_registration_credits
updated_at
```

The baseline design treats one row as the active global configuration.

---

## 7. API Design

### 7.1 Authentication API

```text
POST /api/auth/login
```

Request conceptually:

```json
{
  "role": "student",
  "enrolmentNo": "STU001",
  "password": "********"
}
```

Admin requests would provide administrator credentials appropriate to the implementation.

Response conceptually:

```json
{
  "token": "<JWT>",
  "role": "student",
  "user": {
    "id": 10,
    "enrolmentNo": "STU001",
    "name": "Student Name"
  }
}
```

### 7.2 Admin APIs

Conceptual endpoints:

```text
GET    /api/admin/students
POST   /api/admin/students
GET    /api/admin/students/:id
PUT    /api/admin/students/:id
DELETE /api/admin/students/:id

GET    /api/admin/courses
POST   /api/admin/courses
PUT    /api/admin/courses/:id
DELETE /api/admin/courses/:id

GET    /api/admin/settings
PUT    /api/admin/settings/minimum-credits

GET    /api/admin/reports/students.pdf
GET    /api/admin/reports/courses.pdf
```

### 7.3 Student APIs

Conceptual endpoints:

```text
GET    /api/student/profile
PUT    /api/student/profile
POST   /api/student/profile-picture

GET    /api/student/courses
GET    /api/student/registration
PUT    /api/student/registration/draft
POST   /api/student/registration/submit
GET    /api/student/registration.pdf
```

### 7.4 API Authorization Matrix

| Endpoint Category | Admin | Student |
|---|---:|---:|
| Admin login | Yes | No |
| Student login | No | Yes |
| Student CRUD | Yes | No |
| Course CRUD | Yes | No |
| Minimum-credit setting | Yes | No |
| Student own profile | No | Yes |
| Available courses | Optional | Yes |
| Own registration | No | Yes |
| Students report | Yes | No |
| Courses report | Yes | No |
| Own registration PDF | No | Yes |

---

## 8. Registration State Machine

The registration lifecycle shall be modeled as:

```text
                  +---------+
                  |  DRAFT  |
                  +----+----+
                       |
                 submit request
                       |
          +------------+-------------+
          |                          |
  credits < minimum          credits >= minimum
          |                          |
          v                          v
      [REJECT]                  +-----+------+
          |                     |  SUBMITTED |
          +-------------------->+------------+
                                   |
                                read-only
```

### 8.1 Draft State

- Student may select/deselect courses.
- Student may save changes.
- Student may submit.

### 8.2 Submitted State

- Course selection is fixed.
- Student cannot change registration.
- PDF can be generated.

### 8.3 Server-Side Submission Algorithm

```text
BEGIN TRANSACTION

1. Authenticate student.
2. SELECT registration FOR UPDATE.
3. Verify current status is DRAFT.
4. Retrieve selected course IDs.
5. Retrieve current credit values from courses.
6. Calculate SUM(credits).
7. Retrieve minimum_registration_credits.
8. Compare total against minimum.
9. If total < minimum:
      ROLLBACK
      return validation error
10. Update registration status = SUBMITTED.
11. Set submitted_at.
12. COMMIT.

Return success.
```

Locking the registration row prevents concurrent submission requests from causing inconsistent status transitions.

---

## 9. Transaction Design

### 9.1 Save Draft Transaction

Draft persistence consists of multiple operations and shall be treated atomically:

```text
BEGIN
  update/create registration
  delete existing draft registration-course rows
  insert selected registration-course rows
COMMIT
```

Any failure should roll the operation back so a partial draft is not stored.

### 9.2 Submit Transaction

Submission shall be atomic. It shall never mark a registration submitted before authoritative credit validation has succeeded.

### 9.3 Referential Integrity

Recommended foreign-key behavior:

- Student deletion: cascade/delete registration only when acceptable to policy, otherwise prevent deletion and require an archival approach.
- Course deletion: prefer deactivation in production if referenced by submitted registrations.
- Registration-course deletion: cascade when the parent draft registration is deleted.

The exact production deletion policy should be selected based on institutional record-retention requirements.

---

## 10. PDF Service Design

### 10.1 Service Boundary

The Node.js application shall not implement the PDF layout itself. Instead it sends structured data to the Python service.

```text
Node API
   |
   | POST /generate
   | JSON
   v
Python PDF Service
   |
   | ReportLab
   v
PDF bytes
   |
   v
Node API / Browser
```

### 10.2 PDF Request Contract

Conceptual request:

```json
{
  "type": "registration",
  "data": {
    "student": {
      "enrolmentNo": "STU001",
      "name": "Student Name",
      "email": "student@example.com"
    },
    "courses": [
      {
        "courseNo": "CS101",
        "courseName": "Programming",
        "mode": "A",
        "credits": 4
      }
    ],
    "totalCredits": 4
  }
}
```

### 10.3 PDF Types

#### Type 1: Registration PDF

Contents:

```text
Student Registration
--------------------------------
Student Name
Enrolment Number
Program / Semester
Email / Phone
Registration Date

Registered Courses
--------------------------------
Course No | Course Name | Mode | Credits
...

Total Credits: XX
Status: SUBMITTED
```

#### Type 2: Student Report PDF

The Admin report may use a landscape table for multiple students.

#### Type 3: Course Report PDF

The Admin report may use a table containing:

```text
Course No | Course Name | Mode | Credits
```

### 10.4 ReportLab Design

Suggested ReportLab objects:

```text
SimpleDocTemplate
   |
   +-- Paragraph
   +-- Spacer
   +-- Table
   +-- TableStyle
   +-- PageBreak
```

The service should keep document-generation logic in a dedicated module so that PDF styling can change without modifying registration business rules.

### 10.5 PDF Security

PDFs shall never contain:

- Passwords.
- Password hashes.
- JWTs.
- Internal authentication tokens.

---

## 11. Profile Picture Design

### 11.1 Upload Flow

```text
Student selects image
        |
        v
React multipart request
        |
        v
Express authentication
        |
        v
File validation
        |
        +--- invalid --> 400
        |
        v
Store file
        |
        v
Update student profile_picture
```

### 11.2 Validation

The implementation should validate:

- MIME type.
- File extension where necessary.
- File size.
- Safe file naming.

Recommended supported types:

```text
image/jpeg
image/png
image/webp
```

The file should not be executed as server-side code and should be stored outside executable source directories when feasible.

---

## 12. Error and Response Design

### 12.1 Success Response

Conceptual:

```json
{
  "success": true,
  "data": { }
}
```

### 12.2 Error Response

Conceptual:

```json
{
  "success": false,
  "error": {
    "code": "MINIMUM_CREDITS_NOT_MET",
    "message": "Minimum registration credits have not been met."
  }
}
```

The exact response format can vary, but it should remain consistent across routes.

### 12.3 HTTP Status Usage

| Status | Meaning |
|---|---|
| 200 | Successful request |
| 201 | Resource created |
| 400 | Validation error |
| 401 | Missing/invalid authentication |
| 403 | Authenticated but unauthorized |
| 404 | Resource not found |
| 409 | Duplicate/conflicting resource |
| 422 | Semantically invalid request where chosen |
| 500 | Unexpected server error |
| 502/503 | Dependent service unavailable where appropriate |

---

## 13. Security Architecture

### 13.1 Authentication

Passwords are hashed using bcrypt. The server verifies the submitted password against the stored hash.

### 13.2 JWT Design

The JWT should contain only minimal claims such as:

```text
sub = principal identifier
role = ADMIN or STUDENT
iat = issued-at
exp = expiration
```

Sensitive personal information should not be unnecessarily embedded in the JWT.

### 13.3 Role Enforcement

```text
                    Request
                       |
                       v
                  Verify JWT
                       |
                       v
                   Read role
                  /          \
              ADMIN        STUDENT
               |              |
          Admin routes     Student routes
```

### 13.4 Student Data Isolation

Student endpoints shall derive the student identity from the authenticated token rather than accepting arbitrary student IDs from the browser for self-service operations.

Preferred pattern:

```text
JWT.sub -> authenticated student ID -> database query
```

rather than:

```text
client supplied studentId -> database query
```

### 13.5 Authorization Example

A request to modify another student's record must require Admin authorization. A Student request must be restricted to that student's own data.

---

## 14. Validation Design

### 14.1 Client-Side Validation

Used for immediate user feedback:

- Required fields.
- Email format.
- Course values.
- Minimum-credit display.

### 14.2 Server-Side Validation

Used for actual enforcement:

- Required data.
- Role permissions.
- Course existence.
- Mode validity.
- Credits validity.
- Registration status.
- Minimum-credit requirement.
- Immutable enrolment number.

### 14.3 Database Validation

Used as the final integrity layer:

- Primary keys.
- Unique constraints.
- Foreign keys.
- Check constraints.
- Not-null constraints where required.

This creates three defense layers:

```text
UI validation
     ↓
API validation
     ↓
Database constraints
```

---

## 15. Concurrency and Consistency Design

Potential concurrency cases include two browser tabs attempting submission or an Admin modifying a course while a student is submitting.

The server must not rely on previously cached client values for final registration validation.

For submission:

1. Lock the registration row.
2. Read current course-credit values.
3. Read current minimum-credit setting.
4. Calculate total.
5. Validate.
6. Commit submission.

If the system later introduces registration periods and course offering versions, the registration should store the period/offering identity to ensure historical records remain stable.

---

## 16. Logging and Monitoring Design

The baseline system should log:

- Authentication failures.
- Application errors.
- PDF-service failures.
- Important Admin operations where practical.

Logs must not contain plaintext passwords, JWTs, or other secret credentials.

A future production version should add an audit table containing:

```text
actor_id
actor_role
action
entity_type
entity_id
timestamp
summary
```

---

## 17. Testing Design

### 17.1 Unit Testing

Candidate unit-test modules:

- Password/hash utility.
- JWT utility.
- Field validation.
- Credit calculation.
- Registration-state validation.
- PDF data preparation.

### 17.2 API Integration Testing

Test:

- Authentication.
- Authorization.
- Student CRUD.
- Course CRUD.
- Settings.
- Draft save.
- Registration submission.
- PDF API integration.

### 17.3 UI Testing

Test:

- Login mode selection.
- Student profile editing.
- Course selection.
- Credit display.
- Submission blocking.
- Submitted-state lock.
- PDF download.
- Admin CRUD forms.

### 17.4 Security Testing

At minimum test:

- Unauthenticated API access.
- Student access to Admin APIs.
- Student modification of enrolment number through crafted requests.
- IDOR-style access to another student's profile/registration.
- Invalid uploaded file.
- SQL injection inputs.
- Malformed JWT.

---

## 18. Failure Scenarios and Recovery

| Failure | Expected Behavior |
|---|---|
| PostgreSQL unavailable | API reports service failure; application does not silently lose data |
| PDF service unavailable | PDF request fails gracefully; registration remains intact |
| Invalid JWT | 401 response; client redirects to login as appropriate |
| Expired JWT | 401 response; user must authenticate again |
| Duplicate enrolment number | 409/validation error |
| Duplicate course number | 409/validation error |
| Minimum credit not met | Registration remains DRAFT |
| Submit already-submitted registration | No destructive change; return current state/error |
| Invalid course ID | Validation error |
| Unsupported image | Upload rejected |

---

## 19. Scalability Considerations

The baseline system is suitable for small to medium institutional deployments. For larger installations, the design can be extended with:

- Pagination for students/courses.
- Database indexes for search.
- Redis/session caching if required.
- Asynchronous PDF jobs for large reports.
- Object storage for profile pictures.
- Horizontal API instances behind a load balancer.
- Centralized logging.
- Database read replicas for reporting.

The separation of the PDF service already provides a natural boundary for scaling report generation independently.

---

## 20. Backup and Recovery

Production deployments should implement:

1. Scheduled PostgreSQL backups.
2. Tested restore procedures.
3. Persistent storage for profile images.
4. Backup of environment/configuration metadata excluding secrets where possible.
5. Retention policies consistent with institutional requirements.

Registration data should be considered official academic data and should not rely solely on browser/local-storage copies.

---

## 21. Configuration Design

Example environment variables:

```text
DATABASE_URL=postgresql://...
JWT_SECRET=...
JWT_EXPIRES_IN=...
PORT=5000
PDF_SERVICE_URL=http://localhost:5001
CLIENT_ORIGIN=http://localhost:5173
UPLOAD_DIR=uploads
MAX_UPLOAD_BYTES=3145728
```

The exact names may vary, but configuration should be externalized from source code.

---

## 22. Detailed User Flow

### 22.1 Admin Flow

```text
Admin Login
    |
    v
Admin Dashboard
    |
    +--> Students
    |      +--> Add
    |      +--> Edit
    |      +--> Delete
    |
    +--> Courses
    |      +--> Add
    |      +--> Edit
    |      +--> Delete
    |
    +--> Settings
    |      +--> Minimum Credits
    |
    +--> Reports
           +--> Students PDF
           +--> Courses PDF
```

### 22.2 Student Flow

```text
Student Login
     |
     v
Student Dashboard
     |
     +--> View Profile
     |      +--> Update Email
     |      +--> Update Phone
     |      +--> Update Picture
     |
     +--> Course Registration
            |
            +--> View Admin Courses
            +--> Select Courses
            +--> Calculate Credits
            +--> Save Draft
            +--> Submit
                   |
                   +--> credits < minimum --> reject
                   |
                   +--> credits >= minimum
                              |
                              v
                           SUBMITTED
                              |
                              v
                       Download PDF
```

---

## 23. Design Decisions and Rationale

### 23.1 Why PERN

PERN provides a consistent JavaScript/TypeScript-oriented development stack across browser and server while PostgreSQL provides strong relational integrity for student/course/registration relationships.

### 23.2 Why PostgreSQL

The domain is highly relational. Students, courses, registrations, and registration-course associations benefit from foreign keys, unique constraints, transactions, and aggregate queries.

### 23.3 Why Separate Python PDF Service

The requirement explicitly calls for ReportLab. Instead of replacing the Node/Express application with Python, the design keeps business logic in the requested PERN stack and isolates ReportLab behind a small HTTP service.

### 23.4 Why Server-Side Credit Validation

A browser can be modified by a user. Therefore, the browser's displayed total cannot be trusted to authorize submission. The Node.js API recalculates the total using current PostgreSQL data.

### 23.5 Why Immutable Enrolment Number

The enrolment number is the student's institutional identity and login identifier. Allowing students to change it would create identity ambiguity and could invalidate references or audit information. The design therefore prevents both UI-level and API-level modification.

---

## 24. Future Design Extensions

A production-ready academic system may extend the schema as follows:

```text
Academic Year
     |
     +--> Semester / Registration Period
              |
              +--> Course Offering
              |       |
              |       +--> Course
              |
              +--> Student Registration
```

This would allow the same student to register for multiple semesters while preserving historical course and credit values.

Additional future entities may include:

- Departments.
- Programs.
- Faculty.
- Course prerequisites.
- Course capacity.
- Timetable slots.
- Registration approvals.
- Audit logs.
- Notifications.

---

## 25. Implementation Checklist

### Backend

- [ ] Configure PostgreSQL.
- [ ] Apply schema migrations/schema.sql.
- [ ] Seed initial Admin.
- [ ] Configure JWT secret.
- [ ] Configure CORS.
- [ ] Configure secure password hashing.
- [ ] Implement validation.
- [ ] Implement role middleware.
- [ ] Implement Student CRUD.
- [ ] Implement Course CRUD.
- [ ] Implement Settings.
- [ ] Implement Student self-service.
- [ ] Implement draft registration transaction.
- [ ] Implement submission transaction.
- [ ] Implement PDF-service client.

### Frontend

- [ ] Login screen.
- [ ] Auth state management.
- [ ] Protected routes.
- [ ] Admin dashboard.
- [ ] Student CRUD forms.
- [ ] Course CRUD forms.
- [ ] Settings form.
- [ ] Student profile.
- [ ] Profile-image upload.
- [ ] Course selection.
- [ ] Credit summary.
- [ ] Submission state.
- [ ] PDF download.

### PDF Service

- [ ] Flask endpoint.
- [ ] Request validation.
- [ ] Student report.
- [ ] Course report.
- [ ] Registration report.
- [ ] PDF response headers.
- [ ] Error handling.

### Security

- [ ] No plaintext passwords.
- [ ] No secrets in repository.
- [ ] Server-side authorization.
- [ ] Parameterized SQL.
- [ ] Upload restrictions.
- [ ] Input validation.
- [ ] Error sanitization.

---

## 26. Conclusion

The proposed design provides a modular PERN-based architecture with PostgreSQL as the authoritative data store, Express/Node.js as the secure application layer, React as the user interface, and an isolated Python/ReportLab service for document generation.

The design explicitly protects the most important business rules: role separation, immutable enrolment numbers, Admin-controlled courses and minimum credits, server-authoritative credit validation, transactional registration submission, and read-only submitted registrations.
