import { Router } from 'express';

import { pool } from '../db.js';

import {
  comparePassword,
  hashPassword,
  signToken
} from '../utils/auth.js';

import { authenticate } from '../middleware/auth.js';

const router = Router();

/*
|--------------------------------------------------------------------------
| Failed student login attempts
|--------------------------------------------------------------------------
|
| The map stores:
|
|   enrolment number -> number of failed attempts
|
| After 5 failed attempts, login is blocked until the
| student successfully resets the password.
|
| NOTE:
| This is kept in server memory, so restarting the server
| clears the counters.
|
*/

const failedStudentAttempts =
  new Map();

const MAX_LOGIN_ATTEMPTS = 5;

function normalizeenrolment_no(
  value
) {
  return String(value || '')
    .trim()
    .toLowerCase();
}

function getFailedAttempts(
  enrolment_no
) {
  return (
    failedStudentAttempts.get(
      normalizeenrolment_no(
        enrolment_no
      )
    ) || 0
  );
}

function recordFailedAttempt(
  enrolment_no
) {
  const key =
    normalizeenrolment_no(
      enrolment_no
    );

  const current =
    failedStudentAttempts.get(
      key
    ) || 0;

  const updated = current + 1;

  failedStudentAttempts.set(
    key,
    updated
  );

  return updated;
}

function clearFailedAttempts(
  enrolment_no
) {
  failedStudentAttempts.delete(
    normalizeenrolment_no(
      enrolment_no
    )
  );
}

/* ============================================================
   LOGIN
   ============================================================ */

router.post(
  '/login',
  async (req, res) => {
    try {
      const {
        role,
        enrolment_no,
        username,
        password
      } = req.body;

      if (
        !password ||
        !['student', 'admin'].includes(
          role
        )
      ) {
        return res.status(400).json({
          message:
            'Role and password are required.'
        });
      }

      /* ======================================================
         STUDENT LOGIN
         ====================================================== */

      if (role === 'student') {

        if (!enrolment_no) {
          return res.status(400).json({
            message:
              'Enrolment number is required.'
          });
        }

        const cleanenrolment_no =
          String(enrolment_no).trim();

        const attemptCount =
          getFailedAttempts(
            cleanenrolment_no
          );

        /*
         * Once 5 attempts have failed,
         * the student MUST reset password.
         */
        if (
          attemptCount >=
          MAX_LOGIN_ATTEMPTS
        ) {
          return res.status(423).json({
            message:
              'Too many incorrect password attempts. Your login is locked. Please use Forgot Password to reset your password.'
          });
        }

        const { rows } =
          await pool.query(
            `
            SELECT *
            FROM students
            WHERE LOWER(enrolment_no) =
                  LOWER($1)
            `,
            [cleanenrolment_no]
          );

        const student = rows[0];

        /*
         * Correct student + correct password
         */
        if (
          student &&
          await comparePassword(
            password,
            student.password_hash
          )
        ) {
          /*
           * Successful login clears all previous
           * failed attempts.
           */
          clearFailedAttempts(
            cleanenrolment_no
          );

          const token = signToken({
            role: 'student',
            id: student.id,
            enrolment_no:
              student.enrolment_no
          });

          return res.json({
            token,
            role: 'student'
          });
        }

        /*
         * Incorrect password / invalid enrolment.
         */
        const failedAttempts =
          recordFailedAttempt(
            cleanenrolment_no
          );

        const attemptsRemaining =
          Math.max(
            0,
            MAX_LOGIN_ATTEMPTS -
              failedAttempts
          );

        /*
         * Fifth incorrect attempt
         */
        if (
          failedAttempts >=
          MAX_LOGIN_ATTEMPTS
        ) {
          return res.status(423).json({
            message:
              'Too many incorrect password attempts. Your login is now locked. Please use Forgot Password to reset your password.'
          });
        }

        /*
         * First to fourth attempts
         */
        return res.status(401).json({
          message:
            `Invalid enrolment number or password. ${attemptsRemaining} attempt${attemptsRemaining === 1 ? '' : 's'} remaining.`
        });
      }

      /* ======================================================
         ADMIN LOGIN
         ====================================================== */

      if (!username) {
        return res.status(400).json({
          message:
            'Username is required.'
        });
      }

      const { rows } =
        await pool.query(
          `
          SELECT *
          FROM admins
          WHERE username = $1
          `,
          [String(username).trim()]
        );

      const admin = rows[0];

      if (
        !admin ||
        !(
          await comparePassword(
            password,
            admin.password_hash
          )
        )
      ) {
        return res.status(401).json({
          message:
            'Invalid admin username or password.'
        });
      }

      const token = signToken({
        role: 'admin',
        id: admin.id,
        username:
          admin.username
      });

      return res.json({
        token,
        role: 'admin'
      });

    } catch (error) {
      console.error(
        'Login error:',
        error
      );

      return res.status(500).json({
        message:
          'Login failed.'
      });
    }
  }
);

