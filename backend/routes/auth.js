const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../database');
const { authMiddleware, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

function signToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

function logAudit(action, performedBy, details) {
  try {
    db.prepare('INSERT INTO audit_logs (action, performed_by, details) VALUES (?, ?, ?)')
      .run(action, performedBy, details);
  } catch (err) {
    console.error('Failed to log audit:', err);
  }
}

router.post('/register', (req, res) => {
  const { username, email, password, fullName, phone, dob, gender, address } = req.body;

  if (!username || !email || !password || !fullName || !phone || !dob || !gender) {
    return res.status(400).json({ error: 'Missing required registration fields' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  // Check if username/email exists
  const existing = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(username, email);
  if (existing) {
    return res.status(409).json({ error: 'Username or email already exists' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  
  try {
    db.prepare("INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, 'PATIENT')")
      .run(username, email, passwordHash);
    
    const userId = db.prepare('SELECT id FROM users WHERE username = ?').get(username).id;

    db.prepare(`
      INSERT INTO patients (user_id, full_name, phone, dob, gender, address)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(userId, fullName, phone, dob, gender, address || '');

    logAudit('PATIENT_REGISTRATION', username, `Patient registered: ${fullName}`);

    const user = db.prepare('SELECT id, username, email, role FROM users WHERE id = ?').get(userId);
    const token = signToken(user);

    const patient = db.prepare('SELECT patient_id FROM patients WHERE user_id = ?').get(userId);

    res.status(201).json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        profileId: patient.patient_id
      }
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Internal server error during registration' });
  }
});

router.post('/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const user = db.prepare('SELECT * FROM users WHERE username = ? OR email = ?').get(username, username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = signToken(user);

  let profileId = null;
  if (user.role === 'PATIENT') {
    const patient = db.prepare('SELECT patient_id FROM patients WHERE user_id = ?').get(user.id);
    if (patient) profileId = patient.patient_id;
  } else if (user.role === 'DOCTOR') {
    const doctor = db.prepare('SELECT doctor_id FROM doctors WHERE user_id = ?').get(user.id);
    if (doctor) profileId = doctor.doctor_id;
  }

  logAudit('USER_LOGIN', user.username, `User logged in with role: ${user.role}`);

  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      profileId
    }
  });
});

router.get('/me', authMiddleware, (req, res) => {
  const user = db.prepare('SELECT id, username, email, role FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  
  let profileId = null;
  if (user.role === 'PATIENT') {
    const patient = db.prepare('SELECT patient_id FROM patients WHERE user_id = ?').get(user.id);
    if (patient) profileId = patient.patient_id;
  } else if (user.role === 'DOCTOR') {
    const doctor = db.prepare('SELECT doctor_id FROM doctors WHERE user_id = ?').get(user.id);
    if (doctor) profileId = doctor.doctor_id;
  }

  res.json({
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      profileId
    }
  });
});

router.post('/logout', (req, res) => {
  res.json({ message: 'Logout successful' });
});

module.exports = router;
