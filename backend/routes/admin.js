const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');

const router = express.Router();

function logAudit(action, performedBy, details) {
  try {
    db.prepare('INSERT INTO audit_logs (action, performed_by, details) VALUES (?, ?, ?)')
      .run(action, performedBy, details);
  } catch (err) {
    console.error('Failed to log audit:', err);
  }
}

// GET /api/admin/departments - accessible to any authenticated user
router.get('/departments', authMiddleware, (req, res) => {
  try {
    const rows = db.prepare('SELECT department_id as departmentId, department_name as departmentName FROM departments').all();
    res.json(rows);
  } catch (err) {
    console.error('Error fetching departments:', err);
    res.status(500).json({ error: 'Internal server error fetching departments' });
  }
});

// Protect all other routes in this file to require ADMIN role
router.use(authMiddleware, requireRole(['ADMIN']));

// Helper to map doctor row to DTO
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

// POST /api/admin/doctors
router.post('/doctors', (req, res) => {
  const { username, email, password, name, specialty, qualification, consultationFee, departmentId } = req.body;

  if (!username || !email || !password || !name || !specialty || !qualification || !consultationFee || !departmentId) {
    return res.status(400).json({ error: 'All doctor fields are required' });
  }

  // Check if username exists
  const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existingUser) {
    return res.status(400).json({ error: 'Username is already taken' });
  }

  // Check if email exists
  const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existingEmail) {
    return res.status(400).json({ error: 'Email is already registered' });
  }

  // Verify department exists
  const dept = db.prepare('SELECT department_name FROM departments WHERE department_id = ?').get(departmentId);
  if (!dept) {
    return res.status(404).json({ error: 'Department not found' });
  }
  const departmentName = dept.department_name;

  const passwordHash = bcrypt.hashSync(password, 10);

  try {
    db.prepare("INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, 'DOCTOR')")
      .run(username, email, passwordHash);
    
    const userId = db.prepare('SELECT id FROM users WHERE username = ?').get(username).id;

    db.prepare(`
      INSERT INTO doctors (user_id, name, specialty, qualification, consultation_fee, department_id, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(userId, name, specialty, qualification, consultationFee, departmentId, 'AVAILABLE');

    const doctorId = db.prepare('SELECT doctor_id FROM doctors WHERE user_id = ?').get(userId).doctor_id;

    logAudit('DOCTOR_CREATE', 'ADMIN', `Created doctor profile: ${name}`);

    const newDoc = {
      doctor_id: doctorId,
      name,
      specialty,
      qualification,
      consultation_fee: consultationFee,
      department_id: departmentId,
      department_name: departmentName,
      status: 'AVAILABLE',
      username,
      email
    };

    res.status(201).json(mapToDoctorDTO(newDoc));
  } catch (err) {
    console.error('Error creating doctor:', err);
    res.status(500).json({ error: 'Internal server error creating doctor' });
  }
});

// PUT /api/admin/doctors/:id
router.put('/doctors/:id', (req, res) => {
  const doctorId = parseInt(req.params.id);
  const { name, specialty, qualification, consultationFee, departmentId, status } = req.body;

  if (!name || !specialty || !qualification || !consultationFee || !departmentId || !status) {
    return res.status(400).json({ error: 'All profile update fields are required' });
  }

  // Check if doctor exists
  const doc = db.prepare('SELECT d.*, u.username, u.email FROM doctors d JOIN users u ON d.user_id = u.id WHERE d.doctor_id = ?').get(doctorId);
  if (!doc) {
    return res.status(404).json({ error: `Doctor not found with id: ${doctorId}` });
  }

  // Verify department exists
  const dept = db.prepare('SELECT department_name FROM departments WHERE department_id = ?').get(departmentId);
  if (!dept) {
    return res.status(404).json({ error: 'Department not found' });
  }
  const departmentName = dept.department_name;

  try {
    db.prepare(`
      UPDATE doctors
      SET name = ?, specialty = ?, qualification = ?, consultation_fee = ?, department_id = ?, status = ?
      WHERE doctor_id = ?
    `).run(name, specialty, qualification, consultationFee, departmentId, status.toUpperCase(), doctorId);

    logAudit('DOCTOR_UPDATE', 'ADMIN', `Updated doctor profile: ${name}`);

    const updatedDoc = {
      doctor_id: doctorId,
      name,
      specialty,
      qualification,
      consultation_fee: consultationFee,
      department_id: departmentId,
      department_name: departmentName,
      status: status.toUpperCase(),
      username: doc.username,
      email: doc.email
    };

    res.json(mapToDoctorDTO(updatedDoc));
  } catch (err) {
    console.error('Error updating doctor:', err);
    res.status(500).json({ error: 'Internal server error updating doctor' });
  }
});

// DELETE /api/admin/doctors/:id
router.delete('/doctors/:id', (req, res) => {
  const doctorId = parseInt(req.params.id);

  // Find doctor
  const doctor = db.prepare('SELECT * FROM doctors WHERE doctor_id = ?').get(doctorId);
  if (!doctor) {
    return res.status(404).json({ error: `Doctor not found with id: ${doctorId}` });
  }

  // Safety check 1: Active or historical appointments
  const appts = db.prepare('SELECT appointment_id FROM appointments WHERE doctor_id = ?').all(doctorId);
  if (appts.length > 0) {
    return res.status(400).json({ error: 'Cannot delete doctor. There are active or historical appointments assigned to this doctor.' });
  }

  // Safety check 2: Occupied slots
  const slots = db.prepare('SELECT slot_id, status FROM appointment_slots WHERE doctor_id = ?').all(doctorId);
  for (const slot of slots) {
    if (slot.status.toUpperCase() === 'OCCUPIED') {
      return res.status(400).json({ error: 'Cannot delete doctor. There are occupied slots with active bookings.' });
    }
  }

  try {
    // Delete slots
    if (slots.length > 0) {
      db.prepare('DELETE FROM appointment_slots WHERE doctor_id = ?').run(doctorId);
    }

    // Delete doctor
    db.prepare('DELETE FROM doctors WHERE doctor_id = ?').run(doctorId);

    // Delete user
    db.prepare('DELETE FROM users WHERE id = ?').run(doctor.user_id);

    logAudit('DOCTOR_DELETE', 'ADMIN', `Deleted doctor profile: ${doctor.name}`);

    res.json({ message: 'Doctor profile and login user deleted successfully' });
  } catch (err) {
    console.error('Error deleting doctor:', err);
    res.status(500).json({ error: 'Internal server error deleting doctor' });
  }
});

// POST /api/admin/departments
router.post('/departments', (req, res) => {
  const { departmentName } = req.body;
  if (!departmentName) {
    return res.status(400).json({ error: 'Department name is required' });
  }

  // Check if exists
  const existing = db.prepare('SELECT department_id FROM departments WHERE department_name = ?').get(departmentName);
  if (existing) {
    return res.status(400).json({ error: 'Department name already exists' });
  }

  try {
    db.prepare('INSERT INTO departments (department_name) VALUES (?)').run(departmentName);
    const newDept = db.prepare('SELECT department_id FROM departments WHERE department_name = ?').get(departmentName);

    logAudit('DEPARTMENT_CREATE', 'ADMIN', `Created department: ${departmentName}`);

    res.status(201).json({
      departmentId: newDept.department_id,
      departmentName
    });
  } catch (err) {
    console.error('Error creating department:', err);
    res.status(500).json({ error: 'Internal server error creating department' });
  }
});

// PUT /api/admin/departments/:id
router.put('/departments/:id', (req, res) => {
  const departmentId = parseInt(req.params.id);
  const { departmentName } = req.body;

  if (!departmentName) {
    return res.status(400).json({ error: 'Department name is required' });
  }

  // Check if department exists
  const dept = db.prepare('SELECT * FROM departments WHERE department_id = ?').get(departmentId);
  if (!dept) {
    return res.status(404).json({ error: `Department not found with id: ${departmentId}` });
  }

  // Check if name taken by another department
  const existing = db.prepare('SELECT department_id FROM departments WHERE department_name = ? AND department_id != ?').get(departmentName, departmentId);
  if (existing) {
    return res.status(400).json({ error: 'Department name already exists' });
  }

  try {
    db.prepare('UPDATE departments SET department_name = ? WHERE department_id = ?').run(departmentName, departmentId);

    logAudit('DEPARTMENT_UPDATE', 'ADMIN', `Updated department name to: ${departmentName}`);

    res.json({
      departmentId,
      departmentName
    });
  } catch (err) {
    console.error('Error updating department:', err);
    res.status(500).json({ error: 'Internal server error updating department' });
  }
});

// DELETE /api/admin/departments/:id
router.delete('/departments/:id', (req, res) => {
  const departmentId = parseInt(req.params.id);

  // Find department
  const dept = db.prepare('SELECT * FROM departments WHERE department_id = ?').get(departmentId);
  if (!dept) {
    return res.status(404).json({ error: `Department not found with id: ${departmentId}` });
  }

  // Safety check: Cannot delete if doctors assigned
  const docs = db.prepare('SELECT doctor_id FROM doctors WHERE department_id = ?').all(departmentId);
  if (docs.length > 0) {
    return res.status(400).json({ error: 'Cannot delete department. There are doctors assigned to this department.' });
  }

  try {
    db.prepare('DELETE FROM departments WHERE department_id = ?').run(departmentId);

    logAudit('DEPARTMENT_DELETE', 'ADMIN', `Deleted department: ${dept.department_name}`);

    res.json({ message: 'Department deleted successfully' });
  } catch (err) {
    console.error('Error deleting department:', err);
    res.status(500).json({ error: 'Internal server error deleting department' });
  }
});

// GET /api/admin/users
router.get('/users', (req, res) => {
  try {
    const rows = db.prepare('SELECT id, username, email, role FROM users').all();
    res.json(rows);
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({ error: 'Internal server error fetching users' });
  }
});

// GET /api/admin/audit-logs
router.get('/audit-logs', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT log_id as logId, action, performed_by as performedBy, timestamp, details
      FROM audit_logs ORDER BY log_id DESC
    `).all();
    res.json(rows);
  } catch (err) {
    console.error('Error fetching audit logs:', err);
    res.status(500).json({ error: 'Internal server error fetching audit logs' });
  }
});

// GET /api/admin/appointments
router.get('/appointments', (req, res) => {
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
      ORDER BY a.appointment_id DESC
    `;
    const rows = db.prepare(query).all();

    const formatted = rows.map(r => ({
      ...r,
      startTime: r.startTime.substring(0, 5),
      endTime: r.endTime.substring(0, 5)
    }));

    res.json(formatted);
  } catch (err) {
    console.error('Error fetching all appointments:', err);
    res.status(500).json({ error: 'Internal server error fetching all appointments' });
  }
});

module.exports = router;
