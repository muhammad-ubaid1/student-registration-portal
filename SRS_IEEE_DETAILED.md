# Software Requirements Specification (SRS)
## Student Registration Portal

**Document No.:** SRP-SRS-001  
**Version:** 2.0  
**Status:** Baseline  
**Style:** IEEE 830 / ISO/IEC/IEEE 29148-inspired

---

## 1. Introduction

### 1.1 Purpose

This Software Requirements Specification defines the functional, non-functional, data, interface, security, and operational requirements for a web-based Student Registration Portal. The purpose of the portal is to digitize student account administration, course management, and semester course registration.

The system has two principal roles:

1. **Administrator** – manages students, courses, and registration rules and generates reports.
2. **Student** – authenticates using an enrolment number and password, views and updates permitted profile information, selects courses, submits registration, and downloads the final registration document.

This document is intended for developers, testers, database designers, project supervisors, system administrators, and other stakeholders involved in implementation or evaluation of the system.

### 1.2 Scope

The Student Registration Portal will provide a centralized web interface for maintaining student and course information and performing course registration.

The scope includes:

- Role-based authentication for Admin and Student users.
- Student creation, modification, viewing, and deletion by Admin.
- Immutable student enrolment numbers.
- Student profile management with restricted student self-edit permissions.
- Course creation, modification, viewing, and deletion by Admin.
- Course attributes including course number, course name, mode, and credits.
- Administrator configuration of the minimum credit requirement.
- Student course selection and draft registration.
- Validation of minimum required credits before submission.
- Finalization and locking of submitted registrations.
- Student registration PDF generation.
- Admin student-list and course-list PDF generation.
- PostgreSQL persistence.
- REST-based communication between frontend and backend.
- ReportLab-based PDF generation through a dedicated Python service.

The following are outside the initial scope unless added in a future release:

- Online fee payment.
- Attendance management.
- Examination/result management.
- Faculty portal.
- Automatic timetable conflict resolution.
- University Single Sign-On integration.
- SMS/email notification gateway.

### 1.3 Intended Audience

| Audience | Primary Use of Document |
|---|---|
| Project Supervisor | Understand scope and acceptance criteria |
| Developers | Implement functional and technical requirements |
| Database Designer | Implement schema and integrity constraints |
| UI/UX Developer | Implement screens and user workflows |
| QA/Test Engineer | Derive test cases and acceptance tests |
| System Administrator | Configure and deploy the application |
| End User | Understand supported capabilities and restrictions |

### 1.4 Definitions and Acronyms

| Term | Definition |
|---|---|
| Admin | User with authority to manage students, courses, and system settings |
| Student | Registered user who can view profile and register courses |
| Enrolment Number | Unique student identifier used for student authentication |
| Course Number | Unique identifier assigned to a course |
| Mode | Course mode represented by A, B, or C |
| Credit | Academic credit value assigned to a course |
| Registration | A student's collection of selected courses for a registration period |
| Draft | Registration that has not yet been submitted |
| Submitted | Registration that has been finalized and made read-only to the student |
| RBAC | Role-Based Access Control |
| JWT | JSON Web Token |
| REST | Representational State Transfer |
| PERN | PostgreSQL, Express.js, React, Node.js |
| PDF | Portable Document Format |
| ReportLab | Python library used to generate PDF documents |

### 1.5 References

This SRS follows the structure and intent of IEEE-style software requirements documentation and is intended to be compatible with the principles of IEEE 830 and ISO/IEC/IEEE 29148.

---

## 2. Overall Description

### 2.1 Product Perspective

The portal is a browser-based client-server system. The main application uses the PERN technology stack:

```text
React Frontend
      |
      | HTTP/JSON + JWT
      v
Express / Node.js API
      |
      +---------------------+
      |                     |
      | SQL                 | HTTP
      v                     v
PostgreSQL          Python PDF Service
                    (ReportLab)
```

