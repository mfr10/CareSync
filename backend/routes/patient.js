const express = require('express');
const path = require('path');
const fs = require('fs');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');
const db = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');

const router = express.Router();

const uploadsDir = path.join(__dirname, '..', 'uploads');
const qrDir = path.join(uploadsDir, 'qr');
[uploadsDir, qrDir].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

function generateAppointmentCode() {
  const prefix = 'CS';
  const year = new Date().getFullYear();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${prefix}-${year}-${random}`;
}

function logAudit(action, performedBy, details) {
  try {
    db.prepare('INSERT INTO audit_logs (action, performed_by, details) VALUES (?, ?, ?)')
      .run(action, performedBy, details);
  } catch (err) {
    console.error('Failed to log audit:', err);
  }
}

// Helpers
function mapToDoctorDTO(row) {
  return {
    doctorId: row.doctor_id,
    name: row.name,
    specialty: row.specialty,
    qualification: row.qualification,
    consultationFee: parseFloat(row.consultation_fee),
    departmentId: row.department_id,
    departmentName: row.department_name,
    status: row.status,
    username: row.username,
    email: row.email
  };
}

function mapToSlotDTO(row) {
  return {
    slotId: row.slot_id,
    doctorId: row.doctor_id,
    doctorName: row.doctorName || row.name,
    date: row.date,
    startTime: row.start_time.substring(0, 5),
    endTime: row.end_time.substring(0, 5),
    status: row.status
  };
}

function mapToAppointmentDTO(row) {
  return {
    appointmentId: row.appointment_id,
    appointmentCode: row.appointment_code,
    patientId: row.patient_id,
    patientName: row.patientName,
    doctorId: row.doctor_id,
    doctorName: row.doctorName,
    slotId: row.slot_id,
    date: row.date,
    startTime: row.start_time.substring(0, 5),
    endTime: row.end_time.substring(0, 5),
    appointmentReason: row.appointment_reason,
    status: row.status,
    qrCodeUrl: row.qr_code_url
  };
}

function mapToPatientDTO(row) {
  return {
    patientId: row.patient_id,
    fullName: row.full_name,
    phone: row.phone,
    dob: row.dob,
    gender: row.gender,
    address: row.address,
    email: row.email,
    username: row.username
  };
}

// --- PUBLIC/AUTHENTICATED DOCTOR BROWSER ROUTES ---

// GET /api/patient/doctors
router.get('/doctors', authMiddleware, (req, res) => {
  const { departmentId, specialty, name } = req.query;
  try {
    let query = `
      SELECT d.*, dept.department_name, u.username, u.email
      FROM doctors d
      JOIN departments dept ON d.department_id = dept.department_id
      JOIN users u ON d.user_id = u.id
    `;
    const params = [];

    if (departmentId) {
      query += ' WHERE d.department_id = ?';
      params.push(parseInt(departmentId));
    } else if (specialty && specialty.trim()) {
      query += ' WHERE LOWER(d.specialty) LIKE ?';
      params.push(`%${specialty.toLowerCase()}%`);
    } else if (name && name.trim()) {
      query += ' WHERE LOWER(d.name) LIKE ?';
      params.push(`%${name.toLowerCase()}%`);
    }

    const rows = db.prepare(query).all(params);
    res.json(rows.map(mapToDoctorDTO));
  } catch (err) {
    console.error('Error browsing doctors:', err);
    res.status(500).json({ error: 'Internal server error browsing doctors' });
  }
});

// GET /api/patient/doctors/:id
router.get('/doctors/:id', authMiddleware, (req, res) => {
  const doctorId = parseInt(req.params.id);
  try {
    const query = `
      SELECT d.*, dept.department_name, u.username, u.email
      FROM doctors d
      JOIN departments dept ON d.department_id = dept.department_id
      JOIN users u ON d.user_id = u.id
      WHERE d.doctor_id = ?
    `;
    const row = db.prepare(query).get(doctorId);
    if (!row) {
      return res.status(404).json({ error: `Doctor not found with id: ${doctorId}` });
    }
    res.json(mapToDoctorDTO(row));
  } catch (err) {
    console.error('Error fetching doctor details:', err);
    res.status(500).json({ error: 'Internal server error fetching doctor details' });
  }
});

// GET /api/patient/doctors/:id/slots
router.get('/doctors/:id/slots', authMiddleware, (req, res) => {
  const doctorId = parseInt(req.params.id);
  try {
    const query = `
      SELECT s.*, d.name as doctorName 
      FROM appointment_slots s
      JOIN doctors d ON s.doctor_id = d.doctor_id
      WHERE s.doctor_id = ? AND s.status = 'AVAILABLE'
    `;
    const rows = db.prepare(query).all(doctorId);
    res.json(rows.map(mapToSlotDTO));
  } catch (err) {
    console.error('Error fetching available slots:', err);
    res.status(500).json({ error: 'Internal server error fetching available slots' });
  }
});

// --- PATIENT PROFILE ROUTES ---

// GET /api/patient/patient/:id/profile
router.get('/patient/:id/profile', authMiddleware, requireRole(['PATIENT']), (req, res) => {
  const patientId = parseInt(req.params.id);
  try {
    const query = `
      SELECT p.*, u.email, u.username
      FROM patients p
      JOIN users u ON p.user_id = u.id
      WHERE p.patient_id = ?
    `;
    const row = db.prepare(query).get(patientId);
    if (!row) {
      return res.status(404).json({ error: `Patient not found with id: ${patientId}` });
    }
    res.json(mapToPatientDTO(row));
  } catch (err) {
    console.error('Error fetching profile:', err);
    res.status(500).json({ error: 'Internal server error fetching profile' });
  }
});

// PUT /api/patient/patient/:id/profile
router.put('/patient/:id/profile', authMiddleware, requireRole(['PATIENT']), (req, res) => {
  const patientId = parseInt(req.params.id);
  const { fullName, phone, dob, gender, address } = req.body;

  if (!fullName || !phone || !dob || !gender) {
    return res.status(400).json({ error: 'Missing required profile fields' });
  }

  const patient = db.prepare('SELECT p.*, u.username FROM patients p JOIN users u ON p.user_id = u.id WHERE p.patient_id = ?').get(patientId);
  if (!patient) {
    return res.status(404).json({ error: `Patient not found with id: ${patientId}` });
  }

  try {
    db.prepare(`
      UPDATE patients SET full_name = ?, phone = ?, dob = ?, gender = ?, address = ? WHERE patient_id = ?
    `).run(fullName, phone, dob, gender, address || '', patientId);

    logAudit('PATIENT_PROFILE_UPDATE', patient.username, `Profile updated: ${fullName}`);

    const updated = db.prepare(`
      SELECT p.*, u.email, u.username
      FROM patients p
      JOIN users u ON p.user_id = u.id
      WHERE p.patient_id = ?
    `).get(patientId);

    res.json(mapToPatientDTO(updated));
  } catch (err) {
    console.error('Error updating patient profile:', err);
    res.status(500).json({ error: 'Internal server error updating profile' });
  }
});

// GET /api/patient/patient/:id/appointments
router.get('/patient/:id/appointments', authMiddleware, requireRole(['PATIENT']), (req, res) => {
  const patientId = parseInt(req.params.id);
  try {
    const query = `
      SELECT 
        a.appointment_id,
        a.appointment_code,
        a.patient_id,
        p.full_name as patientName,
        a.doctor_id,
        d.name as doctorName,
        a.slot_id,
        s.date,
        s.start_time,
        s.end_time,
        a.appointment_reason,
        a.status,
        a.blockchain_hash,
        a.blockchain_index,
        a.qr_code_url
      FROM appointments a
      JOIN patients p ON a.patient_id = p.patient_id
      JOIN doctors d ON a.doctor_id = d.doctor_id
      JOIN appointment_slots s ON a.slot_id = s.slot_id
      WHERE a.patient_id = ?
      ORDER BY a.appointment_id DESC
    `;
    const rows = db.prepare(query).all(patientId);
    res.json(rows.map(mapToAppointmentDTO));
  } catch (err) {
    console.error('Error fetching patient appointments:', err);
    res.status(500).json({ error: 'Internal server error fetching appointments' });
  }
});

// --- APPOINTMENTS BOOKING AND CANCELLATION ROUTES ---

// POST /api/patient/appointments
router.post('/appointments', authMiddleware, requireRole(['PATIENT', 'DOCTOR', 'ADMIN']), async (req, res) => {
  const { patientId, slotId, appointmentReason } = req.body;

  if (!patientId || !slotId || !appointmentReason) {
    return res.status(400).json({ error: 'Patient ID, Slot ID, and reason are required' });
  }

  // 1. Verify patient exists
  const patient = db.prepare('SELECT p.*, u.username FROM patients p JOIN users u ON p.user_id = u.id WHERE p.patient_id = ?').get(patientId);
  if (!patient) {
    return res.status(404).json({ error: 'Patient not found' });
  }

  // 2. Verify slot exists
  const slot = db.prepare('SELECT s.*, d.name as doctorName FROM appointment_slots s JOIN doctors d ON s.doctor_id = d.doctor_id WHERE s.slot_id = ?').get(slotId);
  if (!slot) {
    return res.status(404).json({ error: 'Slot not found' });
  }

  // 3. Verify slot availability
  if (slot.status.toUpperCase() !== 'AVAILABLE') {
    return res.status(400).json({ error: 'This slot is already occupied or unavailable' });
  }

  // 4. Verify no overlap on same date (any active SCHEDULED or RESCHEDULED appointment)
  const overlaps = db.prepare(`
    SELECT a.appointment_id 
    FROM appointments a 
    JOIN appointment_slots s ON a.slot_id = s.slot_id
    WHERE a.patient_id = ? AND s.date = ? AND a.status IN ('SCHEDULED', 'RESCHEDULED')
  `).all(patientId, slot.date);
  if (overlaps.length > 0) {
    return res.status(400).json({ error: 'You already have an appointment scheduled for this date' });
  }

  try {
    const apptCode = generateAppointmentCode();
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5201';
    const traceUrl = `${frontendUrl}/trace/${apptCode}`;
    const qrFilename = `qr-${apptCode}.png`;
    const qrPath = path.join(qrDir, qrFilename);
    await QRCode.toFile(qrPath, traceUrl, { width: 300, margin: 2 });
    const qrCodeUrl = `${baseUrl}/uploads/qr/${qrFilename}`;

    // Occupy slot & create appointment
    db.prepare('UPDATE appointment_slots SET status = ? WHERE slot_id = ?').run('OCCUPIED', slotId);
    db.prepare(`
      INSERT INTO appointments (appointment_code, patient_id, doctor_id, slot_id, appointment_reason, status, qr_code_url)
      VALUES (?, ?, ?, ?, ?, 'SCHEDULED', ?)
    `).run(apptCode, patientId, slot.doctor_id, slotId, appointmentReason, qrCodeUrl);

    const appt = db.prepare('SELECT * FROM appointments WHERE appointment_code = ?').get(apptCode);

    logAudit('APPOINTMENT_BOOKED', patient.username, `Booked appointment with Dr. ${slot.doctorName} on ${slot.date}`);

    const queryNew = `
      SELECT 
        a.appointment_id,
        a.appointment_code,
        a.patient_id,
        p.full_name as patientName,
        a.doctor_id,
        d.name as doctorName,
        a.slot_id,
        s.date,
        s.start_time,
        s.end_time,
        a.appointment_reason,
        a.status,
        a.blockchain_hash,
        a.blockchain_index,
        a.qr_code_url
      FROM appointments a
      JOIN patients p ON a.patient_id = p.patient_id
      JOIN doctors d ON a.doctor_id = d.doctor_id
      JOIN appointment_slots s ON a.slot_id = s.slot_id
      WHERE a.appointment_id = ?
    `;
    const resultAppt = db.prepare(queryNew).get(appt.appointment_id);

    res.status(201).json(mapToAppointmentDTO(resultAppt));
  } catch (err) {
    console.error('Error booking appointment:', err);
    res.status(500).json({ error: err.message || 'Failed to book appointment' });
  }
});

// Helper for 24 hours check
function verifyMoreThan24Hours(dateStr, timeStr) {
  const apptDateTime = new Date(`${dateStr}T${timeStr}`);
  const now = new Date();
  const differenceInMs = apptDateTime.getTime() - now.getTime();
  const twentyFourHoursInMs = 24 * 60 * 60 * 1000;
  return differenceInMs >= twentyFourHoursInMs;
}

// PUT /api/patient/appointments/:id
router.put('/appointments/:id', authMiddleware, requireRole(['PATIENT', 'DOCTOR', 'ADMIN']), (req, res) => {
  const appointmentId = parseInt(req.params.id);
  const { newSlotId } = req.query;

  if (!newSlotId) {
    return res.status(400).json({ error: 'newSlotId query parameter is required' });
  }

  // 1. Find appointment
  const appt = db.prepare(`
    SELECT a.*, p.full_name as patientName, u.username
    FROM appointments a
    JOIN patients p ON a.patient_id = p.patient_id
    JOIN users u ON p.user_id = u.id
    WHERE a.appointment_id = ?
  `).get(appointmentId);

  if (!appt) {
    return res.status(404).json({ error: `Appointment not found with id: ${appointmentId}` });
  }

  if (appt.status.toUpperCase() === 'CANCELLED' || appt.status.toUpperCase() === 'COMPLETED') {
    return res.status(400).json({ error: 'Cannot reschedule a completed or cancelled appointment' });
  }

  // Get old slot
  const oldSlot = db.prepare('SELECT * FROM appointment_slots WHERE slot_id = ?').get(appt.slot_id);
  const oldSlotDate = oldSlot.date;

  // 2. 24 hour check
  if (!verifyMoreThan24Hours(oldSlotDate, oldSlot.start_time)) {
    return res.status(400).json({ error: 'Appointments can only be rescheduled at least 24 hours in advance' });
  }

  // 3. Find new slot
  const newSlot = db.prepare('SELECT * FROM appointment_slots WHERE slot_id = ?').get(newSlotId);
  if (!newSlot) {
    return res.status(404).json({ error: `New slot not found with id: ${newSlotId}` });
  }

  if (newSlot.status.toUpperCase() !== 'AVAILABLE') {
    return res.status(400).json({ error: 'The selected slot is occupied or unavailable' });
  }

  // 4. Overlap check on reschedule date
  if (oldSlotDate !== newSlot.date) {
    const overlaps = db.prepare(`
      SELECT a.appointment_id 
      FROM appointments a 
      JOIN appointment_slots s ON a.slot_id = s.slot_id
      WHERE a.patient_id = ? AND s.date = ? AND a.status IN ('SCHEDULED', 'RESCHEDULED')
    `).all(appt.patient_id, newSlot.date);
    if (overlaps.length > 0) {
      return res.status(400).json({ error: 'You already have an appointment scheduled for the reschedule date' });
    }
  }

  try {
    db.prepare('UPDATE appointment_slots SET status = ? WHERE slot_id = ?').run('AVAILABLE', appt.slot_id);
    db.prepare('UPDATE appointment_slots SET status = ? WHERE slot_id = ?').run('OCCUPIED', newSlotId);
    db.prepare("UPDATE appointments SET slot_id = ?, status = 'RESCHEDULED' WHERE appointment_id = ?").run(newSlotId, appointmentId);

    logAudit('APPOINTMENT_RESCHEDULED', appt.username, `Rescheduled appointment to ${newSlot.date} ${newSlot.start_time}`);

    const queryUpdated = `
      SELECT 
        a.appointment_id,
        a.appointment_code,
        a.patient_id,
        p.full_name as patientName,
        a.doctor_id,
        d.name as doctorName,
        a.slot_id,
        s.date,
        s.start_time,
        s.end_time,
        a.appointment_reason,
        a.status,
        a.blockchain_hash,
        a.blockchain_index,
        a.qr_code_url
      FROM appointments a
      JOIN patients p ON a.patient_id = p.patient_id
      JOIN doctors d ON a.doctor_id = d.doctor_id
      JOIN appointment_slots s ON a.slot_id = s.slot_id
      WHERE a.appointment_id = ?
    `;
    const resultAppt = db.prepare(queryUpdated).get(appointmentId);

    res.json(mapToAppointmentDTO(resultAppt));
  } catch (err) {
    console.error('Error rescheduling appointment:', err);
    res.status(500).json({ error: 'Internal server error rescheduling appointment' });
  }
});

// DELETE /api/patient/appointments/:id
router.delete('/appointments/:id', authMiddleware, requireRole(['PATIENT', 'DOCTOR', 'ADMIN']), (req, res) => {
  const appointmentId = parseInt(req.params.id);

  // 1. Find appointment
  const appt = db.prepare(`
    SELECT a.*, d.name as doctorName, u.username
    FROM appointments a
    JOIN patients p ON a.patient_id = p.patient_id
    JOIN users u ON p.user_id = u.id
    JOIN doctors d ON a.doctor_id = d.doctor_id
    WHERE a.appointment_id = ?
  `).get(appointmentId);

  if (!appt) {
    return res.status(404).json({ error: `Appointment not found with id: ${appointmentId}` });
  }

  if (appt.status.toUpperCase() === 'CANCELLED') {
    return res.status(400).json({ error: 'Appointment is already cancelled' });
  }

  // Get slot
  const slot = db.prepare('SELECT * FROM appointment_slots WHERE slot_id = ?').get(appt.slot_id);
  const slotDate = slot.date;

  // 2. 24 hour check
  if (!verifyMoreThan24Hours(slotDate, slot.start_time)) {
    return res.status(400).json({ error: 'Appointments can only be cancelled at least 24 hours in advance' });
  }

  try {
    db.prepare('UPDATE appointment_slots SET status = ? WHERE slot_id = ?').run('AVAILABLE', appt.slot_id);
    db.prepare("UPDATE appointments SET status = 'CANCELLED' WHERE appointment_id = ?").run(appointmentId);

    logAudit('APPOINTMENT_CANCELLED', appt.username, `Cancelled appointment with Dr. ${appt.doctorName} for ${slotDate}`);

    res.json({ message: 'Appointment cancelled successfully' });
  } catch (err) {
    console.error('Error cancelling appointment:', err);
    res.status(500).json({ error: 'Internal server error cancelling appointment' });
  }
});

module.exports = router;
