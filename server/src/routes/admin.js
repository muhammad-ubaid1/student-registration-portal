import { Router } from 'express';
import multer from 'multer';
import { pool } from '../db.js';
import { hashPassword } from '../utils/auth.js';
import { generatePdf } from '../utils/pdf.js';
import { requireFields } from '../utils/validation.js';

const router = Router();

const upload = multer({
  dest: process.env.UPLOAD_DIR || 'uploads',
  limits: {
    fileSize: 3 * 1024 * 1024
  },
  fileFilter: (_req, file, cb) => {
    cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype));
  }
});

/* ============================================================
   STUDENTS
   ============================================================ */

router.get('/students', async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        id,
        enrolment_no,
        email,
        phone,
        full_name,
        father_name,
        date_of_birth,
        gender,
        address,
        department,
        semester,
        profile_picture,
        created_at,
        updated_at
      FROM students
      ORDER BY created_at DESC
    `);

    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: 'Could not load students.'
    });
  }
});

router.post('/students', async (req, res) => {
  const required = requireFields(
    req.body,
    ['enrolmentNo', 'password', 'email', 'fullName']
  );

  if (required.length) {
    return res.status(400).json({
      message: `Missing fields: ${required.join(', ')}`
    });
  }

  try {
    const {
      enrolmentNo,
      password,
      email,
      phone,
      fullName,
      fatherName,
      dateOfBirth,
      gender,
      address,
      department,
      semester
    } = req.body;

    const passwordHash = await hashPassword(password);

    const { rows } = await pool.query(`
      INSERT INTO students
      (
        enrolment_no,
        password_hash,
        email,
        phone,
        full_name,
        father_name,
        date_of_birth,
        gender,
        address,
        department,
        semester
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      RETURNING
        id,
        enrolment_no,
        email,
        phone,
        full_name,
        father_name,
        date_of_birth,
        gender,
        address,
        department,
        semester,
        profile_picture
    `, [
      enrolmentNo.trim(),
      passwordHash,
      email.trim(),
      phone || null,
      fullName.trim(),
      fatherName || null,
      dateOfBirth || null,
      gender || null,
      address || null,
      department || null,
      semester || null
    ]);

    res.status(201).json(rows[0]);
  } catch (error) {
    console.error(error);

    const conflict = error.code === '23505';

    res.status(conflict ? 409 : 500).json({
      message: conflict
        ? 'Enrolment number or email already exists.'
        : 'Could not create student.'
    });
  }
});

/* ============================================================
   STUDENT PDF
   ============================================================ */

router.get('/students/:id.pdf', async (req, res) => {
  try {
    /*
      IMPORTANT:
      profile_picture is fetched directly from PostgreSQL.
    */
    const { rows: studentRows } = await pool.query(`
      SELECT
        id,
        enrolment_no,
        email,
        phone,
        full_name,
        father_name,
        date_of_birth,
        gender,
        address,
        department,
        semester,
        profile_picture
      FROM students
      WHERE id = $1
    `, [req.params.id]);

    if (!studentRows[0]) {
      return res.status(404).json({
        message: 'Student not found.'
      });
    }

    const { rows: registrationRows } = await pool.query(`
      SELECT
        id,
        status,
        submitted_at
      FROM registrations
      WHERE student_id = $1
      ORDER BY id DESC
      LIMIT 1
    `, [req.params.id]);

    let registration = {
      status: 'NOT_STARTED',
      submittedAt: null,
      courses: []
    };

    if (registrationRows[0]) {
      const registrationRow = registrationRows[0];

      const { rows: courseRows } = await pool.query(`
        SELECT
          c.course_no,
          c.course_name,
          c.semester,
          rc.selected_mode AS mode,
          c.credits
        FROM registration_courses rc
        INNER JOIN courses c
          ON c.id = rc.course_id
        WHERE rc.registration_id = $1
        ORDER BY c.course_no
      `, [registrationRow.id]);

      registration = {
        status: registrationRow.status || 'NOT_STARTED',
        submittedAt: registrationRow.submitted_at,
        courses: courseRows.map((row) => ({
          courseNo: row.course_no,
          courseName: row.course_name,
          semester: row.semester,
          mode: row.mode,
          credits: row.credits
        }))
      };
    }

    const pdf = await generatePdf('student_detail', {
      student: studentRows[0],
      registration
    });

    res
      .contentType('application/pdf')
      .attachment(`${studentRows[0].enrolment_no}-details.pdf`)
      .send(pdf);
  } catch (error) {
    console.error(
      'Student detail PDF generation failed:',
      error
    );

    res.status(500).json({
      message: `Could not generate student PDF: ${error.message}`
    });
  }
});

/* ============================================================
   GET SINGLE STUDENT
   ============================================================ */

router.get('/students/:id', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        id,
        enrolment_no,
        email,
        phone,
        full_name,
        father_name,
        date_of_birth,
        gender,
        address,
        department,
        semester,
        profile_picture
      FROM students
      WHERE id = $1
    `, [req.params.id]);

    if (!rows[0]) {
      return res.status(404).json({
        message: 'Student not found.'
      });
    }

    res.json(rows[0]);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: 'Could not load student.'
    });
  }
});

