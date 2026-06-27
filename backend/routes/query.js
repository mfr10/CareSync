const express = require('express');
const db = require('../database');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/:appointmentCode', optionalAuth, (req, res) => {
  const { appointmentCode } = req.params;
  const ipAddress = req.ip || req.connection.remoteAddress;
  const userAgent = req.headers['user-agent'] || 'unknown';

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
      a.qr_code_url,
      a.created_at
    FROM appointments a
    JOIN patients p ON a.patient_id = p.patient_id
    JOIN doctors d ON a.doctor_id = d.doctor_id
    JOIN appointment_slots s ON a.slot_id = s.slot_id
    WHERE a.appointment_code = ?
  `;
  const appt = db.prepare(query).get(appointmentCode.toUpperCase());

  if (!appt) {
    db.prepare(`
      INSERT INTO query_logs (appointment_code, queried_by_user_id, ip_address, user_agent, query_result)
      VALUES (?, ?, ?, ?, ?)
    `).run(appointmentCode, req.user?.id || null, ipAddress, userAgent, 'NOT_FOUND');

    return res.status(404).json({ error: 'Appointment not found', appointmentCode });
  }

  db.prepare(`
    INSERT INTO query_logs (appointment_code, queried_by_user_id, ip_address, user_agent, query_result)
    VALUES (?, ?, ?, ?, ?)
  `).run(appt.appointment_code, req.user?.id || null, ipAddress, userAgent, 'FOUND');

  res.json({
    appointment: {
      appointment_id: appt.appointment_id,
      appointment_code: appt.appointment_code,
      patient_id: appt.patient_id,
      patientName: appt.patientName,
      doctor_id: appt.doctor_id,
      doctorName: appt.doctorName,
      slot_id: appt.slot_id,
      date: appt.date,
      startTime: appt.start_time.substring(0, 5),
      endTime: appt.end_time.substring(0, 5),
      appointmentReason: appt.appointment_reason,
      status: appt.status,
      qrCodeUrl: appt.qr_code_url,
      created_at: appt.created_at
    },
    verified: true,
  });
});

router.get('/logs/all', (req, res) => {
  try {
    const logs = db.prepare(`
      SELECT ql.*, u.username
      FROM query_logs ql
      LEFT JOIN users u ON ql.queried_by_user_id = u.id
      ORDER BY ql.id DESC
      LIMIT 100
    `).all();

    res.json({ logs });
  } catch (err) {
    console.error('Error fetching query logs:', err);
    res.status(500).json({ error: 'Internal server error fetching logs' });
  }
});

module.exports = router;
