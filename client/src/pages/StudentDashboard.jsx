import { useEffect, useMemo, useRef, useState } from 'react';
import Layout from '../components/Layout';
import Field from '../components/Field';
import { api, downloadBlob } from '../services/api';

const apiBase = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api$/, '');

function fmtDate(value) { return value ? String(value).slice(0, 10) : '—'; }

export default function StudentDashboard() {
  const [profile, setProfile] = useState(null);
  const [courses, setCourses] = useState([]);
  const [registration, setRegistration] = useState({ courses: [], totalCredits: 0, minimumCredits: 12, status: 'DRAFT' });
  const [selected, setSelected] = useState([]);
  const [modes, setModes] = useState({});
  const [form, setForm] = useState({ email: '', phone: '' });
  const [editForm, setEditForm] = useState({ email: '', phone: '', password: '' });
  const [showProfile, setShowProfile] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const flashTimer = useRef(null);
  const errorTimer = useRef(null);
  useEffect(() => () => { clearTimeout(flashTimer.current); clearTimeout(errorTimer.current); }, []);

  async function load() {
    const [p, c, r] = await Promise.all([api.studentProfile(), api.studentCourses(), api.registration()]);
    setProfile(p);
    setForm({ email: p.email || '', phone: p.phone || '' });
    setEditForm({ email: p.email || '', phone: p.phone || '', password: '' });
    setCourses(c);
    setRegistration(r);
    setSelected(r.courses.map(item => item.id));
    const initialModes = {};
    r.courses.forEach(item => { initialModes[item.id] = item.mode || 'A'; });
    setModes(initialModes);
  }
  useEffect(() => { load().catch(e => showError(e.message)); }, []);

  const flash = (msg='') => { clearTimeout(flashTimer.current); setMessage(msg); setError(''); if (msg) flashTimer.current = setTimeout(() => setMessage(''), 3000); };
  const showError = (msg='') => { clearTimeout(errorTimer.current); setError(msg); setMessage(''); if (msg) errorTimer.current = setTimeout(() => setError(''), 4000); };

  const selectedCourses = useMemo(() => courses.filter(c => selected.includes(c.id)), [courses, selected]);
  const totalCredits = useMemo(() => selectedCourses.reduce((sum, c) => sum + Number(c.credits), 0), [selectedCourses]);
  const locked = registration.status === 'SUBMITTED';

  async function saveProfile(e) {
    e.preventDefault(); flash(); setBusy(true);
    try { const p = await api.updateStudentProfile(form); setProfile(p); setEditForm({ email: p.email || '', phone: p.phone || '', password: '' }); flash('Profile updated.'); }
    catch (e) { showError(e.message); } finally { setBusy(false); }
  }

  async function saveFullProfile(e) {
    e.preventDefault(); flash(); setBusy(true);
    try {
      const payload = { email: editForm.email, phone: editForm.phone };
      if (editForm.password.trim()) payload.password = editForm.password;
      const p = await api.updateStudentProfile(payload);
      setProfile(p); setForm({ email: p.email || '', phone: p.phone || '' });
      setEditForm({ email: p.email || '', phone: p.phone || '', password: '' });
      setShowEdit(false); flash('Profile updated successfully.');
    } catch (e) { showError(e.message); } finally { setBusy(false); }
  }

  async function uploadPhoto(e) {
    const file = e.target.files[0]; if (!file) return;
    setMessage(''); setError(''); setBusy(true);
    const fd = new FormData(); fd.append('profilePicture', file);
    try { const p = await api.uploadProfilePicture(fd); setProfile(p); setEditForm(v => ({ ...v, email: p.email || '', phone: p.phone || '' })); flash('Profile picture updated.'); }
    catch (e2) { showError(e2.message); } finally { setBusy(false); e.target.value = ''; }
  }

  function addCourse(course) { if (locked || selected.includes(course.id)) return; setSelected(current => [...current, course.id]); setModes(current => ({ ...current, [course.id]: current[course.id] || 'A' })); }
  function removeCourse(id) { if (locked) return; setSelected(current => current.filter(x => x !== id)); }
  function changeMode(id, mode) { if (locked) return; setModes(current => ({ ...current, [id]: mode })); }
  const selections = selectedCourses.map(c => ({ courseId: c.id, mode: modes[c.id] || 'A' }));

  async function saveCourses() { flash(); setBusy(true); try { await api.saveRegistration(selections); await load(); flash('Course selection saved.'); } catch (e) { showError(e.message); } finally { setBusy(false); } }
  async function submitRegistration() { flash(); setBusy(true); try { await api.saveRegistration(selections); await api.submitRegistration(); await load(); flash('Registration submitted successfully.'); } catch (e) { showError(e.message); } finally { setBusy(false); } }
  async function downloadRegistration() { try { downloadBlob(await api.downloadRegistrationPdf(), `${profile.enrolment_no}-registration.pdf`); } catch (e) { showError(e.message); } }

  if (!profile) return <div className="loading">Loading…</div>;

  return <Layout title="Student Dashboard">
    {message && <div className="toast success-toast" role="status">{message}</div>}
    {error && <div className="toast error-toast" role="alert">{error}</div>}

    <div className="student-dashboard-stack">
      <section className="card student-summary-card">
        <div className="card-head"><div><h2>Student Profile</h2><p className="muted">Basic information</p></div></div>
        <div className="student-summary">
          {profile.profile_picture ? <img src={`${apiBase}${profile.profile_picture}`} className="avatar" /> : <div className="avatar placeholder">{profile.full_name?.charAt(0)}</div>}
          <div className="student-summary-details">
            <div><span>Full Name</span><strong>{profile.full_name}</strong></div>
            <div><span>Enrolment No.</span><strong>{profile.enrolment_no}</strong></div>
            <div><span>Department</span><strong>{profile.department || '—'}</strong></div>
          </div>
          <button className="secondary summary-profile-btn" type="button" onClick={() => setShowProfile(true)}>View full profile</button>
        </div>
      </section>

      {/* <section className="card registration-card">
        <div className="card-head"><div><h2>Course Registration</h2><p className="muted">Courses for <b>Semester {profile.semester || '—'}</b>{Number(profile.semester) >= 3 && profile.department ? <> and <b>{profile.department}</b> Department</> : ''}. Select a mode for each course.</p></div><span className={`status ${locked ? 'submitted' : 'draft'}`}>{registration.status}</span></div>
        <div className="credit-meter"><div><strong>{totalCredits}</strong> selected credits</div><div>Need <strong>{Math.max(0, registration.minimumCredits - totalCredits)}</strong> more</div></div>
        <div className="registration-picker">
          <div className="available-panel"><div className="picker-heading"><strong>Available Courses</strong><span>{courses.length}</span></div><div className="available-list">
            {courses.length === 0 ? <p className="empty-state">No courses are available for your semester.</p> : courses.map(c => <div key={c.id} className={`available-course ${selected.includes(c.id) ? 'added' : ''}`}>
              <div className="available-course-info"><b>{c.course_no}</b><span>{c.course_name}</span><small>{c.credits} credits</small></div>
              <select value={modes[c.id] || 'A'} onChange={e => changeMode(c.id, e.target.value)} disabled={locked || selected.includes(c.id)} aria-label={`Mode for ${c.course_no}`}><option>A</option><option>B</option><option>C</option></select>
              <button type="button" className="add-course-btn" onClick={() => addCourse(c)} disabled={locked || selected.includes(c.id)}>+</button>
            </div>)}
          </div></div>
          <div className="selected-panel"><div className="picker-heading"><strong>Selected Courses</strong><span>{selectedCourses.length}</span></div><div className="selected-list">
            {selectedCourses.length === 0 ? <p className="empty-state">Select a course and mode from the left.</p> : selectedCourses.map(c => <div key={c.id} className="selected-course">
              <div className="selected-course-info"><b>{c.course_no}</b><span>{c.course_name}</span></div>
              <select value={modes[c.id] || 'A'} onChange={e => changeMode(c.id, e.target.value)} disabled={locked}><option>A</option><option>B</option><option>C</option></select>
              <strong>{c.credits} cr</strong>{!locked && <button type="button" className="remove-course-btn" onClick={() => removeCourse(c.id)}>×</button>}
            </div>)}
          </div></div>
        </div>
        {!locked ? <div className="actions"><button className="secondary" onClick={saveCourses} disabled={busy}>Save selection</button><button className="primary" onClick={submitRegistration} disabled={busy || totalCredits < registration.minimumCredits}>Submit registration</button></div> : <button className="primary wide" onClick={downloadRegistration}>Download registration PDF</button>}
        {totalCredits < registration.minimumCredits && !locked && <p className="hint">Select enough courses to reach the minimum credit requirement before submitting.</p>}
      </section> */}
      <section className="card registration-card">
        <div className="card-head">
          <div>
            <h2>
              {locked ? 'Registered Courses' : 'Course Registration'}
            </h2>

            <p className="muted">
              {locked
                ? 'Your registration has been submitted successfully.'
                : <>
                    Courses for <b>Semester {profile.semester || '—'}</b>
                    {Number(profile.semester) >= 3 && profile.department
                      ? <> and <b>{profile.department}</b> Department</>
                      : ''}
                    . Select a mode for each course.
                  </>
              }
            </p>
          </div>

          <span className={`status ${locked ? 'submitted' : 'draft'}`}>
            {registration.status}
          </span>
        </div>

        {locked ? (
          <>
            <div className="registered-final-card">
              <div className="picker-heading">
                <strong>Registered Courses</strong>
                <span>{registration.courses.length}</span>
              </div>

              {registration.courses.length ? (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Course No.</th>
                        <th>Course Name</th>
                        <th>Mode</th>
                        <th>Credits</th>
                      </tr>
                    </thead>

                    <tbody>
                      {registration.courses.map(course => (
                        <tr key={course.id}>
                          <td>{course.courseNo}</td>
                          <td>{course.courseName}</td>
                          <td>{course.mode}</td>
                          <td>{course.credits}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="empty-state">
                  No courses registered.
                </p>
              )}

              <div className="course-total">
                Total Credits:
                <strong>
                  {registration.courses.reduce(
                    (sum, course) =>
                      sum + Number(course.credits || 0),
                    0
                  )}
                </strong>
              </div>
            </div>

            <button
              className="primary wide"
              onClick={downloadRegistration}
            >
              Download Registration Card
            </button>
          </>
        ) : (
          <>
            <div className="credit-meter">
              <div>
                <strong>{totalCredits}</strong> selected credits
              </div>

              <div>
                Need{' '}
                <strong>
                  {Math.max(
                    0,
                    registration.minimumCredits - totalCredits
                  )}
                </strong>{' '}
                more
              </div>
            </div>

            <div className="registration-picker">
              <div className="available-panel">
                <div className="picker-heading">
                  <strong>Available Courses</strong>
                  <span>{courses.length}</span>
                </div>

                <div className="available-list">
                  {courses.length === 0 ? (
                    <p className="empty-state">
                      No courses are available for your semester.
                    </p>
                  ) : (
                    courses.map(course => (
                      <div
                        key={course.id}
                        className={`available-course ${
                          selected.includes(course.id)
                            ? 'added'
                            : ''
                        }`}
                      >
                        <div className="available-course-info">
                          <b>{course.course_no}</b>
                          <span>{course.course_name}</span>
                          <small>{course.credits} credits</small>
                        </div>

                        <select
                          value={modes[course.id] || 'A'}
                          onChange={e =>
                            changeMode(
                              course.id,
                              e.target.value
                            )
                          }
                          disabled={
                            selected.includes(course.id)
                          }
                          aria-label={`Mode for ${course.course_no}`}
                        >
                          <option>A</option>
                          <option>B</option>
                          <option>C</option>
                        </select>

                        <button
                          type="button"
                          className="add-course-btn"
                          onClick={() => addCourse(course)}
                          disabled={selected.includes(course.id)}
                        >
                          +
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="selected-panel">
                <div className="picker-heading">
                  <strong>Selected Courses</strong>
                  <span>{selectedCourses.length}</span>
                </div>

                <div className="selected-list">
                  {selectedCourses.length === 0 ? (
                    <p className="empty-state">
                      Select a course and mode from the left.
                    </p>
                  ) : (
                    selectedCourses.map(course => (
                      <div
                        key={course.id}
                        className="selected-course"
                      >
                        <div className="selected-course-info">
                          <b>{course.course_no}</b>
                          <span>{course.course_name}</span>
                        </div>

                        <select
                          value={modes[course.id] || 'A'}
                          onChange={e =>
                            changeMode(
                              course.id,
                              e.target.value
                            )
                          }
                        >
                          <option>A</option>
                          <option>B</option>
                          <option>C</option>
                        </select>

                        <strong>
                          {course.credits} cr
                        </strong>

                        <button
                          type="button"
                          className="remove-course-btn"
                          onClick={() =>
                            removeCourse(course.id)
                          }
                        >
                          ×
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="actions">
              <button
                className="secondary"
                onClick={saveCourses}
                disabled={busy}
              >
                Save selection
              </button>

              <button
                className="primary"
                onClick={submitRegistration}
                disabled={
                  busy ||
                  totalCredits <
                    registration.minimumCredits
                }
              >
                Submit registration
              </button>
            </div>

            {totalCredits <
              registration.minimumCredits && (
              <p className="hint">
                Select enough courses to reach the minimum
                credit requirement before submitting.
              </p>
            )}
          </>
        )}
      </section>
    </div>

    {showProfile && <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setShowProfile(false)}>
      <div className="student-modal profile-view-modal">
        <div className="modal-head"><div><h2>Full Profile</h2><p className="muted">Complete student information</p></div><button className="modal-close" onClick={() => setShowProfile(false)}>×</button></div>
        <div className="modal-profile">
          {profile.profile_picture ? <img src={`${apiBase}${profile.profile_picture}`} className="avatar large" /> : <div className="avatar large placeholder">{profile.full_name?.charAt(0)}</div>}
          <div><h3>{profile.full_name}</h3><p>{profile.enrolment_no}</p></div>
        </div>
        <div className="detail-grid modal-details">
          <div><span>Enrolment No.</span><strong>{profile.enrolment_no}</strong></div><div><span>Full Name</span><strong>{profile.full_name}</strong></div>
          <div><span>Father Name</span><strong>{profile.father_name || '—'}</strong></div><div><span>Date of Birth</span><strong>{fmtDate(profile.date_of_birth)}</strong></div>
          <div><span>Gender</span><strong>{profile.gender || '—'}</strong></div><div><span>Email</span><strong>{profile.email || '—'}</strong></div>
          <div><span>Phone No.</span><strong>{profile.phone || '—'}</strong></div><div><span>Department</span><strong>{profile.department || '—'}</strong></div>
          <div><span>Semester</span><strong>{profile.semester || '—'}</strong></div><div className="full-detail"><span>Address</span><strong>{profile.address || '—'}</strong></div>
        </div>
        <div className="modal-actions"><button className="secondary" onClick={() => setShowEdit(true)}>Edit profile</button><button className="primary" onClick={() => setShowProfile(false)}>Close</button></div>
      </div>
    </div>}

    {showEdit && <div className="modal-backdrop edit-profile-backdrop" onMouseDown={e => e.target === e.currentTarget && setShowEdit(false)}>
      <div className="student-modal edit-profile-modal">
        <div className="modal-head"><div><h2>Edit Profile</h2><p className="muted">Update your picture, email, phone number or password.</p></div><button className="modal-close" onClick={() => setShowEdit(false)}>×</button></div>
        <div className="edit-picture-row">
          {profile.profile_picture ? <img src={`${apiBase}${profile.profile_picture}`} className="avatar large" /> : <div className="avatar large placeholder">{profile.full_name?.charAt(0)}</div>}
          <label className="secondary upload-picture-btn"><input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadPhoto} disabled={busy} /> Change profile picture</label>
        </div>
        <form onSubmit={saveFullProfile} className="form-grid edit-profile-form">
          <Field label="Enrolment No." value={profile.enrolment_no} disabled />
          <Field label="Full Name" value={profile.full_name} disabled />
          <Field label="Email" type="email" value={editForm.email} onChange={e => setEditForm({...editForm, email: e.target.value})} required />
          <Field label="Phone No." value={editForm.phone} onChange={e => setEditForm({...editForm, phone: e.target.value})} />
          <Field label="New Password" type="password" value={editForm.password} onChange={e => setEditForm({...editForm, password: e.target.value})} placeholder="Leave blank to keep current password" />
          <p className="form-note">Password must be at least 6 characters when changed.</p>
          <div className="modal-actions edit-actions"><button type="button" className="secondary" onClick={() => setShowEdit(false)}>Cancel</button><button className="primary" disabled={busy}>Save changes</button></div>
        </form>
      </div>
    </div>}
  </Layout>;
}
