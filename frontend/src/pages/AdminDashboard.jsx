import { useState, useEffect } from 'react';
import { api } from '../api';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('stats');
  
  // States for lists
  const [stats, setStats] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [queryLogs, setQueryLogs] = useState([]);

  // Form states
  const [docForm, setDocForm] = useState({
    username: '',
    email: '',
    password: '',
    name: '',
    specialty: '',
    qualification: '',
    consultationFee: '',
    departmentId: '',
  });
  const [editingDocId, setEditingDocId] = useState(null);

  const [deptName, setDeptName] = useState('');
  const [editingDeptId, setEditingDeptId] = useState(null);

  const [statusMsg, setStatusMsg] = useState({ success: '', error: '' });

  useEffect(() => {
    loadStats();
    loadDoctors();
    loadDepartments();
    loadUsers();
    loadAuditLogs();
    loadQueryLogs();
  }, []);

  const loadStats = () => {
    api.getAuditLogs(); // preload
    api.getAllAppointments(); // preload
    // We fetch reports dashboard stats
    api.me()
      .then(() => {
        // fetch dashboard
        fetch('/api/reports/dashboard', {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        })
          .then(res => res.json())
          .then(setStats)
          .catch(console.error);
      });
  };

  const loadDoctors = () => {
    api.browseDoctors()
      .then(setDoctors)
      .catch(console.error);
  };

  const loadDepartments = () => {
    api.getDepartments()
      .then(setDepartments)
      .catch(console.error);
  };

  const loadUsers = () => {
    api.getUsers()
      .then(setUsers)
      .catch(console.error);
  };

  const loadAuditLogs = () => {
    api.getAuditLogs()
      .then(setAuditLogs)
      .catch(console.error);
  };

  const loadQueryLogs = () => {
    api.getQueryLogs()
      .then(res => setQueryLogs(res.logs || []))
      .catch(console.error);
  };

  // Manage Doctors
  const handleDocSubmit = async (e) => {
    e.preventDefault();
    setStatusMsg({ success: '', error: '' });

    try {
      if (editingDocId) {
        await api.updateDoctor(editingDocId, {
          name: docForm.name,
          specialty: docForm.specialty,
          qualification: docForm.qualification,
          consultationFee: docForm.consultationFee,
          departmentId: docForm.departmentId,
          status: 'AVAILABLE'
        });
        setStatusMsg({ success: 'Doctor updated successfully!', error: '' });
      } else {
        await api.createDoctor(docForm);
        setStatusMsg({ success: 'Doctor profile created successfully!', error: '' });
      }
      setDocForm({
        username: '',
        email: '',
        password: '',
        name: '',
        specialty: '',
        qualification: '',
        consultationFee: '',
        departmentId: '',
      });
      setEditingDocId(null);
      loadDoctors();
      loadStats();
    } catch (err) {
      setStatusMsg({ success: '', error: err.message || 'Action failed' });
    }
  };

  const handleEditDoc = (doc) => {
    setEditingDocId(doc.doctorId);
    setDocForm({
      username: doc.username || 'N/A',
      email: doc.email || 'N/A',
      password: 'N/A',
      name: doc.name,
      specialty: doc.specialty,
      qualification: doc.qualification,
      consultationFee: doc.consultationFee,
      departmentId: doc.departmentId,
    });
  };

  const handleDeleteDoc = async (id) => {
    if (!window.confirm('Are you sure you want to delete this doctor? This action is irreversible.')) return;
    setStatusMsg({ success: '', error: '' });
    try {
      await api.deleteDoctor(id);
      setStatusMsg({ success: 'Doctor deleted successfully!', error: '' });
      loadDoctors();
      loadStats();
    } catch (err) {
      setStatusMsg({ success: '', error: err.message || 'Failed to delete doctor' });
    }
  };

  // Manage Departments
  const handleDeptSubmit = async (e) => {
    e.preventDefault();
    setStatusMsg({ success: '', error: '' });

    try {
      if (editingDeptId) {
        await api.updateDepartment(editingDeptId, { departmentName: deptName });
        setStatusMsg({ success: 'Department updated successfully!', error: '' });
      } else {
        await api.createDepartment({ departmentName: deptName });
        setStatusMsg({ success: 'Department created successfully!', error: '' });
      }
      setDeptName('');
      setEditingDeptId(null);
      loadDepartments();
      loadStats();
    } catch (err) {
      setStatusMsg({ success: '', error: err.message || 'Action failed' });
    }
  };

  const handleEditDept = (dept) => {
    setEditingDeptId(dept.departmentId);
    setDeptName(dept.departmentName);
  };

  const handleDeleteDept = async (id) => {
    if (!window.confirm('Are you sure you want to delete this department?')) return;
    setStatusMsg({ success: '', error: '' });
    try {
      await api.deleteDepartment(id);
      setStatusMsg({ success: 'Department deleted successfully!', error: '' });
      loadDepartments();
      loadStats();
    } catch (err) {
      setStatusMsg({ success: '', error: err.message || 'Failed to delete department' });
    }
  };

  return (
    <div className="page container">
      <div className="page-header">
        <h1>Admin Dashboard</h1>
        <p>System metrics, clinical personnel management, and system-wide audits</p>
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-sidebar">
          <h3>Modules</h3>
          <ul className="sidebar-menu">
            <li>
              <button
                type="button"
                className={activeTab === 'stats' ? 'active' : ''}
                onClick={() => { setActiveTab('stats'); setStatusMsg({ success: '', error: '' }); }}
              >
                BI Reports
              </button>
            </li>
            <li>
              <button
                type="button"
                className={activeTab === 'doctors' ? 'active' : ''}
                onClick={() => { setActiveTab('doctors'); setStatusMsg({ success: '', error: '' }); }}
              >
                Manage Doctors
              </button>
            </li>
            <li>
              <button
                type="button"
                className={activeTab === 'departments' ? 'active' : ''}
                onClick={() => { setActiveTab('departments'); setStatusMsg({ success: '', error: '' }); }}
              >
                Manage Departments
              </button>
            </li>
            <li>
              <button
                type="button"
                className={activeTab === 'users' ? 'active' : ''}
                onClick={() => { setActiveTab('users'); setStatusMsg({ success: '', error: '' }); }}
              >
                Users List
              </button>
            </li>
            <li>
              <button
                type="button"
                className={activeTab === 'audit' ? 'active' : ''}
                onClick={() => { setActiveTab('audit'); setStatusMsg({ success: '', error: '' }); }}
              >
                System Audit Logs
              </button>
            </li>
            <li>
              <button
                type="button"
                className={activeTab === 'queries' ? 'active' : ''}
                onClick={() => { setActiveTab('queries'); setStatusMsg({ success: '', error: '' }); }}
              >
                QR Trace Logs
              </button>
            </li>
          </ul>
        </div>

        <div className="dashboard-panel">
          {statusMsg.success && <div className="form-success">{statusMsg.success}</div>}
          {statusMsg.error && <div className="form-error">{statusMsg.error}</div>}

          {activeTab === 'stats' && stats && (
            <div>
              <h2>BI Reports Analytics</h2>
              <div className="dashboard-stats-row" style={{ marginTop: '1rem' }}>
                <div className="stat-box">
                  <h4>Total Patients</h4>
                  <p>{stats.totalPatients}</p>
                </div>
                <div className="stat-box">
                  <h4>Total Doctors</h4>
                  <p>{stats.totalDoctors}</p>
                </div>
                <div className="stat-box">
                  <h4>Departments</h4>
                  <p>{stats.totalDepartments}</p>
                </div>
                <div className="stat-box">
                  <h4>Total Bookings</h4>
                  <p>{stats.totalAppointments}</p>
                </div>
              </div>

              <div className="dashboard-stats-row">
                <div className="stat-box">
                  <h4>Scheduled</h4>
                  <p style={{ color: 'var(--accent)' }}>{stats.pendingAppointments}</p>
                </div>
                <div className="stat-box">
                  <h4>Completed</h4>
                  <p style={{ color: 'var(--success)' }}>{stats.completedAppointments}</p>
                </div>
                <div className="stat-box">
                  <h4>Cancelled</h4>
                  <p style={{ color: 'var(--error)' }}>{stats.cancelledAppointments}</p>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginTop: '1.5rem' }}>
                <div className="card">
                  <h3>Doctor Workload</h3>
                  <ul style={{ marginTop: '1rem', listStyle: 'none' }}>
                    {Object.entries(stats.doctorWorkload).map(([name, count]) => (
                      <li key={name} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid var(--cream-dark)' }}>
                        <span>{name}</span>
                        <strong>{count} bookings</strong>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="card">
                  <h3>Department Statistics</h3>
                  <ul style={{ marginTop: '1rem', listStyle: 'none' }}>
                    {Object.entries(stats.departmentStats).map(([dept, count]) => (
                      <li key={dept} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid var(--cream-dark)' }}>
                        <span>{dept}</span>
                        <strong>{count} bookings</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'doctors' && (
            <div>
              <h2>Manage Clinical Doctors</h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '2rem', marginTop: '1rem' }}>
                <div>
                  <h3>Doctors Directory</h3>
                  <div className="table-responsive">
                    <table className="dashboard-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Specialty</th>
                          <th>Department</th>
                          <th>Fee</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {doctors.map((doc) => (
                          <tr key={doc.doctorId}>
                            <td>{doc.name}</td>
                            <td>{doc.specialty}</td>
                            <td>{doc.departmentName}</td>
                            <td>${doc.consultationFee}</td>
                            <td>
                              <div style={{ display: 'flex', gap: '0.25rem' }}>
                                <button
                                  type="button"
                                  className="btn btn-gold btn-sm"
                                  style={{ padding: '0.2rem 0.5rem' }}
                                  onClick={() => handleEditDoc(doc)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  style={{ padding: '0.2rem 0.5rem' }}
                                  onClick={() => handleDeleteDoc(doc.doctorId)}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="card">
                  <h3>{editingDocId ? 'Edit Doctor Profile' : 'Add New Doctor Profile'}</h3>
                  <form onSubmit={handleDocSubmit} style={{ marginTop: '1rem' }}>
                    {!editingDocId && (
                      <>
                        <div className="form-group">
                          <label htmlFor="username">Username</label>
                          <input
                            type="text"
                            value={docForm.username}
                            onChange={(e) => setDocForm({ ...docForm, username: e.target.value })}
                            required
                          />
                        </div>
                        <div className="form-group">
                          <label htmlFor="email">Email</label>
                          <input
                            type="email"
                            value={docForm.email}
                            onChange={(e) => setDocForm({ ...docForm, email: e.target.value })}
                            required
                          />
                        </div>
                        <div className="form-group">
                          <label htmlFor="password">Password</label>
                          <input
                            type="password"
                            value={docForm.password}
                            onChange={(e) => setDocForm({ ...docForm, password: e.target.value })}
                            required
                          />
                        </div>
                      </>
                    )}
                    <div className="form-group">
                      <label htmlFor="name">Full Name</label>
                      <input
                        type="text"
                        value={docForm.name}
                        onChange={(e) => setDocForm({ ...docForm, name: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="specialty">Specialty</label>
                      <input
                        type="text"
                        value={docForm.specialty}
                        onChange={(e) => setDocForm({ ...docForm, specialty: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="qualification">Qualification</label>
                      <input
                        type="text"
                        value={docForm.qualification}
                        onChange={(e) => setDocForm({ ...docForm, qualification: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="consultationFee">Consultation Fee ($)</label>
                        <input
                          type="number"
                          value={docForm.consultationFee}
                          onChange={(e) => setDocForm({ ...docForm, consultationFee: e.target.value })}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="departmentId">Department</label>
                        <select
                          value={docForm.departmentId}
                          onChange={(e) => setDocForm({ ...docForm, departmentId: e.target.value })}
                          required
                        >
                          <option value="">Select Department</option>
                          {departments.map((dept) => (
                            <option key={dept.departmentId} value={dept.departmentId}>
                              {dept.departmentName}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                      <button type="submit" className="btn btn-primary btn-sm">
                        {editingDocId ? 'Update Doctor' : 'Create Profile'}
                      </button>
                      {editingDocId && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            setEditingDocId(null);
                            setDocForm({
                              username: '',
                              email: '',
                              password: '',
                              name: '',
                              specialty: '',
                              qualification: '',
                              consultationFee: '',
                              departmentId: '',
                            });
                          }}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'departments' && (
            <div>
              <h2>Manage Hospital Departments</h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '2rem', marginTop: '1rem' }}>
                <div>
                  <h3>Departments Directory</h3>
                  <div className="table-responsive">
                    <table className="dashboard-table">
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Department Name</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {departments.map((dept) => (
                          <tr key={dept.departmentId}>
                            <td>{dept.departmentId}</td>
                            <td>{dept.departmentName}</td>
                            <td>
                              <div style={{ display: 'flex', gap: '0.25rem' }}>
                                <button
                                  type="button"
                                  className="btn btn-gold btn-sm"
                                  style={{ padding: '0.2rem 0.5rem' }}
                                  onClick={() => handleEditDept(dept)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  style={{ padding: '0.2rem 0.5rem' }}
                                  onClick={() => handleDeleteDept(dept.departmentId)}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="card">
                  <h3>{editingDeptId ? 'Edit Department' : 'Create Department'}</h3>
                  <form onSubmit={handleDeptSubmit} style={{ marginTop: '1rem' }}>
                    <div className="form-group">
                      <label htmlFor="deptName">Department Name</label>
                      <input
                        type="text"
                        value={deptName}
                        onChange={(e) => setDeptName(e.target.value)}
                        placeholder="e.g. Neurology"
                        required
                      />
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                      <button type="submit" className="btn btn-primary btn-sm">
                        {editingDeptId ? 'Update Department' : 'Create Department'}
                      </button>
                      {editingDeptId && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => { setEditingDeptId(null); setDeptName(''); }}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div>
              <h2>System Users Directory</h2>
              <div className="table-responsive">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th>User ID</th>
                      <th>Username</th>
                      <th>Email Address</th>
                      <th>Role Profile</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td>{u.id}</td>
                        <td>{u.username}</td>
                        <td>{u.email}</td>
                        <td>
                          <span className={`role-badge role-badge--${u.role.toLowerCase()}`}>{u.role}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'audit' && (
            <div>
              <h2>System Audit Logs</h2>
              <div className="table-responsive" style={{ maxHeight: '500px', overflowY: 'auto' }}>
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th>Log ID</th>
                      <th>Action</th>
                      <th>Performed By</th>
                      <th>Timestamp</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log) => (
                      <tr key={log.logId}>
                        <td>{log.logId}</td>
                        <td><strong>{log.action}</strong></td>
                        <td>{log.performedBy}</td>
                        <td>{new Date(log.timestamp).toLocaleString()}</td>
                        <td>{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'queries' && (
            <div>
              <h2>QR Trace Query Audits</h2>
              <div className="table-responsive" style={{ maxHeight: '500px', overflowY: 'auto' }}>
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Booking Code</th>
                      <th>IP Address</th>
                      <th>Trace Result</th>
                      <th>Queried At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {queryLogs.map((log) => (
                      <tr key={log.id}>
                        <td>{log.id}</td>
                        <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{log.appointment_code}</td>
                        <td>{log.ip_address}</td>
                        <td>
                          <span className={`status-badge status-badge--${log.query_result === 'FOUND' ? 'active' : 'unavailable'}`}>
                            {log.query_result}
                          </span>
                        </td>
                        <td>{new Date(log.queried_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