/* ============================================================
   STUDENT FORGOT PASSWORD
   ============================================================ */

/* ============================================================
   STUDENT FORGOT PASSWORD
   ============================================================ */

router.post(
  '/student/forgot-password',
  async (req, res) => {
    try {
      const {
        enrolment_no,
        email,
        date_of_birth,
        newPassword
      } = req.body;

      if (
        !enrolment_no ||
        !email ||
        !date_of_birth ||
        !newPassword
      ) {
        return res.status(400).json({
          message:
            'Enrolment number, email, date of birth and new password are required.'
        });
      }

      const cleanenrolment_no =
        String(enrolment_no).trim();

      const cleanEmail =
        String(email).trim().toLowerCase();

      const cleanDate =
        String(date_of_birth).trim();

      const cleanPassword =
        String(newPassword);

      if (cleanPassword.length < 6) {
        return res.status(400).json({
          message:
            'New password must be at least 6 characters.'
        });
      }

      /*
       * Convert both sides to text in YYYY-MM-DD form.
       *
       * This handles both DATE and TIMESTAMP/TIMESTAMPTZ
       * values in the database.
       */
      const { rows } = await pool.query(
        `
        SELECT id
        FROM students
        WHERE LOWER(TRIM(enrolment_no))
              = LOWER(TRIM($1))
          AND LOWER(TRIM(email))
              = LOWER(TRIM($2))
          AND TO_CHAR(
                date_of_birth::date,
                'YYYY-MM-DD'
              ) = $3
        `,
        [
          cleanenrolment_no,
          cleanEmail,
          cleanDate
        ]
      );

      if (!rows[0]) {
        console.log(
          'Password reset verification failed:',
          {
            enrolment_no: cleanenrolment_no,
            email: cleanEmail,
            date_of_birth: cleanDate
          }
        );

        return res.status(400).json({
          message:
            'The provided student details could not be verified.'
        });
      }

      const passwordHash =
        await hashPassword(cleanPassword);

      const result = await pool.query(
        `
        UPDATE students
        SET
          password_hash = $1,
          updated_at = NOW()
        WHERE id = $2
        `,
        [
          passwordHash,
          rows[0].id
        ]
      );

      if (result.rowCount !== 1) {
        return res.status(500).json({
          message:
            'Could not reset password.'
        });
      }

      /*
       * Successful reset removes the 5-attempt lock.
       */
      clearFailedAttempts(
        cleanenrolment_no
      );

      return res.json({
        message:
          'Password reset successful. You can now sign in with your new password.'
      });

    } catch (error) {
      console.error(
        'Forgot password error:',
        error
      );

      return res.status(500).json({
        message:
          'Could not reset password.'
      });
    }
  }
);

/* ============================================================
   CURRENT USER
   ============================================================ */

router.get(
  '/me',
  authenticate,
  async (req, res) => {
    try {

      if (
        req.user.role === 'student'
      ) {

        const { rows } =
          await pool.query(
            `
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
            `,
            [req.user.id]
          );

        if (!rows[0]) {
          return res.status(404).json({
            message:
              'Student not found.'
          });
        }

        return res.json({
          role: 'student',
          profile: rows[0]
        });
      }

      const { rows } =
        await pool.query(
          `
          SELECT
            id,
            username,
            full_name
          FROM admins
          WHERE id = $1
          `,
          [req.user.id]
        );

      if (!rows[0]) {
        return res.status(404).json({
          message:
            'Admin not found.'
        });
      }

      return res.json({
        role: 'admin',
        profile: rows[0]
      });

    } catch (error) {
      console.error(
        'Me endpoint error:',
        error
      );

      return res.status(500).json({
        message:
          'Could not load user information.'
      });
    }
  }
);

export default router;