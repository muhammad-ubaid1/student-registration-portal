const API_URL =
  import.meta.env.VITE_API_URL ||
  'http://localhost:5000/api';

async function request(path, options = {}) {
  const token =
    localStorage.getItem('token');

  const headers = new Headers(
    options.headers || {}
  );

  if (token) {
    headers.set(
      'Authorization',
      `Bearer ${token}`
    );
  }

  if (!(options.body instanceof FormData)) {
    headers.set(
      'Content-Type',
      'application/json'
    );
  }

  const response = await fetch(
    `${API_URL}${path}`,
    {
      ...options,
      headers
    }
  );

  const contentType =
    response.headers.get(
      'content-type'
    ) || '';

  let body;

  if (
    contentType.includes(
      'application/json'
    )
  ) {
    body = await response.json();
  } else {
    body = await response.blob();
  }

  if (!response.ok) {
    throw new Error(
      body?.message ||
        'Request failed.'
    );
  }

  return body;
}

export const api = {

  /* ==========================================================
     AUTH
     ========================================================== */

  login: (payload) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  /*
    Student password reset.

    This endpoint is intentionally usable without
    being logged in.
  */
  studentForgotPassword: (payload) =>
    request(
      '/auth/student/forgot-password',
      {
        method: 'POST',
        body: JSON.stringify(payload)
      }
    ),

  me: () =>
    request('/auth/me'),

  /* ==========================================================
     ADMIN - STUDENTS
     ========================================================== */

  students: () =>
    request('/admin/students'),

  createStudent: (payload) =>
    request('/admin/students', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updateStudent: (id, payload) =>
    request(
      `/admin/students/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload)
      }
    ),

  uploadAdminStudentPicture: (
    id,
    formData
  ) =>
    request(
      `/admin/students/${id}/photo`,
      {
        method: 'POST',
        body: formData
      }
    ),

  deleteStudent: (id) =>
    request(
      `/admin/students/${id}`,
      {
        method: 'DELETE'
      }
    ),

  studentDetails: (id) =>
    request(
      `/admin/students/${id}/details`
    ),

  updateStudentRegistration: (
    id,
    courses
  ) =>
    request(
      `/admin/students/${id}/registration`,
      {
        method: 'PUT',
        body: JSON.stringify({
          courses
        })
      }
    ),

  downloadStudentPdf: (id) =>
    request(
      `/admin/students/${id}.pdf`
    ),

  /* ==========================================================
     ADMIN - COURSES
     ========================================================== */

  courses: () =>
    request('/admin/courses'),

  createCourse: (payload) =>
    request('/admin/courses', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updateCourse: (
    id,
    payload
  ) =>
    request(
      `/admin/courses/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload)
      }
    ),

  deleteCourse: (id) =>
    request(
      `/admin/courses/${id}`,
      {
        method: 'DELETE'
      }
    ),

  /* ==========================================================
     ADMIN - SETTINGS
     ========================================================== */

  settings: () =>
    request('/admin/settings'),

  setMinimumCredits: (
    credits
  ) =>
    request(
      '/admin/settings/minimum-credits',
      {
        method: 'PUT',
        body: JSON.stringify({
          minimumRegistrationCredits:
            credits
        })
      }
    ),

  /* ==========================================================
     ADMIN - PDF REPORTS
     ========================================================== */

  downloadAdminPdf: async (
    kind
  ) =>
    request(
      `/admin/reports/${kind}.pdf`
    ),

  downloadAllStudentsRegistrationPdf:
    async () =>
      request(
        '/admin/reports/all-students-registration.pdf'
      ),

  /* ==========================================================
     STUDENT - PROFILE
     ========================================================== */

  studentProfile: () =>
    request('/student/profile'),

  updateStudentProfile: (
    payload
  ) =>
    request(
      '/student/profile',
      {
        method: 'PUT',
        body: JSON.stringify(payload)
      }
    ),

  uploadProfilePicture: (
    formData
  ) =>
    request(
      '/student/profile/photo',
      {
        method: 'POST',
        body: formData
      }
    ),

  /* ==========================================================
     STUDENT - COURSES
     ========================================================== */

  studentCourses: () =>
    request('/student/courses'),

  /* ==========================================================
     STUDENT - REGISTRATION
     ========================================================== */

  registration: () =>
    request('/student/registration'),

  saveRegistration: (
    selections
  ) =>
    request(
      '/student/registration',
      {
        method: 'PUT',
        body: JSON.stringify({
          selections
        })
      }
    ),

  submitRegistration: () =>
    request(
      '/student/registration/submit',
      {
        method: 'POST',
        body: JSON.stringify({})
      }
    ),

  downloadRegistrationPdf: () =>
    request(
      '/student/registration.pdf'
    )
};

/* ============================================================
   FILE DOWNLOAD HELPER
   ============================================================ */

export function downloadBlob(
  blob,
  filename
) {
  const url =
    URL.createObjectURL(blob);

  const a =
    document.createElement('a');

  a.href = url;

  a.download = filename;

  document.body.appendChild(a);

  a.click();

  a.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}