/* ============================================================
   STUDENT DETAILS + REGISTERED COURSES
   ============================================================ */

router.get('/students/:id/details', async (req, res) => {
  try {
    const { rows: studentRows } = await pool.query(`
      SELECT
        id,
        enrolment_no,
        email,
        phone,
        full_name,
        father_name,
        date_of_birth,
        gender,
        address,
        department,
        semester,
        profile_picture
      FROM students
      WHERE id = $1
    `, [req.params.id]);

    if (!studentRows[0]) {
      return res.status(404).json({
        message: 'Student not found.'
      });
    }

    const { rows: registrationRows } = await pool.query(`
      SELECT
        r.id,
        r.status,
        r.submitted_at,
        c.id AS course_id,
        c.course_no,
        c.course_name,
        c.semester,
        c.credits,
        rc.selected_mode AS mode
      FROM registrations r
      LEFT JOIN registration_courses rc
        ON rc.registration_id = r.id
      LEFT JOIN courses c
        ON c.id = rc.course_id
      WHERE r.student_id = $1
      ORDER BY c.course_no
    `, [req.params.id]);

    const registration = registrationRows[0]
      ? {
          id: registrationRows[0].id,
          status: registrationRows[0].status,
          submitted_at: registrationRows[0].submitted_at,
          courses: registrationRows
            .filter((row) => row.course_id)
            .map((row) => ({
              id: row.course_id,
              course_no: row.course_no,
              course_name: row.course_name,
              semester: row.semester,
              credits: row.credits,
              mode: row.mode
            }))
        }
      : {
          id: null,
          status: 'NOT_STARTED',
          submitted_at: null,
          courses: []
        };

    registration.total_credits =
      registration.courses.reduce(
        (sum, course) => sum + Number(course.credits || 0),
        0
      );

    res.json({
      student: studentRows[0],
      registration
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: 'Could not load student details.'
    });
  }
});

/* ============================================================
   ADMIN EDIT REGISTERED COURSES
   ============================================================

   Request body:

   {
     "courses": [
       { "courseId": 1, "mode": "A" },
       { "courseId": 5, "mode": "B" }
     ]
   }

   Admin can modify both DRAFT and SUBMITTED registrations.
   ============================================================ */

