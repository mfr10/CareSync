const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'caresync.db');
const db = new DatabaseSync(dbPath);

// Create SQLite tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'PATIENT' CHECK(role IN ('ADMIN', 'DOCTOR', 'PATIENT')),
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS departments (
    department_id INTEGER PRIMARY KEY AUTOINCREMENT,
    department_name TEXT UNIQUE NOT NULL
  );

  CREATE TABLE IF NOT EXISTS doctors (
    doctor_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    name TEXT NOT NULL,
    specialty TEXT NOT NULL,
    qualification TEXT NOT NULL,
    consultation_fee REAL NOT NULL,
    department_id INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'AVAILABLE',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (department_id) REFERENCES departments(department_id)
  );

  CREATE TABLE IF NOT EXISTS patients (
    patient_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    dob TEXT NOT NULL,
    gender TEXT NOT NULL,
    address TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS appointment_slots (
    slot_id INTEGER PRIMARY KEY AUTOINCREMENT,
    doctor_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'AVAILABLE',
    UNIQUE (doctor_id, date, start_time),
    FOREIGN KEY (doctor_id) REFERENCES doctors(doctor_id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS appointments (
    appointment_id INTEGER PRIMARY KEY AUTOINCREMENT,
    appointment_code TEXT UNIQUE NOT NULL,
    patient_id INTEGER NOT NULL,
    doctor_id INTEGER NOT NULL,
    slot_id INTEGER NOT NULL UNIQUE,
    appointment_reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'SCHEDULED',
    blockchain_hash TEXT,
    blockchain_index INTEGER,
    qr_code_url TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    FOREIGN KEY (doctor_id) REFERENCES doctors(doctor_id),
    FOREIGN KEY (slot_id) REFERENCES appointment_slots(slot_id)
  );

  CREATE TABLE IF NOT EXISTS medical_notes (
    note_id INTEGER PRIMARY KEY AUTOINCREMENT,
    appointment_id INTEGER NOT NULL,
    doctor_id INTEGER NOT NULL,
    patient_id INTEGER NOT NULL,
    notes TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (appointment_id) REFERENCES appointments(appointment_id),
    FOREIGN KEY (doctor_id) REFERENCES doctors(doctor_id),
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    log_id INTEGER PRIMARY KEY AUTOINCREMENT,
    action TEXT NOT NULL,
    performed_by TEXT NOT NULL,
    timestamp TEXT DEFAULT (datetime('now')),
    details TEXT
  );

  CREATE TABLE IF NOT EXISTS query_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    appointment_code TEXT NOT NULL,
    queried_by_user_id INTEGER,
    ip_address TEXT,
    user_agent TEXT,
    query_result TEXT NOT NULL,
    queried_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (queried_by_user_id) REFERENCES users(id)
  );
`);

// Seeding default Admin user and departments/doctors if database is new/empty
const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
if (userCount === 0) {
  const bcrypt = require('bcryptjs');
  const adminPasswordHash = bcrypt.hashSync('admin123', 10);
  db.prepare(`
    INSERT INTO users (username, email, password_hash, role)
    VALUES (?, ?, ?, ?)
  `).run('admin', 'admin@hospital.com', adminPasswordHash, 'ADMIN');
  console.log('Default Admin User seeded.');

  const departments = ['Cardiology', 'Dermatology', 'Neurology', 'Pediatrics', 'Orthopedics'];
  for (const dept of departments) {
    db.prepare('INSERT INTO departments (department_name) VALUES (?)').run(dept);
  }
  console.log('Default Departments seeded.');

  const docPasswordHash = bcrypt.hashSync('doctor123', 10);
  const cardId = db.prepare("SELECT department_id FROM departments WHERE department_name = 'Cardiology'").get().department_id;
  const pedsId = db.prepare("SELECT department_id FROM departments WHERE department_name = 'Pediatrics'").get().department_id;

  // Doctor 1
  db.prepare("INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)").run('doctor1', 'doctor1@hospital.com', docPasswordHash, 'DOCTOR');
  const doc1UserId = db.prepare("SELECT id FROM users WHERE username = 'doctor1'").get().id;
  db.prepare(`
    INSERT INTO doctors (user_id, name, specialty, qualification, consultation_fee, department_id, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(doc1UserId, 'Dr. John Doe', 'Cardiology Specialist', 'MD - Cardiology, FACC', 150.00, cardId, 'AVAILABLE');
  const doc1Id = db.prepare("SELECT doctor_id FROM doctors WHERE user_id = ?").get(doc1UserId).doctor_id;

  // Doctor 2
  db.prepare("INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)").run('doctor2', 'doctor2@hospital.com', docPasswordHash, 'DOCTOR');
  const doc2UserId = db.prepare("SELECT id FROM users WHERE username = 'doctor2'").get().id;
  db.prepare(`
    INSERT INTO doctors (user_id, name, specialty, qualification, consultation_fee, department_id, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(doc2UserId, 'Dr. Jane Smith', 'Pediatrician', 'MD - Pediatrics, Board Certified', 120.00, pedsId, 'AVAILABLE');
  const doc2Id = db.prepare("SELECT doctor_id FROM doctors WHERE user_id = ?").get(doc2UserId).doctor_id;

  // Seeding slots
  const formatDate = (daysAhead) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    return d.toISOString().split('T')[0];
  };
  const tomorrow = formatDate(1);
  const dayAfter = formatDate(2);

  db.prepare(`
    INSERT INTO appointment_slots (doctor_id, date, start_time, end_time, status)
    VALUES (?, ?, ?, ?, ?)
  `).run(doc1Id, tomorrow, '10:00:00', '11:00:00', 'AVAILABLE');

  db.prepare(`
    INSERT INTO appointment_slots (doctor_id, date, start_time, end_time, status)
    VALUES (?, ?, ?, ?, ?)
  `).run(doc1Id, tomorrow, '11:00:00', '12:00:00', 'AVAILABLE');

  db.prepare(`
    INSERT INTO appointment_slots (doctor_id, date, start_time, end_time, status)
    VALUES (?, ?, ?, ?, ?)
  `).run(doc1Id, dayAfter, '14:00:00', '15:00:00', 'AVAILABLE');

  db.prepare(`
    INSERT INTO appointment_slots (doctor_id, date, start_time, end_time, status)
    VALUES (?, ?, ?, ?, ?)
  `).run(doc2Id, tomorrow, '09:00:00', '10:00:00', 'AVAILABLE');

  db.prepare(`
    INSERT INTO appointment_slots (doctor_id, date, start_time, end_time, status)
    VALUES (?, ?, ?, ?, ?)
  `).run(doc2Id, tomorrow, '15:00:00', '16:00:00', 'AVAILABLE');

  console.log('Seeded database tables successfully.');
}

module.exports = db;
