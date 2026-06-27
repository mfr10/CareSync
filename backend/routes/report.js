const express = require('express');
const db = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/dashboard', authMiddleware, requireRole(['ADMIN']), (req, res) => {
  try {
    const patientCount = db.prepare('SELECT COUNT(*) as count FROM patients').get().count;
    const doctorCount = db.prepare('SELECT COUNT(*) as count FROM doctors').get().count;
    const deptCount = db.prepare('SELECT COUNT(*) as count FROM departments').get().count;

    const appointments = db.prepare('SELECT status FROM appointments').all();

    const totalPatients = patientCount;
    const totalDoctors = doctorCount;
    const totalDepartments = deptCount;

    const totalAppointments = appointments.length;
    const pendingAppointments = appointments.filter(a => ['SCHEDULED', 'RESCHEDULED'].includes(a.status.toUpperCase())).length;
    const completedAppointments = appointments.filter(a => a.status.toUpperCase() === 'COMPLETED').length;
    const cancelledAppointments = appointments.filter(a => a.status.toUpperCase() === 'CANCELLED').length;

    // Appointments Per Day query
    const queryByDay = `
      SELECT s.date, COUNT(a.appointment_id) as count
      FROM appointments a
      JOIN appointment_slots s ON a.slot_id = s.slot_id
      GROUP BY s.date
      ORDER BY s.date ASC
    `;
    const byDayRows = db.prepare(queryByDay).all();
    const appointmentsPerDay = {};
    byDayRows.forEach(row => {
      appointmentsPerDay[row.date] = row.count;
    });

    // Doctor Workload query
    const queryByDoctor = `
      SELECT d.name, COUNT(a.appointment_id) as count
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.doctor_id
      GROUP BY d.name
    `;
    const byDoctorRows = db.prepare(queryByDoctor).all();
    const doctorWorkload = {};
    byDoctorRows.forEach(row => {
      doctorWorkload[row.name] = row.count;
    });

    // Department Stats query
    const queryByDept = `
      SELECT dept.department_name, COUNT(a.appointment_id) as count
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.doctor_id
      JOIN departments dept ON d.department_id = dept.department_id
      GROUP BY dept.department_name
    `;
    const byDeptRows = db.prepare(queryByDept).all();
    const departmentStats = {};
    byDeptRows.forEach(row => {
      departmentStats[row.department_name] = row.count;
    });

    res.json({
      totalPatients,
      totalDoctors,
      totalDepartments,
      totalAppointments,
      pendingAppointments,
      completedAppointments,
      cancelledAppointments,
      appointmentsPerDay,
      doctorWorkload,
      departmentStats
    });
  } catch (err) {
    console.error('Error generating dashboard stats:', err);
    res.status(500).json({ error: 'Internal server error generating dashboard stats' });
  }
});

module.exports = router;
