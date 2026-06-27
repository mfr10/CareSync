const express = require('express');
const db = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');

const router = express.Router();

// Protect all routes to require DOCTOR role
router.use(authMiddleware, requireRole(['DOCTOR']));

// Helper to map slot row to DTO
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

// Helper to map medical note row to DTO
function mapToMedicalNoteDTO(row) {
  return {
    noteId: row.note_id,
    appointmentId: row.appointment_id,
    doctorId: row.doctor_id,
    doctorName: row.doctorName,
    patientId: row.patient_id,
    patientName: row.patientName,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function logAudit(action, performedBy, details) {
  try {
    db.prepare('INSERT INTO audit_logs (action, performed_by, details) VALUES (?, ?, ?)')
      .run(action, performedBy, details);
  } catch (err) {
    console.error('Failed to log audit:', err);
  }
}

// GET /api/doctor/:id/slots
router.get('/:id/slots', (req, res) => {
  const doctorId = parseInt(req.params.id);
  try {
    const query = `
      SELECT s.*, d.name as doctorName 
      FROM appointment_slots s
      JOIN doctors d ON s.doctor_id = d.doctor_id
      WHERE s.doctor_id = ?
    `;
    const rows = db.prepare(query).all(doctorId);
    res.json(rows.map(mapToSlotDTO));
  } catch (err) {
    console.error('Error fetching doctor slots:', err);
    res.status(500).json({ error: 'Internal server error fetching slots' });
  }
});

// POST /api/doctor/:id/slots
router.post('/:id/slots', (req, res) => {
  const doctorId = parseInt(req.params.id);
  const { date, startTime, endTime } = req.body;

  if (!date || !startTime || !endTime) {
    return res.status(400).json({ error: 'Date, start time, and end time are required' });
  }

  if (startTime >= endTime) {
    return res.status(400).json({ error: 'Start time must be before end time' });
  }

  // Verify doctor exists
  const doctor = db.prepare('SELECT d.*, u.username FROM doctors d JOIN users u ON d.user_id = u.id WHERE d.doctor_id = ?').get(doctorId);
  if (!doctor) {
    return res.status(404).json({ error: `Doctor not found with id: ${doctorId}` });
  }

  const startFormatted = startTime.length === 5 ? `${startTime}:00` : startTime;
  const endFormatted = endTime.length === 5 ? `${endTime}:00` : endTime;

  // Check if slot already exists
  const existing = db.prepare('SELECT slot_id FROM appointment_slots WHERE doctor_id = ? AND date = ? AND start_time = ?').get(doctorId, date, startFormatted);
  if (existing) {
    return res.status(400).json({ error: 'A slot with this date and start time already exists for this doctor' });
  }

  try {
    db.prepare(`
      INSERT INTO appointment_slots (doctor_id, date, start_time, end_time, status)
      VALUES (?, ?, ?, ?, 'AVAILABLE')
    `).run(doctorId, date, startFormatted, endFormatted);

    const slotId = db.prepare('SELECT slot_id FROM appointment_slots WHERE doctor_id = ? AND date = ? AND start_time = ?').get(doctorId, date, startFormatted).slot_id;

    logAudit('SLOT_CREATED', doctor.username, `Created availability slot: ${date} ${startTime}-${endTime}`);

    res.status(201).json(mapToSlotDTO({
      slot_id: slotId,
      doctor_id: doctorId,
      doctorName: doctor.name,
      date,
      start_time: startFormatted,
      end_time: endFormatted,
      status: 'AVAILABLE'
    }));
  } catch (err) {
    console.error('Error creating slot:', err);
    res.status(500).json({ error: 'Internal server error creating slot' });
  }
});

// PUT /api/doctor/slots/:slotId
router.put('/slots/:slotId', (req, res) => {
  const slotId = parseInt(req.params.slotId);
  const { status } = req.query;

  if (!status) {
    return res.status(400).json({ error: 'Status query parameter is required' });
  }

  // Find slot
  const query = `
    SELECT s.*, d.name as doctorName, u.username
    FROM appointment_slots s
    JOIN doctors d ON s.doctor_id = d.doctor_id
    JOIN users u ON d.user_id = u.id
    WHERE s.slot_id = ?
  `;
  const slot = db.prepare(query).get(slotId);
  if (!slot) {
    return res.status(404).json({ error: `Slot not found with id: ${slotId}` });
  }

  if (slot.status.toUpperCase() === 'OCCUPIED' && status.toUpperCase() === 'UNAVAILABLE') {
    return res.status(400).json({ error: 'Cannot make an occupied slot unavailable. Cancel the appointment first.' });
  }

  try {
    db.prepare('UPDATE appointment_slots SET status = ? WHERE slot_id = ?').run(status.toUpperCase(), slotId);

    logAudit('SLOT_STATUS_UPDATE', slot.username, `Slot id ${slotId} marked ${status}`);

    res.json(mapToSlotDTO({
      ...slot,
      status: status.toUpperCase()
    }));
  } catch (err) {
    console.error('Error updating slot status:', err);
    res.status(500).json({ error: 'Internal server error updating slot status' });
  }
});

// PUT /api/doctor/:id/status
router.put('/:id/status', (req, res) => {
  const doctorId = parseInt(req.params.id);
  const { status } = req.query;

  if (!status) {
    return res.status(400).json({ error: 'Status query parameter is required' });
  }

  const doctor = db.prepare('SELECT d.*, u.username FROM doctors d JOIN users u ON d.user_id = u.id WHERE d.doctor_id = ?').get(doctorId);
  if (!doctor) {
    return res.status(404).json({ error: `Doctor not found with id: ${doctorId}` });
  }

  try {
    db.prepare('UPDATE doctors SET status = ? WHERE doctor_id = ?').run(status.toUpperCase(), doctorId);

    logAudit('DOCTOR_STATUS_UPDATE', doctor.username, `Doctor status marked ${status}`);

    res.send();
  } catch (err) {
    console.error('Error updating doctor status:', err);
    res.status(500).json({ error: 'Internal server error updating doctor status' });
  }
});

// GET /api/doctor/:id/appointments
router.get('/:id/appointments', (req, res) => {
  const doctorId = parseInt(req.params.id);
  try {
    const query = `
      SELECT 
        a.appointment_id as appointmentId,
        a.appointment_code as appointmentCode,
        a.patient_id as patientId,
        p.full_name as patientName,
        a.doctor_id as doctorId,
        d.name as doctorName,
        a.slot_id as slotId,
        s.date as date,
        s.start_time as startTime,
        s.end_time as endTime,
        a.appointment_reason as appointmentReason,
        a.status as status,
        a.blockchain_hash as blockchainHash,
        a.blockchain_index as blockchainIndex,
        a.qr_code_url as qrCodeUrl
      FROM appointments a
      JOIN patients p ON a.patient_id = p.patient_id
      JOIN doctors d ON a.doctor_id = d.doctor_id
      JOIN appointment_slots s ON a.slot_id = s.slot_id
      WHERE a.doctor_id = ?
      ORDER BY a.appointment_id DESC
    `;
    const rows = db.prepare(query).all(doctorId);

    const formatted = rows.map(r => ({
      ...r,
      startTime: r.startTime.substring(0, 5),
      endTime: r.endTime.substring(0, 5)
    }));

    res.json(formatted);
  } catch (err) {
    console.error('Error fetching doctor appointments:', err);
    res.status(500).json({ error: 'Internal server error fetching appointments' });
  }
});

// POST /api/doctor/:id/notes
router.post('/:id/notes', (req, res) => {
  const doctorId = parseInt(req.params.id);
  const { appointmentId, notes } = req.body;

  if (!appointmentId || !notes) {
    return res.status(400).json({ error: 'Appointment ID and notes are required' });
  }

  // Find appointment
  const appt = db.prepare(`
    SELECT a.*, d.name as doctorName, u.username
    FROM appointments a
    JOIN doctors d ON a.doctor_id = d.doctor_id
    JOIN users u ON d.user_id = u.id
    WHERE a.appointment_id = ?
  `).get(appointmentId);

  if (!appt) {
    return res.status(404).json({ error: `Appointment not found with id: ${appointmentId}` });
  }

  if (appt.doctor_id !== doctorId) {
    return res.status(400).json({ error: 'You are not authorized to write notes for this appointment.' });
  }

  try {
    db.prepare(`
      INSERT INTO medical_notes (appointment_id, doctor_id, patient_id, notes)
      VALUES (?, ?, ?, ?)
    `).run(appointmentId, doctorId, appt.patient_id, notes);

    const noteId = db.prepare('SELECT note_id FROM medical_notes WHERE appointment_id = ?').get(appointmentId).note_id;

    // Update appointment status to COMPLETED
    db.prepare("UPDATE appointments SET status = 'COMPLETED' WHERE appointment_id = ?").run(appointmentId);

    logAudit('NOTE_ADDED', appt.username, `Added consultation note for appointment id: ${appointmentId}`);

    const queryNote = `
      SELECT 
        n.*, 
        d.name as doctorName, 
        p.full_name as patientName
      FROM medical_notes n
      JOIN doctors d ON n.doctor_id = d.doctor_id
      JOIN patients p ON n.patient_id = p.patient_id
      WHERE n.note_id = ?
    `;
    const newNote = db.prepare(queryNote).get(noteId);

    res.status(201).json(mapToMedicalNoteDTO(newNote));
  } catch (err) {
    console.error('Error adding consultation note:', err);
    res.status(500).json({ error: 'Internal server error adding note' });
  }
});

// PUT /api/doctor/:id/notes/:noteId
router.put('/:id/notes/:noteId', (req, res) => {
  const doctorId = parseInt(req.params.id);
  const noteId = parseInt(req.params.noteId);
  const { notes } = req.body;

  if (!notes) {
    return res.status(400).json({ error: 'Notes content is required' });
  }

  const note = db.prepare(`
    SELECT n.*, u.username
    FROM medical_notes n
    JOIN doctors d ON n.doctor_id = d.doctor_id
    JOIN users u ON d.user_id = u.id
    WHERE n.note_id = ?
  `).get(noteId);

  if (!note) {
    return res.status(404).json({ error: `Consultation note not found with id: ${noteId}` });
  }

  if (note.doctor_id !== doctorId) {
    return res.status(400).json({ error: 'You are not authorized to edit this note.' });
  }

  try {
    db.prepare("UPDATE medical_notes SET notes = ?, updated_at = datetime('now') WHERE note_id = ?").run(notes, noteId);

    logAudit('NOTE_EDITED', note.username, `Edited consultation note id: ${noteId}`);

    const queryUpdated = `
      SELECT 
        n.*, 
        d.name as doctorName, 
        p.full_name as patientName
      FROM medical_notes n
      JOIN doctors d ON n.doctor_id = d.doctor_id
      JOIN patients p ON n.patient_id = p.patient_id
      WHERE n.note_id = ?
    `;
    const updated = db.prepare(queryUpdated).get(noteId);

    res.json(mapToMedicalNoteDTO(updated));
  } catch (err) {
    console.error('Error updating note:', err);
    res.status(500).json({ error: 'Internal server error updating note' });
  }
});

// GET /api/doctor/:id/patients/:patientId/history
router.get('/:id/patients/:patientId/history', (req, res) => {
  const doctorId = parseInt(req.params.id);
  const patientId = parseInt(req.params.patientId);

  // Security check: Doctor must have at least one active or historical appointment with this patient
  const appts = db.prepare('SELECT appointment_id FROM appointments WHERE doctor_id = ? AND patient_id = ?').all(doctorId, patientId);
  if (appts.length === 0) {
    return res.status(400).json({ error: 'Access denied: You have no active or historical consultations with this patient.' });
  }

  try {
    const query = `
      SELECT 
        n.*, 
        d.name as doctorName, 
        p.full_name as patientName
      FROM medical_notes n
      JOIN doctors d ON n.doctor_id = d.doctor_id
      JOIN patients p ON n.patient_id = p.patient_id
      WHERE n.patient_id = ?
      ORDER BY n.note_id DESC
    `;
    const notes = db.prepare(query).all(patientId);
    res.json(notes.map(mapToMedicalNoteDTO));
  } catch (err) {
    console.error('Error fetching patient history:', err);
    res.status(500).json({ error: 'Internal server error fetching patient history' });
  }
});

module.exports = router;
