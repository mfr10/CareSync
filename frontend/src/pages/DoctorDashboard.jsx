import { useState, useEffect } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('appointments');
  const [slots, setSlots] = useState([]);
  const [appointments, setAppointments] = useState([]);
  
  // New slot form state
  const [newSlot, setNewSlot] = useState({ date: '', startTime: '', endTime: '' });
  const [slotStatus, setSlotStatus] = useState({ success: '', error: '' });

  // Add notes state
  const [activeApptNotes, setActiveApptNotes] = useState(null);
  const [notesText, setNotesText] = useState('');
  const [notesStatus, setNotesStatus] = useState({ success: '', error: '' });

  // Patient history lookup state
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [patientHistory, setPatientHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    if (user?.profileId) {
      loadSlots();
      loadAppointments();
    }
  }, [user]);

  const loadSlots = () => {
    api.getDoctorSlots(user.profileId)
      .then(setSlots)
      .catch(console.error);
  };

  const loadAppointments = () => {
    api.getDoctorAppointments(user.profileId)
      .then(setAppointments)
      .catch(console.error);
  };

  const handleCreateSlot = async (e) => {
    e.preventDefault();
    setSlotStatus({ success: '', error: '' });
    if (newSlot.startTime >= newSlot.endTime) {
      return setSlotStatus({ success: '', error: 'Start time must be before end time' });
    }

    try {
      await api.createSlot(user.profileId, newSlot);
      setSlotStatus({ success: 'Slot created successfully!', error: '' });
      setNewSlot({ date: '', startTime: '', endTime: '' });
      loadSlots();
    } catch (err) {
      setSlotStatus({ success: '', error: err.message || 'Failed to create slot' });
    }
  };

  const handleToggleSlotStatus = async (slotId, currentStatus) => {
    const nextStatus = currentStatus === 'AVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE';
    try {
      await api.updateSlotStatus(slotId, nextStatus);
      loadSlots();
    } catch (err) {
      alert(err.message || 'Failed to update slot status');
    }
  };

  const handleAddNotes = async (e) => {
    e.preventDefault();
    if (!notesText.trim() || !activeApptNotes) return;
    setNotesStatus({ success: '', error: '' });

    try {
      await api.addMedicalNote(user.profileId, {
        appointmentId: activeApptNotes.appointmentId,
        notes: notesText
      });
      setNotesStatus({ success: 'Consultation notes filed successfully!', error: '' });
      setNotesText('');
      setActiveApptNotes(null);
      loadAppointments();
    } catch (err) {
      setNotesStatus({ success: '', error: err.message || 'Failed to file notes' });
    }
  };

  const handleViewPatientHistory = async (patientId) => {
    setSelectedPatientId(patientId);
    setHistoryLoading(true);
    try {
      const data = await api.getPatientHistory(user.profileId, patientId);
      setPatientHistory(data);
    } catch (err) {
      console.error(err);
      alert(err.message || 'Could not fetch patient medical records');
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <div className="page container">
      <div className="page-header">
        <h1>Doctor Dashboard</h1>
        <p>Manage scheduling availability, view patient flow, and log consultation notes</p>
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-sidebar">
          <h3>Work Center</h3>
          <ul className="sidebar-menu">
            <li>
              <button
                type="button"
                className={activeTab === 'appointments' ? 'active' : ''}
                onClick={() => { setActiveTab('appointments'); setSelectedPatientId(null); }}
              >
                Patient Flow
              </button>
            </li>
            <li>
              <button
                type="button"
                className={activeTab === 'slots' ? 'active' : ''}
                onClick={() => { setActiveTab('slots'); setSelectedPatientId(null); }}
              >
                Manage Slots
              </button>
            </li>
          </ul>
        </div>

        <div className="dashboard-panel">
          {activeTab === 'appointments' && !selectedPatientId && (
            <div>
              <h2>Patient Appointment Flow</h2>
              {notesStatus.success && <div className="form-success">{notesStatus.success}</div>}
              {notesStatus.error && <div className="form-error">{notesStatus.error}</div>}

              <div className="table-responsive">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Patient Name</th>
                      <th>Date</th>
                      <th>Time Slot</th>
                      <th>Reason</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {appointments.map((appt) => (
                      <tr key={appt.appointmentId}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{appt.appointmentCode}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ padding: '0.2rem 0.5rem', fontSize: '0.8rem' }}
                            onClick={() => handleViewPatientHistory(appt.patientId)}
                          >
                            {appt.patientName} 🔍
                          </button>
                        </td>
                        <td>{appt.date}</td>
                        <td>{appt.startTime} - {appt.endTime}</td>
                        <td>{appt.appointmentReason}</td>
                        <td>
                          <span className={`status-badge status-badge--${appt.status.toLowerCase()}`}>
                            {appt.status}
                          </span>
                        </td>
                        <td>
                          {['SCHEDULED', 'RESCHEDULED'].includes(appt.status) ? (
                            <button
                              type="button"
                              className="btn btn-gold btn-sm"
                              onClick={() => { setActiveApptNotes(appt); setNotesText(''); }}
                            >
                              Log Notes / Complete
                            </button>
                          ) : 'Completed'}
                        </td>
                      </tr>
                    ))}
                    {appointments.length === 0 && (
                      <tr>
                        <td colSpan="7" className="empty-state">No appointments booked with you yet</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {activeApptNotes && (
                <div className="card" style={{ marginTop: '2rem', borderTop: '4px solid var(--accent)' }}>
                  <h3>Consultation Notes: {activeApptNotes.patientName}</h3>
                  <p className="card-subtitle">Reason: {activeApptNotes.appointmentReason}</p>

                  <form onSubmit={handleAddNotes}>
                    <div className="form-group">
                      <label htmlFor="notes">Clinical / Treatment notes</label>
                      <textarea
                        id="notes"
                        value={notesText}
                        onChange={(e) => setNotesText(e.target.value)}
                        placeholder="Write details of diagnosis, prescriptions, or clinical observations..."
                        rows="4"
                        required
                      />
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button type="submit" className="btn btn-gold btn-sm">
                        Submit Consultation Notes
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setActiveApptNotes(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {activeTab === 'appointments' && selectedPatientId && (
            <div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ marginBottom: '1rem' }}
                onClick={() => setSelectedPatientId(null)}
              >
                ← Back to Flow
              </button>
              <h2>Medical History Records</h2>
              {historyLoading ? (
                <div className="loading">Loading history...</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
                  {patientHistory.map((note) => (
                    <div className="card" key={note.noteId} style={{ background: 'var(--cream)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--cream-dark)', paddingBottom: '0.5rem', marginBottom: '0.5rem' }}>
                        <strong>Practitioner: {note.doctorName}</strong>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {new Date(note.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p style={{ whiteSpace: 'pre-line' }}>{note.notes}</p>
                    </div>
                  ))}
                  {patientHistory.length === 0 && <div className="empty-state">No historical consultation notes found for this patient</div>}
                </div>
              )}
            </div>
          )}

          {activeTab === 'slots' && (
            <div>
              <h2>Manage Availability Slots</h2>
              {slotStatus.success && <div className="form-success">{slotStatus.success}</div>}
              {slotStatus.error && <div className="form-error">{slotStatus.error}</div>}

              <div className="slot-builder-row">
                <div>
                  <h3>Add Availability Slot</h3>
                  <form onSubmit={handleCreateSlot} style={{ marginTop: '1rem' }}>
                    <div className="form-group">
                      <label htmlFor="date">Date</label>
                      <input
                        type="date"
                        id="date"
                        value={newSlot.date}
                        onChange={(e) => setNewSlot({ ...newSlot, date: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="startTime">Start Time</label>
                        <input
                          type="time"
                          id="startTime"
                          value={newSlot.startTime}
                          onChange={(e) => setNewSlot({ ...newSlot, startTime: e.target.value })}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="endTime">End Time</label>
                        <input
                          type="time"
                          id="endTime"
                          value={newSlot.endTime}
                          onChange={(e) => setNewSlot({ ...newSlot, endTime: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem' }}>
                      Add Slot
                    </button>
                  </form>
                </div>

                <div>
                  <h3>Active Slots</h3>
                  <div className="table-responsive" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                    <table className="dashboard-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Time</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {slots.map((slot) => (
                          <tr key={slot.slotId}>
                            <td>{slot.date}</td>
                            <td>{slot.startTime} - {slot.endTime}</td>
                            <td>
                              <span className={`status-badge status-badge--${slot.status.toLowerCase()}`}>
                                {slot.status}
                              </span>
                            </td>
                            <td>
                              {slot.status !== 'OCCUPIED' ? (
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => handleToggleSlotStatus(slot.slotId, slot.status)}
                                >
                                  Toggle status
                                </button>
                              ) : (
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Occupied</span>
                              )}
                            </td>
                          </tr>
                        ))}
                        {slots.length === 0 && (
                          <tr>
                            <td colSpan="4" className="empty-state">No slots defined yet</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