The React application is responsible for presentation and user interaction. The Express/Node.js application is responsible for authentication, authorization, validation, business rules, database interaction, and coordination of PDF generation. PostgreSQL is the system of record. The Python service is deliberately limited to PDF generation.

### 2.2 Product Functions

At a high level, the system shall provide:

**Authentication**
- Admin login.
- Student login using enrolment number and password.
- Logout and token/session invalidation on the client.
- Role-aware route protection.

**Administration**
- Student CRUD operations.
- Course CRUD operations.
- Minimum registration credit configuration.
- Student PDF report.
- Course PDF report.

**Student Services**
- View complete profile.
- Update email, phone, and profile picture.
- View available courses.
- Select and deselect courses.
- View total selected credits.
- Save registration draft.
- Submit registration after satisfying minimum credits.
- Download final registration PDF.

### 2.3 User Characteristics

#### 2.3.1 Administrator

Administrators are expected to have basic computer and web application skills. They are trusted users and are given elevated privileges. Admin operations can affect many student records; therefore, validation and authorization are mandatory.

#### 2.3.2 Student

Students are regular portal users expected to have basic browser skills. Their permissions are deliberately restricted to prevent unauthorized modification of academic identity or course-management data.

### 2.4 Operating Environment

The system is intended to operate in the following environment:

**Client**
- Modern Chromium-, Firefox-, Safari-, or Edge-based browser.
- Desktop and mobile responsive layouts.
- JavaScript enabled.

**Server**
- Node.js runtime.
- Express.js application.
- PostgreSQL database.
- Python 3.x runtime for PDF service.
- File system or persistent storage for uploaded profile images.

### 2.5 Design and Implementation Constraints

1. PostgreSQL shall be used as the relational database.
2. React shall be used for the frontend UI.
3. Express.js running on Node.js shall expose the application API.
4. Passwords shall not be stored in plaintext.
5. Enrolment numbers shall be immutable after student creation.
6. Students shall not have administrative capabilities.
7. Course registration submission shall be validated on the server using authoritative database values.
8. ReportLab shall be used for requested PDF generation.
9. Submitted registrations shall not be editable through the student interface.

### 2.6 Assumptions and Dependencies

- A student is identified uniquely by enrolment number.
- Course numbers are unique.
- A student can have at most one registration record for the active registration period in the current baseline implementation.
- The minimum-credit setting applies globally in the current baseline.
- Course mode is one of A, B, or C.
- The server has access to the PDF-generation service when a PDF is requested.
- Database availability is required for authentication and all protected operations.

---

## 3. External Interface Requirements

### 3.1 User Interface Requirements

The UI shall provide separate experiences for the two roles.

#### 3.1.1 Login Interface

The login page shall provide a role selector or clearly separated login options:

```text
+-----------------------------------+
| Student Registration Portal       |
|                                   |
| [ Student ] [ Admin ]             |
|                                   |
| Student:                          |
| Enrolment Number: [___________]   |
| Password:         [___________]   |
|                                   |
|              [ Login ]            |
+-----------------------------------+
```

For Admin login, administrative credentials shall be used instead of enrolment number.

#### 3.1.2 Student Dashboard

The student dashboard shall contain:

- Profile summary.
- Profile picture.
- Enrolment number displayed as read-only.
- Editable email field.
- Editable phone field.
- Course selection area.
- Total selected credits.
- Minimum required credits.
- Registration status.
- Save Draft action.
- Submit Registration action.
- Download Registration PDF action when submitted.
- Logout action.

#### 3.1.3 Admin Dashboard

The admin dashboard shall provide navigation or sections for:

- Student management.
- Course management.
- Minimum credit setting.
- PDF/report generation.
- Logout.

### 3.2 Hardware Interfaces

No specialized hardware is required. The system shall operate using standard computers, laptops, tablets, or smartphones capable of running a supported web browser.

### 3.3 Software Interfaces

The system shall interface with:

1. PostgreSQL database.
2. Internal Python/ReportLab PDF service.
3. Web browser via HTTP/HTTPS.

