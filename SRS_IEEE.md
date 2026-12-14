# Software Requirements Specification (SRS)
## Student Registration Portal

**Document style:** IEEE 830/29148-inspired concise SRS  
**Version:** 1.0

### 1. Introduction

#### 1.1 Purpose
This document specifies a web-based Student Registration Portal that allows administrators to manage student accounts, courses, and registration rules, while allowing students to maintain permitted profile information and register for available courses.

#### 1.2 Scope
The system provides two authenticated roles: **Admin** and **Student**. PostgreSQL stores persistent data. An Express/Node.js API provides business rules and role-based authorization. A React client provides the user interface. ReportLab is used for PDF generation through a small Python service.

#### 1.3 Definitions
- **Enrolment Number:** Unique, immutable student identifier used for student login.
- **Mode:** Course delivery/registration mode represented by A, B, or C.
- **Minimum Credits:** Credit threshold configured by an administrator; a student cannot submit a registration below this threshold.
- **Draft:** A registration that can still be modified.
- **Submitted:** A finalized registration that is read-only to the student.

### 2. Overall Description

#### 2.1 Product Perspective
The portal is a client-server web application composed of a React frontend, Express/Node.js backend, PostgreSQL database, and ReportLab PDF generation service.

#### 2.2 User Classes
**Administrator:** Manages student records, course catalog, and minimum credit requirement; generates student/course reports.  
**Student:** Logs in with enrolment number and password; views profile; changes email, phone, and profile picture; selects courses; submits registration; downloads final registration PDF.

#### 2.3 Operating Environment
Modern desktop/mobile web browser; Node.js server; PostgreSQL 14+; Python 3.10+ for PDF service.

#### 2.4 Constraints
- Student enrolment number must not be editable.
- Only administrators may create, modify, or delete students and courses.
- Students may not change their academic/profile fields other than email, phone, and profile picture.
- Registration submission requires total selected credits to be at least the configured minimum.
- Submitted registrations cannot be changed through the student interface.

### 3. Functional Requirements

**FR-01 Authentication:** The system shall support separate Student and Admin login modes and issue an authenticated session token after successful login.

**FR-02 Student management:** Admin shall create, view, modify, and delete students. Student creation shall include enrolment number, password, email, phone, and full name; additional profile details shall be editable by Admin.

**FR-03 Immutable enrolment:** The system shall prevent modification of an existing student's enrolment number.

**FR-04 Course management:** Admin shall add, view, modify, and delete courses containing course number, course name, mode (A/B/C), and credits.

**FR-05 Registration rule:** Admin shall configure the minimum registration credits.

**FR-06 Student profile:** Student shall view the complete profile and may update only email, phone, and profile picture.

**FR-07 Course visibility:** Student shall see all courses currently created by Admin.

**FR-08 Course selection:** Student shall select/deselect courses in a draft registration, subject to available course existence and duplicate prevention.

**FR-09 Submission validation:** The system shall calculate total selected credits and permit submission only when total credits are greater than or equal to the Admin-defined minimum.

**FR-10 Finalization:** Once submitted, the registration status shall change to SUBMITTED and student course selection shall become read-only.

**FR-11 Student PDF:** After submission, Student shall download a PDF containing student details and registered course details using ReportLab.

**FR-12 Admin reports:** Admin shall download separate PDF reports for students and courses using ReportLab.

### 4. Non-Functional Requirements

**NFR-01 Security:** Passwords shall be stored as bcrypt hashes; API endpoints shall enforce authentication and role-based authorization; SQL shall use parameterized queries.

**NFR-02 Integrity:** PostgreSQL constraints shall enforce unique enrolment numbers, unique emails, unique course numbers, valid course modes, and unique student-registration relationships.

**NFR-03 Usability:** The UI shall provide clear validation messages, disabled/locked states, and responsive layouts for common screen sizes.

**NFR-04 Availability:** The system should recover cleanly from service/database errors and return meaningful HTTP error responses.

**NFR-05 Maintainability:** Frontend, API, database, and PDF concerns shall remain modular so each can be developed and deployed independently.

**NFR-06 Performance:** Common CRUD and registration operations should execute through indexed database queries and connection pooling.

### 5. External Interface Requirements

**User Interface:** Browser-based React interface with distinct Admin and Student dashboards.  
**Database Interface:** PostgreSQL via node-postgres connection pool.  
**PDF Interface:** Internal HTTP API to the ReportLab service that accepts JSON data and returns `application/pdf` bytes.

### 6. Data Requirements

Core entities are `admins`, `students`, `courses`, `system_settings`, `registrations`, and `registration_courses`. A student has at most one registration record; each registration can contain zero or more distinct courses until submission.

### 7. Acceptance Criteria

The implementation is acceptable when an Admin can create/manage students and courses, set the minimum credits, and download both report types; and when a Student can log in, update permitted profile fields, select Admin-created courses, submit only after satisfying the minimum credit rule, and download the finalized registration PDF.
