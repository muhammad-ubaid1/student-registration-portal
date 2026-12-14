import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { pool } from '../db.js';
import { generatePdf } from '../utils/pdf.js';
import { hashPassword } from '../utils/auth.js';

const router = Router();
const uploadDir = path.resolve(process.env.UPLOAD_DIR || 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `${req.user.id}-${Date.now()}${extension}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype))
});

const profileFields = `
  id, enrolment_no, email, phone, full_name, father_name, date_of_birth,
  gender, address, department, semester, profile_picture
`;

router.get('/profile', async (req, res) => {
  const { rows } = await pool.query(`SELECT ${profileFields} FROM students WHERE id = $1`, [req.user.id]);
  if (!rows[0]) return res.status(404).json({ message: 'Student not found.' });
  res.json(rows[0]);
});

router.put('/profile', async (req, res) => {
  try {
    const { email, phone, password } = req.body;
    if (password !== undefined && password !== '' && String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }
    const passwordHash = password ? await hashPassword(String(password)) : null;
    const { rows } = await pool.query(`
      UPDATE students SET
        email = COALESCE($1, email),
        phone = $2,
        password_hash = COALESCE($3, password_hash),
        updated_at = NOW()
      WHERE id = $4
      RETURNING ${profileFields}
    `, [email?.trim() || null, phone || null, passwordHash, req.user.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Student not found.' });
    res.json(rows[0]);
  } catch (error) {
    res.status(error.code === '23505' ? 409 : 500).json({ message: error.code === '23505' ? 'Email already exists.' : 'Could not update profile.' });
  }
});

router.post('/profile/photo', upload.single('profilePicture'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Upload a JPEG, PNG, or WebP image up to 3 MB.' });
  const relativePath = `/uploads/${req.file.filename}`;
  const { rows } = await pool.query(`UPDATE students SET profile_picture = $1, updated_at = NOW() WHERE id = $2 RETURNING ${profileFields}`, [relativePath, req.user.id]);
  res.json(rows[0]);
});

router.get('/courses', async (req, res) => {
  const { rows: students } = await pool.query('SELECT semester, department FROM students WHERE id = $1', [req.user.id]);
  if (!students[0]) return res.status(404).json({ message: 'Student not found.' });
  const semester = Number(students[0].semester);
  const department = students[0].department;
  if (!semester) return res.json([]);
  const { rows } = await pool.query(
    `SELECT id, course_no, course_name, department, semester, credits
     FROM courses
     WHERE semester = $1
       AND ($1 IN (1,2) OR department = $2)
     ORDER BY course_no`,
    [semester, department || null]
  );
  res.json(rows);
});

async function ensureRegistration(client, studentId) {
  await client.query(`
    INSERT INTO registrations (student_id) VALUES ($1)
    ON CONFLICT (student_id) DO NOTHING
  `, [studentId]);
  const result = await client.query('SELECT * FROM registrations WHERE student_id = $1 FOR UPDATE', [studentId]);
  return result.rows[0];
}

router.get('/registration', async (req, res) => {
  const { rows: settings } = await pool.query('SELECT minimum_registration_credits FROM system_settings WHERE id = 1');
  const { rows } = await pool.query(`
    SELECT r.id, r.status, r.submitted_at,
      COALESCE(json_agg(json_build_object(
        'id', c.id, 'courseNo', c.course_no, 'courseName', c.course_name,
        'mode', rc.selected_mode, 'semester', c.semester, 'credits', c.credits
      ) ORDER BY c.course_no) FILTER (WHERE c.id IS NOT NULL), '[]') AS courses
    FROM registrations r
    LEFT JOIN registration_courses rc ON rc.registration_id = r.id
    LEFT JOIN courses c ON c.id = rc.course_id
    WHERE r.student_id = $1
    GROUP BY r.id
  `, [req.user.id]);
  const registration = rows[0] || { id: null, status: 'DRAFT', submitted_at: null, courses: [] };
  const totalCredits = registration.courses.reduce((sum, c) => sum + c.credits, 0);
  res.json({ ...registration, totalCredits, minimumCredits: settings[0].minimum_registration_credits });
});

router.put('/registration', async (req, res) => {
  const rawSelections = Array.isArray(req.body.selections) ? req.body.selections : [];
  const selections = rawSelections.map((item) => ({ courseId: Number(item.courseId), mode: String(item.mode || '').toUpperCase() }));
  const uniqueIds = new Set(selections.map((item) => item.courseId));
  if (selections.some((item) => !Number.isInteger(item.courseId) || item.courseId <= 0 || !['A','B','C'].includes(item.mode)) || uniqueIds.size !== selections.length) {
    return res.status(400).json({ message: 'Each selected course must have a valid mode A, B or C.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const registration = await ensureRegistration(client, req.user.id);
    if (registration.status === 'SUBMITTED') {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Registration has already been submitted.' });
    }

    const courseIds = [...uniqueIds];
    const { rows: studentRows } = await client.query('SELECT semester, department FROM students WHERE id = $1', [req.user.id]);
    const semester = studentRows[0]?.semester;
    const department = studentRows[0]?.department;
    if (!semester && selections.length) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Your student semester is not configured.' });
    }
    const { rows: courses } = await client.query(
      `SELECT id, credits FROM courses
       WHERE id = ANY($1::int[])
         AND semester = $2
         AND ($2 IN (1,2) OR department = $3)`,
      [courseIds, semester, department || null]
    );
    if (courses.length !== courseIds.length) return res.status(400).json({ message: 'One or more selected courses are not available for your semester and department.' });

    await client.query('DELETE FROM registration_courses WHERE registration_id = $1', [registration.id]);
    for (const selection of selections) {
      await client.query(
        'INSERT INTO registration_courses (registration_id, course_id, selected_mode) VALUES ($1, $2, $3)',
        [registration.id, selection.courseId, selection.mode]
      );
    }
    await client.query('UPDATE registrations SET updated_at = NOW() WHERE id = $1', [registration.id]);
    await client.query('COMMIT');
    res.json({ message: 'Registration saved.', selections });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(error);
    res.status(500).json({ message: 'Could not save registration.' });
  } finally {
    client.release();
  }
});

router.post('/registration/submit', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const registration = await ensureRegistration(client, req.user.id);
    if (registration.status === 'SUBMITTED') {
      await client.query('COMMIT');
      return res.json({ message: 'Registration already submitted.' });
    }

    const { rows } = await client.query(`
      SELECT COALESCE(SUM(c.credits), 0)::int AS total_credits
      FROM registration_courses rc
      JOIN courses c ON c.id = rc.course_id
      WHERE rc.registration_id = $1
    `, [registration.id]);
    const { rows: settings } = await client.query('SELECT minimum_registration_credits FROM system_settings WHERE id = 1');
    const total = Number(rows[0].total_credits);
    const minimum = Number(settings[0].minimum_registration_credits);
    if (total < minimum) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: `Select courses worth at least ${minimum} credits. Current total: ${total}.` });
    }

    await client.query(`UPDATE registrations SET status = 'SUBMITTED', submitted_at = NOW(), updated_at = NOW() WHERE id = $1`, [registration.id]);
    await client.query('COMMIT');
    res.json({ message: 'Registration submitted successfully.' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(error);
    res.status(500).json({ message: 'Could not submit registration.' });
  } finally {
    client.release();
  }
});

router.get('/registration.pdf', async (req, res) => {
  try {
    const { rows: studentRows } = await pool.query(
      `SELECT ${profileFields}
       FROM students
       WHERE id = $1`,
      [req.user.id]
    );

    if (!studentRows[0]) {
      return res.status(404).json({
        message: 'Student not found.'
      });
    }

    const { rows: registrationRows } =
      await pool.query(`
        SELECT
          r.status,
          r.submitted_at,
          c.course_no,
          c.course_name,
          c.semester,
          rc.selected_mode AS mode,
          c.credits
        FROM registrations r
        LEFT JOIN registration_courses rc
          ON rc.registration_id = r.id
        LEFT JOIN courses c
          ON c.id = rc.course_id
        WHERE r.student_id = $1
        ORDER BY c.course_no
      `, [req.user.id]);

    const reg = registrationRows[0];

    if (!reg) {
      return res.status(404).json({
        message: 'No registration exists.'
      });
    }

    if (reg.status !== 'SUBMITTED') {
      return res.status(409).json({
        message:
          'Submit registration before downloading the final PDF.'
      });
    }

    /*
      IMPORTANT:
      Student and Admin now use the SAME PDF type:
      student_detail
    */
    const pdf = await generatePdf('student_detail', {
      student: studentRows[0],

      registration: {
        status: reg.status,
        submittedAt: reg.submitted_at,

        courses: registrationRows
          .filter((r) => r.course_no)
          .map((r) => ({
            courseNo: r.course_no,
            courseName: r.course_name,
            mode: r.mode,
            credits: r.credits
          }))
      }
    });

    res
      .contentType('application/pdf')
      .attachment(
        `${studentRows[0].enrolment_no}-registration.pdf`
      )
      .send(pdf);

  } catch (error) {
    console.error(
      'Student registration PDF generation failed:',
      error
    );

    res.status(500).json({
      message:
        'Could not generate registration PDF.'
    });
  }
});

export default router;