### 3.4 Communication Interfaces

- HTTP/HTTPS shall be used for client-server communication.
- JSON shall be used for normal API requests/responses.
- Bearer authentication shall be used for JWT-protected requests.
- Multipart form-data shall be used for profile-picture uploads.
- PDF endpoints shall return `application/pdf`.

---

## 4. Functional Requirements

### 4.1 Authentication and Authorization

**FR-AUTH-01** The system shall allow a user to select either Student or Admin login mode.

**FR-AUTH-02** Student authentication shall require enrolment number and password.

**FR-AUTH-03** Admin authentication shall require administrative credentials.

**FR-AUTH-04** The server shall verify credentials before issuing an authenticated token/session.

**FR-AUTH-05** Password comparison shall use a secure password-hashing mechanism.

**FR-AUTH-06** Every protected API endpoint shall verify authentication.

**FR-AUTH-07** Administrative endpoints shall reject non-Admin users.

**FR-AUTH-08** Student endpoints shall reject Admin-only operations where inappropriate.

**FR-AUTH-09** Invalid credentials shall produce an appropriate error without revealing whether a particular credential component exists.

### 4.2 Student Management

**FR-STU-01** Admin shall be able to create a student.

**FR-STU-02** Student creation shall include, at minimum:
- Enrolment number.
- Password.
- Email.
- Phone number.
- Full name.

**FR-STU-03** The system shall support additional profile fields such as father/guardian name, date of birth, gender, address, program, semester, and profile picture where configured by the application.

**FR-STU-04** Enrolment number shall be unique.

**FR-STU-05** Email shall be unique where email uniqueness is enforced by the database.

**FR-STU-06** Admin shall be able to view student information.

**FR-STU-07** Admin shall be able to modify all supported student details except the immutable enrolment number.

**FR-STU-08** Admin shall be able to delete a student subject to database referential-integrity rules.

**FR-STU-09** Student deletion shall not permit deletion of another administrator or unrelated account.

**FR-STU-10** Student passwords shall never be exposed in list or profile responses.

### 4.3 Student Self-Service Profile

**FR-PROF-01** A logged-in student shall be able to view their complete profile.

**FR-PROF-02** Enrolment number shall be displayed but shall not be editable.

**FR-PROF-03** Student shall be able to update email.

**FR-PROF-04** Student shall be able to update phone number.

**FR-PROF-05** Student shall be able to upload or replace a profile picture.

**FR-PROF-06** Student shall not be able to modify protected academic identity fields through the self-service API.

**FR-PROF-07** Profile picture uploads shall be validated for supported file type and configured size limit.

### 4.4 Course Management

**FR-COURSE-01** Admin shall be able to create a course.

**FR-COURSE-02** A course shall contain:
- Course number.
- Course name.
- Mode.
- Credits.

**FR-COURSE-03** Mode shall be restricted to A, B, or C.

**FR-COURSE-04** Course number shall be unique.

**FR-COURSE-05** Credits shall be a positive numeric value within configured limits.

**FR-COURSE-06** Admin shall be able to view courses.

**FR-COURSE-07** Admin shall be able to modify course details.

**FR-COURSE-08** Admin shall be able to delete courses according to registration referential-integrity rules.

**FR-COURSE-09** Students shall see courses made available by Admin and shall not see courses that do not exist in the course catalog.

### 4.5 Minimum Credit Configuration

**FR-SETTING-01** Admin shall be able to configure the minimum registration credit requirement.

**FR-SETTING-02** The minimum credit value shall be positive.

**FR-SETTING-03** Students shall receive the current minimum-credit requirement when loading registration information.

**FR-SETTING-04** The server shall use the current database setting at submission time.

### 4.6 Course Registration

**FR-REG-01** Student shall be able to view all courses available for registration.

**FR-REG-02** Student shall be able to select a course.

**FR-REG-03** Student shall be able to deselect an unsubmitted course.

**FR-REG-04** Duplicate courses shall not be possible in one registration.

