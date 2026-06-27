const API_BASE = '/api';

export function getToken() {
  return localStorage.getItem('token');
}

export function getUser() {
  const raw = localStorage.getItem('user');
  return raw ? JSON.parse(raw) : null;
}

export function setAuth(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

async function request(path, options = {}) {
  const headers = { ...options.headers };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) throw new Error(data.error || data.message || 'Request failed');
  return data;
}

export const api = {
  // Auth
  register: (body) =>
    request('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  login: (body) =>
    request('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),

  me: () => request('/auth/me'),

  logout: () => request('/auth/logout', { method: 'POST' }),

  // Admin
  getDepartments: () => request('/admin/departments'),
  createDepartment: (body) =>
    request('/admin/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  updateDepartment: (id, body) =>
    request(`/admin/departments/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  deleteDepartment: (id) =>
    request(`/admin/departments/${id}`, { method: 'DELETE' }),

  createDoctor: (body) =>
    request('/admin/doctors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  updateDoctor: (id, body) =>
    request(`/admin/doctors/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  deleteDoctor: (id) =>
    request(`/admin/doctors/${id}`, { method: 'DELETE' }),

  getUsers: () => request('/admin/users'),
  getAuditLogs: () => request('/admin/audit-logs'),
  getAllAppointments: () => request('/admin/appointments'),

  // Doctor
  getDoctorSlots: (docId) => request(`/doctor/${docId}/slots`),
  createSlot: (docId, body) =>
    request(`/doctor/${docId}/slots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  updateSlotStatus: (slotId, status) =>
    request(`/doctor/slots/${slotId}?status=${status}`, { method: 'PUT' }),
  updateDoctorStatus: (docId, status) =>
    request(`/doctor/${docId}/status?status=${status}`, { method: 'PUT' }),
  getDoctorAppointments: (docId) => request(`/doctor/${docId}/appointments`),
  addMedicalNote: (docId, body) =>
    request(`/doctor/${docId}/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  editMedicalNote: (docId, noteId, body) =>
    request(`/doctor/${docId}/notes/${noteId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  getPatientHistory: (docId, patientId) =>
    request(`/doctor/${docId}/patients/${patientId}/history`),

  // Patient
  browseDoctors: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.departmentId) params.append('departmentId', filters.departmentId);
    if (filters.specialty) params.append('specialty', filters.specialty);
    if (filters.name) params.append('name', filters.name);
    return request(`/patient/doctors?${params.toString()}`);
  },
  getDoctorDetails: (docId) => request(`/patient/doctors/${docId}`),
  getAvailableSlots: (docId) => request(`/patient/doctors/${docId}/slots`),
  getPatientProfile: (patientId) => request(`/patient/patient/${patientId}/profile`),
  updatePatientProfile: (patientId, body) =>
    request(`/patient/patient/${patientId}/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  getPatientAppointments: (patientId) => request(`/patient/patient/${patientId}/appointments`),
  bookAppointment: (body) =>
    request('/patient/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  rescheduleAppointment: (apptId, newSlotId) =>
    request(`/patient/appointments/${apptId}?newSlotId=${newSlotId}`, { method: 'PUT' }),
  cancelAppointment: (apptId) =>
    request(`/patient/appointments/${apptId}`, { method: 'DELETE' }),

  // Query / Trace
  queryAppointment: (code) => request(`/query/${encodeURIComponent(code)}`),
  getQueryLogs: () => request('/query/logs/all'),
};