router.put('/students/:id/registration', async (req, res) => {
  const rawCourses = Array.isArray(req.body.courses)
    ? req.body.courses
    : [];

  const courses = rawCourses.map((item) => ({
    courseId: Number(item.courseId),
    mode: String(item.mode || '').toUpperCase()
  }));

  /* Validate selected course IDs and modes */
  const seen = new Set();

  for (const course of courses) {
    if (
      !Number.isInteger(course.courseId) ||
      course.courseId <= 0
    ) {
      return res.status(400).json({
        message: 'Invalid course selected.'
      });
    }

    if (!['A', 'B', 'C'].includes(course.mode)) {
      return res.status(400).json({
        message: 'Each course must have mode A, B or C.'
      });
    }

    if (seen.has(course.courseId)) {
      return res.status(400).json({
        message: 'A course cannot be registered more than once.'
      });
    }

    seen.add(course.courseId);
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    /* --------------------------------------------------------
       Get student
       -------------------------------------------------------- */

    const { rows: studentRows } = await client.query(`
      SELECT
        id,
        semester,
        department
      FROM students
      WHERE id = $1
      FOR UPDATE
    `, [req.params.id]);

    if (!studentRows[0]) {
      await client.query('ROLLBACK');

      return res.status(404).json({
        message: 'Student not found.'
      });
    }

    const student = studentRows[0];
    const semester = Number(student.semester);
    const department = student.department || null;

    if (!semester) {
      await client.query('ROLLBACK');

      return res.status(400).json({
        message: 'Student semester is not configured.'
      });
    }

    /* --------------------------------------------------------
       Create registration if student does not have one
       -------------------------------------------------------- */

    await client.query(`
      INSERT INTO registrations (student_id)
      VALUES ($1)
      ON CONFLICT (student_id) DO NOTHING
    `, [req.params.id]);

    const { rows: registrationRows } = await client.query(`
      SELECT
        id,
        status,
        submitted_at
      FROM registrations
      WHERE student_id = $1
      FOR UPDATE
    `, [req.params.id]);

    const registration = registrationRows[0];

    /* --------------------------------------------------------
       Validate that every selected course belongs to this
       student's semester and department.
       -------------------------------------------------------- */

    if (courses.length > 0) {
      const courseIds = courses.map(
        (course) => course.courseId
      );

      const { rows: validCourses } = await client.query(`
        SELECT
          id,
          course_no,
          course_name,
          department,
          semester,
          credits
        FROM courses
        WHERE id = ANY($1::int[])
          AND semester = $2
          AND (
            $2 IN (1, 2)
            OR department = $3
          )
        ORDER BY course_no
      `, [
        courseIds,
        semester,
        department
      ]);

      if (validCourses.length !== courseIds.length) {
        await client.query('ROLLBACK');

        return res.status(400).json({
          message:
            'One or more selected courses are not valid for this student\'s semester and department.'
        });
      }
    }

    /* --------------------------------------------------------
       Replace registered courses
       -------------------------------------------------------- */

    await client.query(`
      DELETE FROM registration_courses
      WHERE registration_id = $1
    `, [registration.id]);

    for (const course of courses) {
      await client.query(`
        INSERT INTO registration_courses
        (
          registration_id,
          course_id,
          selected_mode
        )
        VALUES ($1, $2, $3)
      `, [
        registration.id,
        course.courseId,
        course.mode
      ]);
    }

    /* --------------------------------------------------------
       Update registration timestamp.
       Keep existing status unchanged.
       -------------------------------------------------------- */

    await client.query(`
      UPDATE registrations
      SET updated_at = NOW()
      WHERE id = $1
    `, [registration.id]);

    await client.query('COMMIT');

    /* --------------------------------------------------------
       Return the updated registration
       -------------------------------------------------------- */

    const { rows: updatedRows } = await pool.query(`
      SELECT
        r.id,
        r.status,
        r.submitted_at,
        c.id AS course_id,
        c.course_no,
        c.course_name,
        c.semester,
        c.credits,
        rc.selected_mode AS mode
      FROM registrations r
      LEFT JOIN registration_courses rc
        ON rc.registration_id = r.id
      LEFT JOIN courses c
        ON c.id = rc.course_id
      WHERE r.student_id = $1
      ORDER BY c.course_no
    `, [req.params.id]);

    const updatedRegistration = {
      id: updatedRows[0]?.id || registration.id,
      status:
        updatedRows[0]?.status ||
        registration.status ||
        'DRAFT',
      submitted_at:
        updatedRows[0]?.submitted_at ||
        registration.submitted_at ||
        null,
      courses: updatedRows
        .filter((row) => row.course_id)
        .map((row) => ({
          id: row.course_id,
          course_no: row.course_no,
          course_name: row.course_name,
          semester: row.semester,
          credits: row.credits,
          mode: row.mode
        }))
    };

    updatedRegistration.total_credits =
      updatedRegistration.courses.reduce(
        (sum, course) =>
          sum + Number(course.credits || 0),
        0
      );

    res.json({
      message: 'Registered courses updated successfully.',
      registration: updatedRegistration
    });
  } catch (error) {
    await client.query('ROLLBACK');

    console.error(
      'Admin registration update failed:',
      error
    );

    res.status(500).json({
      message: 'Could not update registered courses.'
    });
  } finally {
    client.release();
  }
});