**FR-REG-05** System shall calculate selected total credits.

**FR-REG-06** Student shall be able to save a draft registration.

**FR-REG-07** Save operations shall validate that each selected course exists and is eligible.

**FR-REG-08** The client shall provide immediate feedback when selected credits are below or above the requirement.

**FR-REG-09** Client-side credit calculation shall not be considered authoritative for final submission.

**FR-REG-10** On submit, the server shall query authoritative course-credit values from PostgreSQL.

**FR-REG-11** The system shall permit submission only when:

```text
Total Credits >= Minimum Required Credits
```

**FR-REG-12** The system shall reject submission when the credit requirement is not met.

**FR-REG-13** The system shall reject invalid/nonexistent course IDs.

**FR-REG-14** A successful submission shall change registration status to `SUBMITTED`.

**FR-REG-15** After submission, the student shall not be able to modify the registration through student APIs/UI.

**FR-REG-16** Repeated submission requests for an already submitted registration shall be safely rejected or treated as idempotent without changing registered courses unexpectedly.

### 4.7 Student PDF Generation

**FR-PDF-01** A student with a submitted registration shall be able to request a registration PDF.

**FR-PDF-02** The registration PDF shall contain:
- Student name.
- Enrolment number.
- Relevant profile information.
- Registration status/date.
- Registered course number.
- Registered course name.
- Course mode.
- Course credits.
- Total registered credits.

**FR-PDF-03** The generated file shall be returned as a PDF download.

**FR-PDF-04** The PDF shall be generated using ReportLab.

### 4.8 Admin PDF Reports

**FR-PDF-05** Admin shall be able to generate a student report PDF.

**FR-PDF-06** The student report shall include appropriate non-sensitive student fields such as enrolment number, name, email, phone, program, and semester, based on the report schema.

**FR-PDF-07** Admin shall be able to generate a course report PDF.

**FR-PDF-08** The course report shall include course number, course name, mode, and credits.

**FR-PDF-09** Admin reports shall be inaccessible to Student users.

### 4.9 Error Handling

**FR-ERR-01** Invalid input shall return a validation error.

**FR-ERR-02** Unauthorized requests shall return an authentication/authorization error.

**FR-ERR-03** Missing resources shall return a not-found response.

**FR-ERR-04** Database or internal processing failures shall return a generic internal error without exposing stack traces or sensitive implementation details to clients.

**FR-ERR-05** The frontend shall display human-readable error messages.

---

## 5. Non-Functional Requirements

### 5.1 Security

**NFR-SEC-01** Passwords shall be hashed using bcrypt or an equivalent password hashing algorithm.

**NFR-SEC-02** Password hashes shall never be returned to the frontend.

**NFR-SEC-03** Role-based authorization shall be applied server-side.

**NFR-SEC-04** SQL queries shall use parameterized statements.

**NFR-SEC-05** JWT secrets and database credentials shall be stored outside source code, preferably in environment variables or a secure secret store.

**NFR-SEC-06** Profile uploads shall be type-checked and size-limited.

**NFR-SEC-07** The server shall validate all values received from the client even when the UI performs client-side validation.

**NFR-SEC-08** Security middleware such as HTTP security headers shall be enabled where applicable.

### 5.2 Performance

**NFR-PERF-01** Common CRUD operations should normally complete within an acceptable interactive-web response time under expected load.

**NFR-PERF-02** PostgreSQL connection pooling shall be used rather than creating a new connection for every request.

**NFR-PERF-03** Frequently queried identifiers shall be indexed through primary/unique keys.

**NFR-PERF-04** PDF generation shall not block unrelated application requests longer than necessary.

### 5.3 Reliability and Integrity

**NFR-REL-01** Student and course data shall be protected by database constraints.

**NFR-REL-02** Registration updates shall use database transactions where multiple related rows are changed.

**NFR-REL-03** Registration submission shall verify authoritative database values in a transaction.

**NFR-REL-04** Referential integrity shall prevent orphaned registration-course records.

