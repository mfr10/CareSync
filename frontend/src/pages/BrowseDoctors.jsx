import { useState, useEffect } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

export default function BrowseDoctors() {
  const { isAuthenticated, user, isPatient } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [filters, setFilters] = useState({ departmentId: '', specialty: '', name: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Slot selection state
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [reason, setReason] = useState('');
  const [bookingStatus, setBookingStatus] = useState({ error: '', success: '', loading: false });

  useEffect(() => {
    api.getDepartments()
      .then(setDepartments)
      .catch(console.error);

    searchDoctors();
  }, []);

  const searchDoctors = () => {
    setLoading(true);
    setError('');
    api.browseDoctors(filters)
      .then(setDoctors)
      .catch((err) => setError(err.message || 'Failed to fetch doctors'))
      .finally(() => setLoading(false));
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const handleSelectDoctor = (doc) => {
    setSelectedDoctor(doc);
    setSelectedSlot(null);
    setReason('');
    setBookingStatus({ error: '', success: '', loading: false });

    api.getAvailableSlots(doc.doctorId)
      .then(setSlots)
      .catch(console.error);
  };

  const handleBookAppointment = async (e) => {
    e.preventDefault();
    if (!selectedSlot) return;
    if (!reason.trim()) return setBookingStatus({ ...bookingStatus, error: 'Please enter appointment reason' });

    setBookingStatus({ ...bookingStatus, loading: true, error: '', success: '' });

    try {
      const payload = {
        patientId: user.profileId,
        slotId: selectedSlot.slotId,
        appointmentReason: reason
      };
      const result = await api.bookAppointment(payload);
      setBookingStatus({
        loading: false,
        error: '',
        success: `Successfully booked appointment with ${selectedDoctor.name}! Code: ${result.appointmentCode}`
      });

      setSlots(slots.filter(s => s.slotId !== selectedSlot.slotId));
      setSelectedSlot(null);
      setReason('');
    } catch (err) {
      setBookingStatus({
        loading: false,
        success: '',
        error: err.message || 'Failed to book appointment.'
      });
    }
  };

  return (
    <div className="page container">
      <div className="page-header">
        <h1>Browse CareSync Doctors</h1>
        <p>Search board-certified specialists and book available appointment slots</p>
      </div>

      <div className="card" style={{ marginBottom: '2rem' }}>
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="departmentId">Department</label>
            <select
              id="departmentId"
              name="departmentId"
              value={filters.departmentId}
              onChange={handleFilterChange}
            >
              <option value="">All Departments</option>
              {departments.map((dept) => (
                <option key={dept.departmentId} value={dept.departmentId}>
                  {dept.departmentName}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="specialty">Specialty keyword</label>
            <input
              type="text"
              id="specialty"
              name="specialty"
              value={filters.specialty}
              onChange={handleFilterChange}
              placeholder="e.g. Pediatrician or Cardiology"
            />
          </div>
        </div>
        <div className="form-group">
          <label htmlFor="name">Doctor Name</label>
          <input
            type="text"
            id="name"
            name="name"
            value={filters.name}
            onChange={handleFilterChange}
            placeholder="Search by doctor's full name"
          />
        </div>
        <button type="button" className="btn btn-primary" onClick={searchDoctors}>
          Apply Search Filters
        </button>
      </div>

      {error && <div className="form-error">{error}</div>}

      {loading ? (
        <div className="loading">Searching doctors list...</div>
      ) : (
        <div className="doctor-cards-grid">
          {doctors.map((doc) => (
            <div className="doctor-card" key={doc.doctorId}>
              <div className="doctor-card-info">
                <h3>{doc.name}</h3>
                <p className="specialty">{doc.specialty}</p>
                <div className="details">
                  <p><strong>Department:</strong> {doc.departmentName}</p>
                  <p><strong>Qualification:</strong> {doc.qualification}</p>
                  <p><strong>Status:</strong> <span className={`status-badge status-badge--${doc.status.toLowerCase()}`}>{doc.status}</span></p>
                </div>
                <p className="fee">Fee: ${doc.consultationFee}</p>
              </div>
              <div className="doctor-card-actions">
                {isAuthenticated && isPatient ? (
                  <button
                    type="button"
                    className="btn btn-gold btn-sm"
                    onClick={() => handleSelectDoctor(doc)}
                  >
                    View Availability & Book
                  </button>
                ) : isAuthenticated ? (
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Sign in as Patient to book</span>
                ) : (
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Login required to book</span>
                )}
              </div>
            </div>
          ))}
          {doctors.length === 0 && <div className="empty-state">No doctors found matching filters</div>}
        </div>
      )}

      {selectedDoctor && (
        <div className="card" style={{ marginTop: '2.5rem', borderTop: '4px solid var(--accent)' }}>
          <h2 className="card-title">Book Appointment with {selectedDoctor.name}</h2>
          <p className="card-subtitle">{selectedDoctor.specialty} ({selectedDoctor.departmentName})</p>

          {bookingStatus.success && <div className="form-success">{bookingStatus.success}</div>}
          {bookingStatus.error && <div className="form-error">{bookingStatus.error}</div>}

          <h3>Select Availability Slot</h3>
          <div className="slots-grid" style={{ marginBottom: '1.5rem' }}>
            {slots.map((slot) => (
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
            {slots.length === 0 && <div className="empty-state">No available slots for this doctor</div>}
          </div>

          {selectedSlot && (
            <form onSubmit={handleBookAppointment}>
              <div className="form-group">
                <label htmlFor="reason">Appointment Reason</label>
                <textarea
                  id="reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Regular heart checkup or persistent cough"
                  rows="3"
                  required
                />
              </div>
              <button type="submit" className="btn btn-gold" disabled={bookingStatus.loading}>
                {bookingStatus.loading ? 'Booking...' : 'Confirm Book Appointment'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