/* ============================================================
   UPDATE STUDENT
   ============================================================ */

router.put('/students/:id', async (req, res) => {
  try {
    const {
      email,
      phone,
      fullName,
      fatherName,
      dateOfBirth,
      gender,
      address,
      department,
      semester,
      password
    } = req.body;

    const params = [
      email?.trim() || null,
      phone || null,
      fullName?.trim() || null,
      fatherName || null,
      dateOfBirth || null,
      gender || null,
      address || null,
      department || null,
      semester || null,
      req.params.id
    ];

    let query = `
      UPDATE students
      SET
        email = COALESCE($1, email),
        phone = $2,
        full_name = COALESCE($3, full_name),
        father_name = $4,
        date_of_birth = $5,
        gender = $6,
        address = $7,
        department = $8,
        semester = $9,
        updated_at = NOW()
      WHERE id = $10
      RETURNING
        id,
        enrolment_no,
        email,
        phone,
        full_name,
        father_name,
        date_of_birth,
        gender,
        address,
        department,
        semester,
        profile_picture
    `;

    if (password?.trim()) {
      const passwordHash =
        await hashPassword(password);

      query = `
        UPDATE students
        SET
          email = COALESCE($1, email),
          phone = $2,
          full_name = COALESCE($3, full_name),
          father_name = $4,
          date_of_birth = $5,
          gender = $6,
          address = $7,
          department = $8,
          semester = $9,
          password_hash = $11,
          updated_at = NOW()
        WHERE id = $10
        RETURNING
          id,
          enrolment_no,
          email,
          phone,
          full_name,
          father_name,
          date_of_birth,
          gender,
          address,
          department,
          semester,
          profile_picture
      `;

      params.push(passwordHash);
    }

    const { rows } =
      await pool.query(query, params);

    if (!rows[0]) {
      return res.status(404).json({
        message: 'Student not found.'
      });
    }

    res.json(rows[0]);
  } catch (error) {
    console.error(error);

    res.status(
      error.code === '23505' ? 409 : 500
    ).json({
      message:
        error.code === '23505'
          ? 'Email already exists.'
          : 'Could not update student.'
    });
  }
});

/* ============================================================
   ADMIN PROFILE PICTURE
   ============================================================ */

router.post(
  '/students/:id/photo',
  upload.single('profilePicture'),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          message:
            'Upload a JPEG, PNG, or WebP image up to 3 MB.'
        });
      }

      const relativePath =
        `/uploads/${req.file.filename}`;

      const { rows } = await pool.query(`
        UPDATE students
        SET
          profile_picture = $1,
          updated_at = NOW()
        WHERE id = $2
        RETURNING
          id,
          enrolment_no,
          email,
          phone,
          full_name,
          father_name,
          date_of_birth,
          gender,
          address,
          department,
          semester,
          profile_picture
      `, [
        relativePath,
        req.params.id
      ]);

      if (!rows[0]) {
        return res.status(404).json({
          message: 'Student not found.'
        });
      }

      res.json(rows[0]);
    } catch (error) {
      console.error(error);

      res.status(500).json({
        message: 'Could not update profile picture.'
      });
    }
  }
);

/* ============================================================
   DELETE STUDENT
   ============================================================ */

router.delete('/students/:id', async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      'DELETE FROM students WHERE id = $1',
      [req.params.id]
    );

    if (!rowCount) {
      return res.status(404).json({
        message: 'Student not found.'
      });
    }

    res.json({
      message: 'Student deleted.'
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: 'Could not delete student.'
    });
  }
});

/* ============================================================
   COURSES
   ============================================================ */