### 5.4 Usability

**NFR-USE-01** The interface shall provide clear labels for all required fields.

**NFR-USE-02** Required fields shall provide validation feedback.

**NFR-USE-03** Read-only fields such as enrolment number shall have a clearly non-editable appearance.

**NFR-USE-04** The registration screen shall display total selected credits and minimum required credits.

**NFR-USE-05** Submission shall be disabled or clearly blocked until the credit requirement is satisfied.

### 5.5 Maintainability

**NFR-MNT-01** Authentication, routes, validation, database logic, and PDF integration shall be modular.

**NFR-MNT-02** Environment-specific configuration shall not be hard-coded.

**NFR-MNT-03** API response formats shall be reasonably consistent.

**NFR-MNT-04** Business-critical rules such as minimum-credit validation shall be implemented server-side.

### 5.6 Portability

**NFR-PORT-01** The frontend shall work on current mainstream browsers.

**NFR-PORT-02** Backend services shall run on operating systems supported by Node.js and Python.

**NFR-PORT-03** PostgreSQL shall be the persistence layer independent of frontend deployment platform.

### 5.7 Privacy

**NFR-PRIV-01** Student data shall be accessible only to authorized users.

**NFR-PRIV-02** APIs shall return only fields necessary for the operation being performed.

**NFR-PRIV-03** Generated reports shall not include passwords or other authentication secrets.

---

## 6. Data Requirements

### 6.1 Core Entities

| Entity | Purpose |
|---|---|
| Admin | Stores administrator credentials and identity |
| Student | Stores student identity and permitted profile information |
| Course | Stores course catalog data |
| System Setting | Stores global registration settings such as minimum credits |
| Registration | Represents one student's registration state |
| Registration Course | Associates courses with a registration |

### 6.2 Data Integrity Rules

1. Enrolment number must be unique.
2. Course number must be unique.
3. Mode must be one of A, B, or C.
4. Credits must be positive.
5. A registration-course association must be unique within a registration.
6. Registration status must be from a controlled set such as `DRAFT` or `SUBMITTED`.
7. A student should not have multiple active registration records when the product rule is one registration per period.
8. Deleting a course with an existing submitted registration requires a defined referential-integrity policy; the preferred production policy is logical deactivation rather than destructive deletion.

### 6.3 Data Validation

**Student**
- Enrolment number: required, unique, length/format validated.
- Email: required, syntactically valid.
- Phone: required or conditionally required based on deployment policy.
- Name: required.

**Course**
- Course number: required, unique.
- Course name: required.
- Mode: A/B/C only.
- Credits: positive number.

**System Settings**
- Minimum credits: positive integer or decimal according to academic policy.

---

## 7. Use Case Model

### 7.1 Use Case Summary

| ID | Use Case | Actor |
|---|---|---|
| UC-01 | Admin Login | Admin |
| UC-02 | Student Login | Student |
| UC-03 | Add Student | Admin |
| UC-04 | Modify Student | Admin |
| UC-05 | Delete Student | Admin |
| UC-06 | Add Course | Admin |
| UC-07 | Modify Course | Admin |
| UC-08 | Delete Course | Admin |
| UC-09 | Configure Minimum Credits | Admin |
| UC-10 | Generate Student PDF | Admin |
| UC-11 | Generate Course PDF | Admin |
| UC-12 | View Student Profile | Student |
| UC-13 | Update Student Profile | Student |
| UC-14 | Select Courses | Student |
| UC-15 | Save Registration Draft | Student |
| UC-16 | Submit Registration | Student |
| UC-17 | Download Registration PDF | Student |

### 7.2 UC-16 Submit Registration

**Primary Actor:** Student  
**Preconditions:** Student is authenticated; registration exists; one or more courses are selected.  
**Postconditions:** Registration is marked `SUBMITTED` if minimum credits are satisfied.

