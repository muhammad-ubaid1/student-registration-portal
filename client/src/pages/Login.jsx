import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
// import './Login.css';

const initialResetForm = {
  enrolment_no: '',
  email: '',
  date_of_birth: '',
  newPassword: '',
  confirmPassword: ''
};

export default function Login() {
  const { login } = useAuth();

  const [role, setRole] = useState('student');

  const [id, setId] = useState('');
  const [password, setPassword] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const [loginFailed, setLoginFailed] =
    useState(false);

  const [showForgotPassword, setShowForgotPassword] =
    useState(false);

  const [resetForm, setResetForm] =
    useState(initialResetForm);

  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] =
    useState('');
  const [resetBusy, setResetBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();

    setError('');
    setSuccess('');
    setBusy(true);

    try {
      await login(
        role === 'student'
          ? {
              role: 'student',
              enrolment_no: id.trim(),
              password
            }
          : {
              role: 'admin',
              username: id.trim(),
              password
            }
      );

      /*
       * login() normally navigates away after success,
       * but clearing these states prevents stale data
       * if the component remains mounted temporarily.
       */
      setLoginFailed(false);
    } catch (err) {
      setError(err.message);
      setSuccess('');

      /*
       * IMPORTANT:
       * Do NOT open the reset screen automatically.
       * Only display the Forgot Password button.
       */
      if (role === 'student') {
        setLoginFailed(true);

        setResetForm((previous) => ({
          ...previous,
          enrolment_no: id.trim()
        }));
      }
    } finally {
      setBusy(false);
    }
  }

  function changeRole(newRole) {
    setRole(newRole);

    setId('');
    setPassword('');

    setError('');
    setSuccess('');

    setLoginFailed(false);

    setShowForgotPassword(false);

    setResetError('');
    setResetSuccess('');

    setResetForm(initialResetForm);
  }

  function updateResetField(field, value) {
    setResetForm((previous) => ({
      ...previous,
      [field]: value
    }));

    setResetError('');
    setResetSuccess('');
  }

  function openForgotPassword() {
    setResetError('');
    setResetSuccess('');

    setResetForm((previous) => ({
      ...previous,
      enrolment_no:
        previous.enrolment_no || id.trim()
    }));

    setShowForgotPassword(true);
  }

  function backToLogin() {
    setShowForgotPassword(false);

    setResetError('');
    setResetSuccess('');

    setPassword('');
  }

  async function submitForgotPassword(e) {
    e.preventDefault();

    setResetError('');
    setResetSuccess('');

    const enrolment_no =
      resetForm.enrolment_no.trim();

    const email =
      resetForm.email.trim();

    const date_of_birth =
      resetForm.date_of_birth;

    const newPassword =
      resetForm.newPassword;

    const confirmPassword =
      resetForm.confirmPassword;

    if (
      !enrolment_no ||
      !email ||
      !date_of_birth ||
      !newPassword ||
      !confirmPassword
    ) {
      setResetError(
        'Please fill in all fields.'
      );
      return;
    }

    if (newPassword.length < 6) {
      setResetError(
        'New password must be at least 6 characters.'
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setResetError(
        'New passwords do not match.'
      );
      return;
    }

    setResetBusy(true);

    try {
      const result =
        await api.studentForgotPassword({
          enrolment_no,
          email,
          date_of_birth,
          newPassword
        });

      setResetSuccess(
        result.message ||
          'Password reset successful. You can now sign in with your new password.'
      );

      /*
       * Return the enrolment number to the login form.
       */
      setId(enrolment_no);

      /*
       * Do not keep the new password in React state.
       */
      setPassword('');

      setLoginFailed(false);

      /*
       * Keep enrolment number but clear sensitive
       * reset fields.
       */
      setResetForm({
        enrolment_no,
        email: '',
        date_of_birth: '',
        newPassword: '',
        confirmPassword: ''
      });
    } catch (err) {
      setResetError(err.message);
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <div className="srp-login-page">

      {/* Decorative background */}
      <div className="srp-background-shape shape-one" />
      <div className="srp-background-shape shape-two" />
      <div className="srp-background-grid" />

      <div className="srp-login-layout">

        {/* ==================================================
            LEFT BRANDING PANEL
            ================================================== */}
        <section className="srp-brand-panel">

          <div className="srp-brand-badge">
            <span className="srp-brand-mark">
              SRP
            </span>

            <span>
              Student Registration Portal
            </span>
          </div>

          <div className="srp-brand-content">
            <div className="srp-brand-icon">
              🎓
            </div>

            <h1>
              Academic Registration,
              <br />
              <span>Made Simple.</span>
            </h1>

            <p>
              Access your student account,
              register courses and manage your
              academic information from one secure
              portal.
            </p>
          </div>

          <div className="srp-brand-features">
            <div className="brand-feature">
              <div className="feature-icon">
                ✓
              </div>
              <div>
                <strong>Secure Access</strong>
                <span>
                  Protected student accounts
                </span>
              </div>
            </div>

            <div className="brand-feature">
              <div className="feature-icon">
                ✓
              </div>
              <div>
                <strong>Easy Registration</strong>
                <span>
                  Select and submit your courses
                </span>
              </div>
            </div>

            <div className="brand-feature">
              <div className="feature-icon">
                ✓
              </div>
              <div>
                <strong>Digital Registration Card</strong>
                <span>
                  Download your official card
                </span>
              </div>
            </div>
          </div>

          <div className="srp-brand-footer">
            © {new Date().getFullYear()}
            {' '}
            Student Registration Portal
          </div>
        </section>

        {/* ==================================================
            LOGIN / RESET PANEL
            ================================================== */}
        <section className="srp-form-panel">

          <div className="srp-login-card">

            {!showForgotPassword ? (
              <>
                {/* Header */}
                <div className="srp-form-header">
                  <div className="mobile-brand-mark">
                    SRP
                  </div>

                  <div>
                    <span className="srp-eyebrow">
                      Welcome back
                    </span>

                    <h2>
                      Sign in to your account
                    </h2>

                    <p>
                      Enter your credentials to
                      continue.
                    </p>
                  </div>
                </div>

                {/* Role switch */}
                <div className="srp-role-switch">
                  <button
                    type="button"
                    className={
                      role === 'student'
                        ? 'active'
                        : ''
                    }
                    onClick={() =>
                      changeRole('student')
                    }
                  >
                    <span className="role-icon">
                      🎓
                    </span>
                    Student
                  </button>

                  <button
                    type="button"
                    className={
                      role === 'admin'
                        ? 'active'
                        : ''
                    }
                    onClick={() =>
                      changeRole('admin')
                    }
                  >
                    <span className="role-icon">
                      🛡
                    </span>
                    Administrator
                  </button>
                </div>

                {/* Login form */}
                <form
                  className="srp-login-form"
                  onSubmit={submit}
                >

                  <label className="srp-field">
                    <span>
                      {role === 'student'
                        ? 'Enrolment Number'
                        : 'Admin Username'}
                    </span>

                    <div className="srp-input-wrapper">
                      <span className="srp-input-icon">
                        {role === 'student'
                          ? 'ID'
                          : '@'}
                      </span>

                      <input
                        type="text"
                        value={id}
                        onChange={(e) =>
                          setId(e.target.value)
                        }
                        placeholder={
                          role === 'student'
                            ? 'Enter enrolment number'
                            : 'Enter admin username'
                        }
                        autoComplete="username"
                        required
                      />
                    </div>
                  </label>

                  <label className="srp-field">
                    <span>Password</span>

                    <div className="srp-input-wrapper">
                      <span className="srp-input-icon">
                        ●
                      </span>

                      <input
                        type="password"
                        value={password}
                        onChange={(e) =>
                          setPassword(
                            e.target.value
                          )
                        }
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        required
                      />
                    </div>
                  </label>

                  {/* Error */}
                  {error && (
                    <div
                      className="srp-alert srp-alert-error"
                      role="alert"
                    >
                      <span className="alert-symbol">
                        !
                      </span>

                      <div>
                        <strong>
                          Sign in failed
                        </strong>

                        <p>{error}</p>
                      </div>
                    </div>
                  )}

                  {/* Success */}
                  {success && (
                    <div
                      className="srp-alert srp-alert-success"
                      role="status"
                    >
                      <span className="alert-symbol">
                        ✓
                      </span>

                      <p>{success}</p>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="srp-primary-btn"
                    disabled={busy}
                  >
                    {busy ? (
                      <>
                        <span className="spinner" />
                        Signing in...
                      </>
                    ) : (
                      <>
                        Sign in
                        <span className="button-arrow">
                          →
                        </span>
                      </>
                    )}
                  </button>

                </form>

                {/* ==================================================
                    FORGOT PASSWORD
                    Only appears after a wrong student password.
                    ================================================== */}
                {role === 'student' &&
                  loginFailed && (
                    <div className="srp-forgot-row">

                      <div className="srp-forgot-divider">
                        <span />
                        <small>
                          Having trouble signing in?
                        </small>
                        <span />
                      </div>

                      <button
                        type="button"
                        className="srp-forgot-btn"
                        onClick={
                          openForgotPassword
                        }
                      >
                        Forgot Password?
                        <span>→</span>
                      </button>
                    </div>
                  )}

                {/* Admin hint
                {role === 'admin' && (
                  <div className="srp-demo-hint">
                    <span>Demo account</span>
                    <code>
                      admin / Admin@123
                    </code>
                  </div>
                )} */}

              </>
            ) : (

              /* ======================================================
                 RESET PASSWORD SCREEN
                 ====================================================== */
              <div className="srp-reset-screen">

                <button
                  type="button"
                  className="srp-back-btn"
                  onClick={backToLogin}
                >
                  <span>←</span>
                  Back to login
                </button>

                <div className="srp-reset-icon">
                  🔐
                </div>

                <div className="srp-form-header">
                  <div>
                    <span className="srp-eyebrow">
                      Account recovery
                    </span>

                    <h2>
                      Reset your password
                    </h2>

                    <p>
                      Verify your student details
                      and create a new password.
                    </p>
                  </div>
                </div>

                <form
                  className="srp-login-form"
                  onSubmit={
                    submitForgotPassword
                  }
                >

                  <label className="srp-field">
                    <span>
                      Enrolment Number
                    </span>

                    <div className="srp-input-wrapper">
                      <span className="srp-input-icon">
                        ID
                      </span>

                      <input
                        type="text"
                        value={
                          resetForm.enrolment_no
                        }
                        onChange={(e) =>
                          updateResetField(
                            'enrolment_no',
                            e.target.value
                          )
                        }
                        placeholder="Enter enrolment number"
                        required
                      />
                    </div>
                  </label>

                  <label className="srp-field">
                    <span>
                      Registered Email
                    </span>

                    <div className="srp-input-wrapper">
                      <span className="srp-input-icon">
                        @
                      </span>

                      <input
                        type="email"
                        value={resetForm.email}
                        onChange={(e) =>
                          updateResetField(
                            'email',
                            e.target.value
                          )
                        }
                        placeholder="Enter registered email"
                        required
                      />
                    </div>
                  </label>

                  <label className="srp-field">
                    <span>Date of Birth</span>

                    <div className="srp-input-wrapper">
                      <span className="srp-input-icon">
                        📅
                      </span>

                      <input
                        type="date"
                        value={
                          resetForm.date_of_birth
                        }
                        onChange={(e) =>
                          updateResetField(
                            'date_of_birth',
                            e.target.value
                          )
                        }
                        required
                      />
                    </div>
                  </label>

                  <label className="srp-field">
                    <span>New Password</span>

                    <div className="srp-input-wrapper">
                      <span className="srp-input-icon">
                        ●
                      </span>

                      <input
                        type="password"
                        value={
                          resetForm.newPassword
                        }
                        onChange={(e) =>
                          updateResetField(
                            'newPassword',
                            e.target.value
                          )
                        }
                        placeholder="Minimum 6 characters"
                        minLength="6"
                        autoComplete="new-password"
                        required
                      />
                    </div>
                  </label>

                  <label className="srp-field">
                    <span>
                      Confirm New Password
                    </span>

                    <div className="srp-input-wrapper">
                      <span className="srp-input-icon">
                        ●
                      </span>

                      <input
                        type="password"
                        value={
                          resetForm.confirmPassword
                        }
                        onChange={(e) =>
                          updateResetField(
                            'confirmPassword',
                            e.target.value
                          )
                        }
                        placeholder="Enter password again"
                        minLength="6"
                        autoComplete="new-password"
                        required
                      />
                    </div>
                  </label>

                  <div className="srp-reset-note">
                    <span>i</span>
                    <p>
                      For security, your enrolment
                      number, registered email and
                      date of birth must match the
                      information stored by the
                      portal.
                    </p>
                  </div>

                  {resetError && (
                    <div
                      className="srp-alert srp-alert-error"
                      role="alert"
                    >
                      <span className="alert-symbol">
                        !
                      </span>

                      <p>{resetError}</p>
                    </div>
                  )}

                  {resetSuccess && (
                    <div
                      className="srp-alert srp-alert-success"
                      role="status"
                    >
                      <span className="alert-symbol">
                        ✓
                      </span>

                      <p>{resetSuccess}</p>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="srp-primary-btn"
                    disabled={resetBusy}
                  >
                    {resetBusy ? (
                      <>
                        <span className="spinner" />
                        Resetting password...
                      </>
                    ) : (
                      <>
                        Reset Password
                        <span className="button-arrow">
                          →
                        </span>
                      </>
                    )}
                  </button>

                </form>

                {resetSuccess && (
                  <button
                    type="button"
                    className="srp-secondary-btn"
                    onClick={() => {
                      setShowForgotPassword(false);
                      setResetSuccess('');
                      setResetError('');
                    }}
                  >
                    Return to Login
                  </button>
                )}

              </div>
            )}

          </div>

          <div className="srp-security-footer">
            <span className="security-dot" />
            Secure Student Registration Portal
          </div>

        </section>
      </div>
    </div>
  );
}