router.get('/courses', async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        id,
        course_no,
        course_name,
        department,
        semester,
        credits
      FROM courses
      ORDER BY semester, course_no
    `);

    res.json(rows);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: 'Could not load courses.'
    });
  }
});

router.post('/courses', async (req, res) => {
  const required = requireFields(
    req.body,
    ['courseNo', 'courseName', 'semester', 'credits']
  );

  if (required.length) {
    return res.status(400).json({
      message: `Missing fields: ${required.join(', ')}`
    });
  }

  const semester = Number(req.body.semester);
  const credits = Number(req.body.credits);
  const department =
    String(req.body.department || '').trim();

  if (
    !Number.isInteger(semester) ||
    semester <= 0 ||
    !Number.isInteger(credits) ||
    credits <= 0
  ) {
    return res.status(400).json({
      message:
        'Semester and credits must be positive integers.'
    });
  }

  if (semester >= 3 && !department) {
    return res.status(400).json({
      message:
        'Department is required for Semester 3 and above.'
    });
  }

  try {
    const { rows } = await pool.query(`
      INSERT INTO courses
      (
        course_no,
        course_name,
        department,
        semester,
        credits
      )
      VALUES ($1,$2,$3,$4,$5)
      RETURNING
        id,
        course_no,
        course_name,
        department,
        semester,
        credits
    `, [
      req.body.courseNo.trim(),
      req.body.courseName.trim(),
      department || null,
      semester,
      credits
    ]);

    res.status(201).json(rows[0]);
  } catch (error) {
    console.error(error);

    res.status(
      error.code === '23505' ? 409 : 500
    ).json({
      message:
        error.code === '23505'
          ? 'Course number already exists.'
          : 'Could not create course.'
    });
  }
});

router.put('/courses/:id', async (req, res) => {
  const semester =
    req.body.semester !== undefined
      ? Number(req.body.semester)
      : null;

  const credits =
    req.body.credits !== undefined
      ? Number(req.body.credits)
      : null;

  const department =
    req.body.department !== undefined
      ? String(req.body.department || '').trim()
      : null;

  if (
    semester !== null &&
    (!Number.isInteger(semester) || semester <= 0)
  ) {
    return res.status(400).json({
      message: 'Semester must be a positive integer.'
    });
  }

  if (
    credits !== null &&
    (!Number.isInteger(credits) || credits <= 0)
  ) {
    return res.status(400).json({
      message: 'Credits must be a positive integer.'
    });
  }

  if (
    semester !== null &&
    semester >= 3 &&
    !department
  ) {
    return res.status(400).json({
      message:
        'Department is required for Semester 3 and above.'
    });
  }

  try {
    const { rows } = await pool.query(`
      UPDATE courses
      SET
        course_no = COALESCE($1, course_no),
        course_name = COALESCE($2, course_name),
        department = $3,
        semester = COALESCE($4, semester),
        credits = COALESCE($5, credits),
        updated_at = NOW()
      WHERE id = $6
      RETURNING
        id,
        course_no,
        course_name,
        department,
        semester,
        credits
    `, [
      req.body.courseNo?.trim() || null,
      req.body.courseName?.trim() || null,
      department,
      semester,
      credits,
      req.params.id
    ]);

    if (!rows[0]) {
      return res.status(404).json({
        message: 'Course not found.'
      });
    }

    if (
      Number(rows[0].semester) >= 3 &&
      !rows[0].department
    ) {
      return res.status(400).json({
        message:
          'Department is required for Semester 3 and above.'
      });
    }

    res.json(rows[0]);
  } catch (error) {
    console.error(error);

    res.status(
      error.code === '23505' ? 409 : 500
    ).json({
      message:
        error.code === '23505'
          ? 'Course number already exists.'
          : 'Could not update course.'
    });
  }
});

router.delete('/courses/:id', async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      'DELETE FROM courses WHERE id = $1',
      [req.params.id]
    );

    if (!rowCount) {
      return res.status(404).json({
        message: 'Course not found.'
      });
    }

    res.json({
      message: 'Course deleted.'
    });
  } catch (error) {
    console.error(error);

    res.status(
      error.code === '23503' ? 409 : 500
    ).json({
      message:
        error.code === '23503'
          ? 'Course is already used in a registration and cannot be deleted.'
          : 'Could not delete course.'
    });
  }
});

/* ============================================================
   SETTINGS
   ============================================================ */

router.get('/settings', async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT minimum_registration_credits
      FROM system_settings
      WHERE id = 1
    `);

    res.json(rows[0]);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: 'Could not load settings.'
    });
  }
});