**Main Flow:**
1. Student selects Submit.
2. Client sends submission request.
3. Server authenticates student.
4. Server loads the current registration and locks the relevant registration record.
5. Server loads selected course credits from PostgreSQL.
6. Server calculates total credits.
7. Server loads minimum required credits.
8. Server compares total with the minimum.
9. If sufficient, server marks registration as submitted.
10. Server commits transaction.
11. Client displays submitted status.
12. Student receives PDF-download option.

**Alternative Flow A – Minimum not met:**
- Server rejects submission.
- Registration remains `DRAFT`.
- Client displays required and selected credit totals.

**Alternative Flow B – Invalid course:**
- Server rejects the request.
- Registration is not submitted.
- Client displays an error.

---

## 8. Business Rules

**BR-01** A student's enrolment number is immutable after account creation.

**BR-02** Only Admin can create students.

**BR-03** Only Admin can create, modify, or remove courses.

**BR-04** Only Admin can configure minimum registration credits.

**BR-05** Student profile self-edit is limited to email, phone, and profile picture in the baseline requirements.

**BR-06** Only courses present in the Admin-maintained catalog can be registered.

**BR-07** A student cannot submit registration below the configured minimum credits.

**BR-08** Submitted registrations are read-only to students.

**BR-09** The server, not the browser, is authoritative for final credit validation.

**BR-10** PDF contents must be generated from authoritative application/database data.

---

## 9. Verification and Acceptance Requirements

### 9.1 Authentication Tests

- Valid Admin credentials permit Admin login.
- Valid Student credentials permit Student login.
- Invalid password is rejected.
- Student token cannot access Admin APIs.
- Unauthenticated requests cannot access protected APIs.

### 9.2 Student Management Tests

- Duplicate enrolment numbers are rejected.
- Student can be created by Admin.
- Admin can modify student details.
- Enrolment number remains unchanged after modification.
- Student cannot modify enrolment number through a crafted API request.
- Deleted student cannot authenticate afterward.

### 9.3 Course Tests

- Invalid mode is rejected.
- Duplicate course number is rejected.
- Valid course can be created, edited, and removed by Admin.
- Student receives the current course catalog.

### 9.4 Registration Tests

- Selected courses produce the correct total credits.
- Draft can be saved.
- Submission below minimum is rejected.
- Submission at exactly minimum is accepted.
- Submission above minimum is accepted.
- Submitted registration becomes read-only.
- Duplicate course selection is impossible or rejected.

### 9.5 PDF Tests

- Student registration PDF contains correct student and course data.
- Admin student PDF contains expected student report fields.
- Admin course PDF contains expected course fields.
- Generated response has PDF content type.
- PDF service failure results in an understandable application error.

---

## 10. Traceability Matrix

| Requirement Group | Design Area | Test Area |
|---|---|---|
| Authentication | Auth middleware / Login | Authentication tests |
| Student CRUD | Admin API / Student table | Student-management tests |
| Immutable enrolment | Validation + DB model | Security/integrity tests |
| Course CRUD | Course API / Course table | Course tests |
| Minimum credits | Settings API / Registration service | Registration tests |
| Student profile | Student API / Student UI | Profile tests |
| Registration | Registration API / DB transaction | Registration tests |
| Student PDF | PDF coordinator + ReportLab service | PDF tests |
| Admin PDFs | Admin API + ReportLab service | PDF tests |

---

## 11. Future Enhancements

Potential future versions may add:

- Registration periods/semesters and historical registrations.
- Course capacity and waitlists.
- Prerequisite validation.
- Timetable conflict detection.
- Faculty/department administration.
- Email confirmations.
- Audit logs for Admin actions.
- Password reset.
- Multi-admin permission levels.
- Search, sorting, pagination, and advanced reports.
- Database backup and restore procedures.

---

## 12. Acceptance Statement

The baseline implementation shall be considered complete when all mandatory functional requirements are implemented, role boundaries are enforced server-side, database integrity is maintained, minimum-credit validation is authoritative at submission time, and all three requested PDF categories can be generated through ReportLab.
