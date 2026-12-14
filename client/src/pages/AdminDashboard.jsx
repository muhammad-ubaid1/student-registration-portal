import { useEffect, useMemo, useRef, useState } from 'react';
import Layout from '../components/Layout';
import Field from '../components/Field';
import { api, downloadBlob } from '../services/api';

const emptyStudent = { enrolmentNo:'', password:'', email:'', phone:'', fullName:'', fatherName:'', dateOfBirth:'', gender:'', address:'', department:'', semester:'' };
const emptyCourse = { courseNo:'', courseName:'', department:'', semester:'', credits:3 };

function fmtDate(value) { return value ? String(value).slice(0, 10) : '—'; }

export default function AdminDashboard() {
  const [students, setStudents] = useState([]), [courses, setCourses] = useState([]), [minCredits, setMinCredits] = useState(12);
  const [studentForm, setStudentForm] = useState(emptyStudent), [editingStudent, setEditingStudent] = useState(null);
  const [courseForm, setCourseForm] = useState(emptyCourse), [editingCourse, setEditingCourse] = useState(null);
  const [message, setMessage] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [studentSearch, setStudentSearch] = useState(''), [semesterFilter, setSemesterFilter] = useState(''), [departmentFilter, setDepartmentFilter] = useState('');
  const [studentSort, setStudentSort] = useState('semester-asc');
  const [viewingStudent, setViewingStudent] = useState(null), [detailsBusy, setDetailsBusy] = useState(false);
  const [editingRegistration, setEditingRegistration] = useState(false), [registrationSelection, setRegistrationSelection] = useState({}), [registrationBusy, setRegistrationBusy] = useState(false);
  const flashTimer = useRef(null), errorTimer = useRef(null);
  useEffect(() => () => { clearTimeout(flashTimer.current); clearTimeout(errorTimer.current); }, []);

  async function load() {
    const [s, c, settings] = await Promise.all([api.students(), api.courses(), api.settings()]);
    setStudents(s); setCourses(c); setMinCredits(settings.minimum_registration_credits);
  }
  useEffect(() => { load().catch(e => showError(e.message)); }, []);
  const flash = (msg='') => { clearTimeout(flashTimer.current); setMessage(msg); setError(''); if (msg) flashTimer.current = setTimeout(() => setMessage(''), 3000); };
  const showError = (msg='') => { clearTimeout(errorTimer.current); setError(msg); setMessage(''); if (msg) errorTimer.current = setTimeout(() => setError(''), 4000); };

  async function submitStudent(e) {
    e.preventDefault(); setBusy(true); flash();
    try {
      if (editingStudent) { const { enrolmentNo, ...payload } = studentForm; await api.updateStudent(editingStudent.id, payload); flash('Student updated.'); }
      else { await api.createStudent(studentForm); flash('Student registered.'); }
      setStudentForm(emptyStudent); setEditingStudent(null); await load();
    } catch (e) { showError(e.message); } finally { setBusy(false); }
  }
  function editStudent(s) { setEditingStudent(s); setStudentForm({ enrolmentNo:s.enrolment_no, password:'', email:s.email, phone:s.phone||'', fullName:s.full_name, fatherName:s.father_name||'', dateOfBirth:s.date_of_birth?.slice(0,10)||'', gender:s.gender||'', address:s.address||'', department:s.department||'', semester:s.semester||'' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  async function removeStudent(id) { if (!confirm('Delete this student?')) return; try { await api.deleteStudent(id); flash('Student deleted.'); await load(); } catch(e) { showError(e.message); } }
  async function openStudentDetails(s) {
    setDetailsBusy(true);
    try {
      setViewingStudent(await api.studentDetails(s.id));
      setEditingRegistration(false);
      setRegistrationSelection({});
    } catch(e) {
      showError(e.message);
    } finally {
      setDetailsBusy(false);
    }
  }

  function startRegistrationEdit() {
    if (!viewingStudent) return;
    const selection = {};
    for (const c of viewingStudent.registration.courses || []) {
      selection[c.id] = c.mode || 'A';
    }
    setRegistrationSelection(selection);
    setEditingRegistration(true);
  }

  function toggleRegistrationCourse(courseId) {
    setRegistrationSelection(prev => {
      const next = { ...prev };
      if (next[courseId]) delete next[courseId];
      else next[courseId] = 'A';
      return next;
    });
  }

  function setRegistrationMode(courseId, mode) {
    setRegistrationSelection(prev => ({ ...prev, [courseId]: mode }));
  }

  async function saveRegistrationChanges() {
    if (!viewingStudent) return;

    const selectedCourses = Object.entries(
      registrationSelection
    ).map(([courseId, mode]) => ({
      courseId: Number(courseId),
      mode
    }));

    setRegistrationBusy(true);

    try {
      const result =
        await api.updateStudentRegistration(
          viewingStudent.student.id,
          selectedCourses
        );

      setViewingStudent(prev => ({
        ...prev,
        registration: result.registration
      }));

      setEditingRegistration(false);
      setRegistrationSelection({});

      flash('Registered courses updated.');
    } catch (e) {
      showError(e.message);
    } finally {
      setRegistrationBusy(false);
    }
  }

  function coursesForStudent(student) {
    if (!student) return [];
    const semester = Number(student.semester);
    return courses.filter(c =>
      Number(c.semester) === semester &&
      (semester <= 2 || String(c.department || '') === String(student.department || ''))
    );
  }

  async function submitCourse(e) {
    e.preventDefault(); setBusy(true); flash();
    try { editingCourse ? await api.updateCourse(editingCourse.id, courseForm) : await api.createCourse(courseForm); flash(editingCourse ? 'Course updated.' : 'Course added.'); setCourseForm(emptyCourse); setEditingCourse(null); await load(); }
    catch(e) { showError(e.message); } finally { setBusy(false); }
  }
  function editCourse(c) { setEditingCourse(c); setCourseForm({ courseNo:c.course_no, courseName:c.course_name, department:c.department||'', semester:c.semester, credits:c.credits }); }
  async function removeCourse(id) { if (!confirm('Delete this course?')) return; try { await api.deleteCourse(id); flash('Course deleted.'); await load(); } catch(e) { showError(e.message); } }
  async function saveMin(e) { e.preventDefault(); try { const r = await api.setMinimumCredits(Number(minCredits)); setMinCredits(r.minimum_registration_credits); flash('Minimum registration credits updated.'); } catch(e) { showError(e.message); } }
  async function pdf(kind, name) { try { downloadBlob(await api.downloadAdminPdf(kind), name); } catch(e) { showError(e.message); } }
  async function allRegistrationsPdf() { try { downloadBlob(await api.downloadAllStudentsRegistrationPdf(), 'all-students-registrations.pdf'); flash('All students registration PDF generated.'); } catch(e) { showError(e.message); } }
  async function studentPdf(id, enrolment) { try { downloadBlob(await api.downloadStudentPdf(id), `${enrolment}-details.pdf`); flash('Student PDF generated.'); } catch(e) { showError(e.message); } }

  const semesters = useMemo(() => [...new Set(students.map(s => s.semester).filter(Boolean))].sort((a,b)=>Number(a)-Number(b)), [students]);
  const departments = useMemo(() => [...new Set(students.map(s => s.department).filter(Boolean))].sort((a,b)=>a.localeCompare(b)), [students]);
  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    const list = students.filter(s => (!q || String(s.enrolment_no).toLowerCase().includes(q)) && (!semesterFilter || String(s.semester) === semesterFilter) && (!departmentFilter || (s.department || '') === departmentFilter));
    return [...list].sort((a,b) => {
      if (studentSort === 'semester-asc') return Number(a.semester||999) - Number(b.semester||999) || String(a.enrolment_no).localeCompare(String(b.enrolment_no));
      if (studentSort === 'semester-desc') return Number(b.semester||0) - Number(a.semester||0) || String(a.enrolment_no).localeCompare(String(b.enrolment_no));
      if (studentSort === 'enrolment-asc') return String(a.enrolment_no).localeCompare(String(b.enrolment_no));
      if (studentSort === 'enrolment-desc') return String(b.enrolment_no).localeCompare(String(a.enrolment_no));
      if (studentSort === 'department-asc') return String(a.department||'').localeCompare(String(b.department||'')) || String(a.enrolment_no).localeCompare(String(b.enrolment_no));
      return String(b.department||'').localeCompare(String(a.department||'')) || String(a.enrolment_no).localeCompare(String(b.enrolment_no));
    });
  }, [students, studentSearch, semesterFilter, departmentFilter, studentSort]);

  return <Layout title="Admin Dashboard">
    {message && <div className="toast success-toast" role="status">{message}</div>}
    {error && <div className="toast error-toast" role="alert">{error}</div>}
    <div className="admin-overview">
      <div className="admin-stat-card"><span>Total Students</span><strong>{students.length}</strong><small>Registered student accounts</small></div>
      <div className="admin-stat-card"><span>Total Courses</span><strong>{courses.length}</strong><small>Available course records</small></div>
      <div className="admin-stat-card"><span>Departments</span><strong>{new Set(students.map(s => s.department).filter(Boolean)).size}</strong><small>Departments represented</small></div>
      <div className="admin-stat-card"><span>Minimum Credits</span><strong>{minCredits}</strong><small>Required before submission</small></div>
    </div>
    <div className="toolbar">
      <button className="secondary" onClick={() => pdf('students','students-report.pdf')}>Students PDF</button>
      <button className="secondary" onClick={() => pdf('courses','courses-report.pdf')}>Courses PDF</button>
      <button className="secondary" onClick={allRegistrationsPdf}>All Students + Courses PDF</button>
    </div>
    <div className="grid two">
      <section className="card"><div className="card-head"><div><h2>{editingStudent ? 'Modify Student' : 'Register Student'}</h2><p className="muted">Create and maintain student accounts and academic details.</p></div>{editingStudent && <button className="link-btn" onClick={() => {setEditingStudent(null);setStudentForm(emptyStudent)}}>Cancel</button>}</div>
        <form onSubmit={submitStudent} className="form-grid two-col">
          {editingStudent && <label className="field full"><span>Profile Picture</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{ if(e.target.files[0]){ try{ const fd=new FormData(); fd.append('profilePicture',e.target.files[0]); await api.uploadAdminStudentPicture(editingStudent.id,fd); flash('Student profile picture updated.'); await load(); }catch(err){showError(err.message);} } }} /></label>}
          <Field label="Enrolment No." value={studentForm.enrolmentNo} onChange={e=>setStudentForm({...studentForm,enrolmentNo:e.target.value})} required disabled={!!editingStudent}/>
          <Field label={editingStudent?'New Password (optional)':'Password'} type="password" value={studentForm.password} onChange={e=>setStudentForm({...studentForm,password:e.target.value})} required={!editingStudent}/>
          <Field label="Full Name" value={studentForm.fullName} onChange={e=>setStudentForm({...studentForm,fullName:e.target.value})} required/>
          <Field label="Email" type="email" value={studentForm.email} onChange={e=>setStudentForm({...studentForm,email:e.target.value})} required/>
          <Field label="Phone" value={studentForm.phone} onChange={e=>setStudentForm({...studentForm,phone:e.target.value})}/><Field label="Father Name" value={studentForm.fatherName} onChange={e=>setStudentForm({...studentForm,fatherName:e.target.value})}/>
          <Field label="Date of Birth" type="date" value={studentForm.dateOfBirth} onChange={e=>setStudentForm({...studentForm,dateOfBirth:e.target.value})}/><Field label="Gender" value={studentForm.gender} onChange={e=>setStudentForm({...studentForm,gender:e.target.value})}/>
          <Field label="Department" value={studentForm.department} onChange={e=>setStudentForm({...studentForm,department:e.target.value})}/><Field label="Semester" type="number" min="1" value={studentForm.semester} onChange={e=>setStudentForm({...studentForm,semester:e.target.value})}/>
          <label className="field full"><span>Address</span><textarea value={studentForm.address} onChange={e=>setStudentForm({...studentForm,address:e.target.value})}/></label>
          <button className="primary" disabled={busy}>{editingStudent?'Save changes':'Register student'}</button>
        </form>
      </section>

      <section className="card"><div className="card-head"><div><h2>Courses</h2><p className="muted">Create courses and control semester/department availability.</p></div></div>
        <form onSubmit={submitCourse} className="form-grid"><Field label="Course No." value={courseForm.courseNo} onChange={e=>setCourseForm({...courseForm,courseNo:e.target.value})} required/><Field label="Course Name" value={courseForm.courseName} onChange={e=>setCourseForm({...courseForm,courseName:e.target.value})} required/>
          <Field label="Department" value={courseForm.department} onChange={e=>setCourseForm({...courseForm,department:e.target.value})} required={Number(courseForm.semester)>=3}/><Field label="Semester" type="number" min="1" value={courseForm.semester} onChange={e=>setCourseForm({...courseForm,semester:e.target.value})} required/><Field label="No. of Credits" type="number" min="1" value={courseForm.credits} onChange={e=>setCourseForm({...courseForm,credits:e.target.value})} required/>
          <p className="form-note full">For Semesters 1 and 2, courses are common to all departments. For Semester 3 onward, enter the department so only matching students can see the course. Modes A, B and C are selected by students during registration.</p>
          <button className="primary" disabled={busy}>{editingCourse?'Save course':'Add course'}</button>{editingCourse && <button type="button" className="secondary" onClick={()=>{setEditingCourse(null);setCourseForm(emptyCourse)}}>Cancel</button>}
        </form>
        <div className="table-wrap admin-course-table"><table><thead><tr><th>No.</th><th>Name</th><th>Department</th><th>Semester</th><th>Cr.</th><th>Actions</th></tr></thead><tbody>{courses.map(c=><tr key={c.id}><td>{c.course_no}</td><td>{c.course_name}</td><td>{c.department || (Number(c.semester) <= 2 ? "All Departments" : "—")}</td><td>{c.semester}</td><td>{c.credits}</td><td><button className="link-btn" onClick={()=>editCourse(c)}>Edit</button><button className="danger-link" onClick={()=>removeCourse(c.id)}>Delete</button></td></tr>)}</tbody></table></div>
      </section>
    </div>

    <section className="card"><div className="card-head"><div><h2>Registration Rule</h2><p className="muted">Set the minimum credits required for final registration submission.</p></div></div><form className="inline-form" onSubmit={saveMin}><Field label="Minimum registration credits" type="number" min="1" value={minCredits} onChange={e=>setMinCredits(e.target.value)}/><button className="primary">Save rule</button></form></section>

    <section className="card students-admin-card">
      <div className="card-head"><div><h2>Students</h2><p className="muted">Showing {filteredStudents.length} of {students.length} student(s).</p></div></div>
      <div className="student-controls">
        <Field label="Search enrolment no." value={studentSearch} onChange={e=>setStudentSearch(e.target.value)} placeholder="e.g. GM4567" />
        <label className="field"><span>Filter by Semester</span><select value={semesterFilter} onChange={e=>setSemesterFilter(e.target.value)}><option value="">All semesters</option>{semesters.map(s=><option key={s} value={s}>{s}</option>)}</select></label>
        <label className="field"><span>Filter by Department</span><select value={departmentFilter} onChange={e=>setDepartmentFilter(e.target.value)}><option value="">All departments</option>{departments.map(d=><option key={d} value={d}>{d}</option>)}</select></label>
        <label className="field"><span>Sort students</span><select value={studentSort} onChange={e=>setStudentSort(e.target.value)}>
          <option value="semester-asc">Semester ↑</option><option value="semester-desc">Semester ↓</option><option value="enrolment-asc">Enrolment No. ↑</option><option value="enrolment-desc">Enrolment No. ↓</option><option value="department-asc">Department A–Z</option><option value="department-desc">Department Z–A</option>
        </select></label>
      </div>
      <div className="table-wrap admin-student-table"><table><thead><tr><th>Enrolment</th><th>Name</th><th>Email</th><th>Phone</th><th>Department</th><th>Semester</th><th>Actions</th></tr></thead><tbody>
        {filteredStudents.length ? filteredStudents.map(s=><tr key={s.id}><td>{s.enrolment_no}</td><td>{s.full_name}</td><td>{s.email}</td><td>{s.phone||'—'}</td><td>{s.department||'—'}</td><td>{s.semester||'—'}</td><td className="action-cell"><button className="link-btn" onClick={()=>openStudentDetails(s)} disabled={detailsBusy}>View full</button><button className="link-btn" onClick={()=>editStudent(s)}>Modify</button><button className="danger-link" onClick={()=>removeStudent(s.id)}>Delete</button></td></tr>) : <tr><td colSpan="7" className="empty-table">No students match the current search/filter.</td></tr>}
      </tbody></table></div>
    </section>

    {viewingStudent && <div className="modal-backdrop" onClick={()=>setViewingStudent(null)}><div className="student-modal" onClick={e=>e.stopPropagation()}>
      <div className="modal-head"><div><h2>Student Details</h2><p className="muted">Complete student profile and registered courses.</p></div><button className="modal-close" onClick={()=>setViewingStudent(null)}>×</button></div>
      <div className="modal-profile">
        {viewingStudent.student.profile_picture ? <img src={`${(import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api$/, '')}${viewingStudent.student.profile_picture}`} className="avatar large" /> : <div className="avatar large placeholder">{viewingStudent.student.full_name?.charAt(0)}</div>}
        <div><h3>{viewingStudent.student.full_name}</h3><p>{viewingStudent.student.enrolment_no}</p></div>
      </div>
      <div className="detail-grid modal-details"><div><span>Enrolment No.</span><strong>{viewingStudent.student.enrolment_no}</strong></div><div><span>Full Name</span><strong>{viewingStudent.student.full_name}</strong></div><div><span>Father Name</span><strong>{viewingStudent.student.father_name||'—'}</strong></div><div><span>Date of Birth</span><strong>{fmtDate(viewingStudent.student.date_of_birth)}</strong></div><div><span>Gender</span><strong>{viewingStudent.student.gender||'—'}</strong></div><div><span>Email</span><strong>{viewingStudent.student.email}</strong></div><div><span>Phone</span><strong>{viewingStudent.student.phone||'—'}</strong></div><div><span>Department</span><strong>{viewingStudent.student.department||'—'}</strong></div><div><span>Semester</span><strong>{viewingStudent.student.semester||'—'}</strong></div><div className="full-detail"><span>Address</span><strong>{viewingStudent.student.address||'—'}</strong></div></div>
      <div className="registered-section">
        <div className="modal-section-head"><h3>Registered Courses</h3><span className={`status ${viewingStudent.registration.status === 'SUBMITTED' ? 'submitted' : 'draft'}`}>{viewingStudent.registration.status}</span></div>

        {!editingRegistration ? (
          <>
            {viewingStudent.registration.courses.length ? <div className="table-wrap"><table><thead><tr><th>No.</th><th>Course</th><th>Semester</th><th>Mode</th><th>Credits</th></tr></thead><tbody>{viewingStudent.registration.courses.map(c=><tr key={c.id}><td>{c.course_no}</td><td>{c.course_name}</td><td>{c.semester}</td><td>{c.mode}</td><td>{c.credits}</td></tr>)}</tbody></table></div> : <p className="empty-state">No courses registered.</p>}
            <div className="course-total">Total Credits: <strong>{viewingStudent.registration.total_credits}</strong>{viewingStudent.registration.submitted_at && <span>Submitted: {new Date(viewingStudent.registration.submitted_at).toLocaleString()}</span>}</div>
          </>
        ) : (
          <div className="admin-registration-editor">
            <p className="form-note">Select courses available for this student's semester and department. The Admin can also change the mode (A, B, or C).</p>
            <div className="table-wrap">
              <table><thead><tr><th>Select</th><th>No.</th><th>Course</th><th>Department</th><th>Mode</th><th>Credits</th></tr></thead><tbody>
                {coursesForStudent(viewingStudent.student).length ? coursesForStudent(viewingStudent.student).map(c => {
                  const selected = Object.prototype.hasOwnProperty.call(registrationSelection, c.id);
                  return <tr key={c.id}>
                    <td><input type="checkbox" checked={selected} onChange={()=>toggleRegistrationCourse(c.id)} /></td>
                    <td>{c.course_no}</td><td>{c.course_name}</td><td>{c.department || (Number(c.semester) <= 2 ? 'All Departments' : '—')}</td>
                    <td><select value={selected ? registrationSelection[c.id] : 'A'} disabled={!selected} onChange={e=>setRegistrationMode(c.id, e.target.value)}>
                      <option value="A">A</option><option value="B">B</option><option value="C">C</option>
                    </select></td>
                    <td>{c.credits}</td>
                  </tr>;
                }) : <tr><td colSpan="6" className="empty-table">No eligible courses for this student.</td></tr>}
              </tbody></table>
            </div>
            <div className="course-total">Selected Credits: <strong>{coursesForStudent(viewingStudent.student).filter(c => Object.prototype.hasOwnProperty.call(registrationSelection, c.id)).reduce((sum,c)=>sum+Number(c.credits||0),0)}</strong></div>
            <div className="modal-actions"><button className="secondary" onClick={()=>{setEditingRegistration(false);setRegistrationSelection({});}} disabled={registrationBusy}>Cancel</button><button className="primary" onClick={saveRegistrationChanges} disabled={registrationBusy}>{registrationBusy ? 'Saving...' : 'Save Courses'}</button></div>
          </div>
        )}
      </div>
      <div className="modal-actions"><button className="secondary" onClick={()=>studentPdf(viewingStudent.student.id, viewingStudent.student.enrolment_no)}>Download Student PDF</button>{!editingRegistration && <button className="secondary" onClick={startRegistrationEdit}>Edit Registered Courses</button>}<button className="primary" onClick={()=>setViewingStudent(null)}>Close</button></div>
    </div></div>}
  </Layout>;
}
