import { useState, useEffect } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

export default function PatientDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('appointments');
  const [profile, setProfile] = useState({
    fullName: '',
    phone: '',
    dob: '',
    gender: 'MALE',
    address: '',
  });
  const [appointments, setAppointments] = useState([]);
  const [profileStatus, setProfileStatus] = useState({ success: '', error: '' });
  const [apptStatus, setApptStatus] = useState({ success: '', error: '' });
  
  // Reschedule state
  const [reschedulingAppt, setReschedulingAppt] = useState(null);
  const [doctorSlots, setDoctorSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);

  // QR Modal State
  const [activeQrUrl, setActiveQrUrl] = useState(null);

  useEffect(() => {
    if (user?.profileId) {
      api.getPatientProfile(user.profileId)
        .then((data) => setProfile(data))
        .catch(console.error);

      loadAppointments();
    }
  }, [user]);

  const loadAppointments = () => {
    api.getPatientAppointments(user.profileId)
      .then(setAppointments)
      .catch(console.error);
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileStatus({ success: '', error: '' });
    try {
      const data = await api.updatePatientProfile(user.profileId, profile);
      setProfile(data);
      setProfileStatus({ success: 'Profile updated successfully!', error: '' });
    } catch (err) {
      setProfileStatus({ success: '', error: err.message || 'Failed to update profile' });
    }
  };

  const handleCancelAppointment = async (apptId) => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) return;
    setApptStatus({ success: '', error: '' });
    try {
      await api.cancelAppointment(apptId);
      setApptStatus({ success: 'Appointment cancelled successfully!', error: '' });
      loadAppointments();
    } catch (err) {
      setApptStatus({ success: '', error: err.message || 'Failed to cancel appointment. Cancel at least 24 hours in advance.' });
    }
  };

  const handleStartReschedule = async (appt) => {
    setReschedulingAppt(appt);
    setSelectedSlot(null);
    try {
      const slots = await api.getAvailableSlots(appt.doctorId);
      setDoctorSlots(slots);
    } catch (err) {
      console.error(err);
    }
  };

  const handleConfirmReschedule = async () => {
    if (!selectedSlot || !reschedulingAppt) return;
    setApptStatus({ success: '', error: '' });
    try {
      await api.rescheduleAppointment(reschedulingAppt.appointmentId, selectedSlot.slotId);
      setApptStatus({ success: 'Appointment rescheduled successfully!', error: '' });
      setReschedulingAppt(null);
      setSelectedSlot(null);
      loadAppointments();
    } catch (err) {
      setApptStatus({ success: '', error: err.message || 'Rescheduling failed' });
    }
  };

  return (
    <div className="page container">
      <div className="page-header">
        <h1>Patient Dashboard</h1>
        <p>Manage patient profile, view booked slots, and trace appointment records</p>
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-sidebar">
          <h3>Options</h3>
          <ul className="sidebar-menu">
            <li>
              <button
                type="button"
                className={activeTab === 'appointments' ? 'active' : ''}
                onClick={() => setActiveTab('appointments')}
              >
                My Appointments
              </button>
            </li>
            <li>
              <button
                type="button"
                className={activeTab === 'profile' ? 'active' : ''}
                onClick={() => setActiveTab('profile')}
              >
                Update Profile
              </button>
            </li>
          </ul>
        </div>

        <div className="dashboard-panel">
          {apptStatus.success && <div className="form-success">{apptStatus.success}</div>}
          {apptStatus.error && <div className="form-error">{apptStatus.error}</div>}

          {activeTab === 'appointments' && (
            <div>
              <h2>Active & Past Bookings</h2>
              <div className="table-responsive">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Date</th>
                      <th>Time</th>
                      <th>Doctor</th>
                      <th>Reason</th>
                      <th>Status</th>
                      <th>QR Label</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {appointments.map((appt) => (
                      <tr key={appt.appointmentId}>
                        <td>
                          <a href={`/trace/${appt.appointmentCode}`} target="_blank" rel="noreferrer" style={{ fontFamily: 'monospace', fontWeight: 600 }}>
                            {appt.appointmentCode}
                          </a>
                        </td>
                        <td>{appt.date}</td>
                        <td>{appt.startTime} - {appt.endTime}</td>
                        <td>{appt.doctorName}</td>
                        <td>{appt.appointmentReason}</td>
                        <td>
                          <span className={`status-badge status-badge--${appt.status.toLowerCase()}`}>
                            {appt.status}
                          </span>
                        </td>
                        <td>
                          {appt.qrCodeUrl || appt.qr_code_url ? (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => setActiveQrUrl(appt.qrCodeUrl || appt.qr_code_url)}
                            >
                              View QR
                            </button>
                          ) : '—'}
                        </td>
                        <td>
                          {['SCHEDULED', 'RESCHEDULED'].includes(appt.status) ? (
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                              <button
                                type="button"
                                className="btn btn-gold btn-sm"
                                onClick={() => handleStartReschedule(appt)}
                              >
                                Reschedule
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => handleCancelAppointment(appt.appointmentId)}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : '—'}
                        </td>
                      </tr>
                    ))}
                    {appointments.length === 0 && (
                      <tr>
                        <td colSpan="8" className="empty-state">No appointments booked yet</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {reschedulingAppt && (
                <div className="card" style={{ marginTop: '2rem', borderLeft: '4px solid var(--accent)' }}>
                  <h3>Reschedule Appointment: {reschedulingAppt.appointmentCode}</h3>
                  <p className="card-subtitle">Choose a new slot with Dr. {reschedulingAppt.doctorName}</p>

                  <div className="slots-grid" style={{ marginBottom: '1.25rem' }}>
                    {doctorSlots.map((slot) => (
                      <button
                        key={slot.slotId}
                        type="button"
                        className={`slot-pill ${selectedSlot?.slotId === slot.slotId ? 'selected' : ''}`}
                        onClick={() => setSelectedSlot(slot)}
                      >
                        <div>{slot.date}</div>
                        <strong>{slot.startTime}</strong>
                      </button>
                    ))}
                    {doctorSlots.length === 0 && <div className="empty-state">No other available slots for this doctor</div>}
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className="btn btn-gold btn-sm"
                      onClick={handleConfirmReschedule}
                      disabled={!selectedSlot}
                    >
                      Confirm Reschedule
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setReschedulingAppt(null)}
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <div>
              <h2>Edit Profile Information</h2>
              {profileStatus.success && <div className="form-success">{profileStatus.success}</div>}
              {profileStatus.error && <div className="form-error">{profileStatus.error}</div>}

              <form onSubmit={handleProfileSubmit} style={{ marginTop: '1rem' }}>
                <div className="form-group">
                  <label htmlFor="fullName">Full Name</label>
                  <input
                    type="text"
                    id="fullName"
                    value={profile.fullName}
                    onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                    required
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="phone">Phone</label>
                    <input
                      type="tel"
                      id="phone"
                      value={profile.phone}
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="dob">Date of Birth</label>
                    <input
                      type="date"
                      id="dob"
                      value={profile.dob}
                      onChange={(e) => setProfile({ ...profile, dob: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="gender">Gender</label>
                  <select
                    id="gender"
                    value={profile.gender}
                    onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
                    required
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="address">Address</label>
                  <textarea
                    id="address"
                    value={profile.address}
                    onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                    rows="3"
                  />
                </div>

                <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem' }}>
                  Update Profile
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {activeQrUrl && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div className="card" style={{ maxWidth: '360px', textAlign: 'center' }}>
            <h3 style={{ marginBottom: '1rem' }}>Appointment QR Trace Label</h3>
            <img src={activeQrUrl} alt="QR code" style={{ width: '220px', height: '220px', margin: '0 auto 1.5rem', display: 'block', border: '3px solid white', boxShadow: 'var(--shadow)' }} />
            <button type="button" className="btn btn-primary" onClick={() => setActiveQrUrl(null)}>
              Close Label
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