router.put(
  '/settings/minimum-credits',
  async (req, res) => {
    const credits = Number(
      req.body.minimumRegistrationCredits
    );

    if (
      !Number.isInteger(credits) ||
      credits <= 0
    ) {
      return res.status(400).json({
        message:
          'Minimum credits must be a positive integer.'
      });
    }

    try {
      const { rows } = await pool.query(`
        UPDATE system_settings
        SET minimum_registration_credits = $1
        WHERE id = 1
        RETURNING minimum_registration_credits
      `, [credits]);

      res.json(rows[0]);
    } catch (error) {
      console.error(error);

      res.status(500).json({
        message:
          'Could not update minimum registration credits.'
      });
    }
  }
);

/* ============================================================
   PDF HELPERS
   ============================================================ */

async function getStudentsForPdf() {
  const { rows } = await pool.query(`
    SELECT
      enrolment_no,
      email,
      phone,
      full_name,
      father_name,
      date_of_birth,
      gender,
      address,
      department,
      semester
    FROM students
    ORDER BY enrolment_no
  `);

  return rows;
}

async function getCoursesForPdf() {
  const { rows } = await pool.query(`
    SELECT
      course_no,
      course_name,
      department,
      semester,
      credits
    FROM courses
    ORDER BY semester, course_no
  `);

  return rows;
}

/* ============================================================
   STUDENTS PDF REPORT
   ============================================================ */

router.get(
  '/reports/students.pdf',
  async (_req, res) => {
    try {
      const pdf = await generatePdf(
        'students',
        await getStudentsForPdf()
      );

      res
        .contentType('application/pdf')
        .attachment('students-report.pdf')
        .send(pdf);
    } catch (error) {
      console.error(error);

      res.status(500).json({
        message: 'Could not generate students PDF.'
      });
    }
  }
);

/* ============================================================
   ALL STUDENTS + REGISTERED COURSES PDF
   ============================================================ */

router.get(
  '/reports/all-students-registration.pdf',
  async (_req, res) => {
    try {
      const { rows } = await pool.query(`
        SELECT
          s.enrolment_no,
          s.full_name,
          s.department,
          s.semester,
          r.status,
          r.submitted_at,
          c.course_no,
          c.course_name,
          c.semester AS course_semester,
          c.credits,
          rc.selected_mode AS mode
        FROM students s
        LEFT JOIN registrations r
          ON r.student_id = s.id
        LEFT JOIN registration_courses rc
          ON rc.registration_id = r.id
        LEFT JOIN courses c
          ON c.id = rc.course_id
        ORDER BY
          s.enrolment_no,
          c.course_no
      `);

      const grouped = [];
      const byStudent = new Map();

      for (const row of rows) {
        if (!byStudent.has(row.enrolment_no)) {
          const item = {
            enrolment_no: row.enrolment_no,
            full_name: row.full_name,
            department: row.department,
            semester: row.semester,
            status: row.status || 'NOT_STARTED',
            submitted_at: row.submitted_at,
            courses: []
          };

          byStudent.set(
            row.enrolment_no,
            item
          );

          grouped.push(item);
        }

        if (row.course_no) {
          byStudent
            .get(row.enrolment_no)
            .courses.push({
              course_no: row.course_no,
              course_name: row.course_name,
              semester: row.course_semester,
              mode: row.mode,
              credits: row.credits
            });
        }
      }

      const pdf = await generatePdf(
        'all_student_registrations',
        grouped
      );

      res
        .contentType('application/pdf')
        .attachment(
          'all-students-registrations.pdf'
        )
        .send(pdf);
    } catch (error) {
      console.error(error);

      res.status(500).json({
        message:
          'Could not generate all students registration PDF.'
      });
    }
  }
);

/* ============================================================
   COURSES PDF
   ============================================================ */

router.get(
  '/reports/courses.pdf',
  async (_req, res) => {
    try {
      const pdf = await generatePdf(
        'courses',
        await getCoursesForPdf()
      );

      res
        .contentType('application/pdf')
        .attachment('courses-report.pdf')
        .send(pdf);
    } catch (error) {
      console.error(error);

      res.status(500).json({
        message: 'Could not generate courses PDF.'
      });
    }
  }
);

export default router;