export default function AppointmentTraceView({ data, variant = 'default' }) {
  const { appointment } = data;
  const isCertificate = variant === 'certificate';

  const details = [
    { label: 'Patient Name', value: appointment.patientName },
    { label: 'Doctor Name', value: appointment.doctorName },
    { label: 'Date', value: appointment.date },
    { label: 'Time Slot', value: `${appointment.startTime} - ${appointment.endTime}` },
    { label: 'Reason', value: appointment.appointmentReason, wide: true },
    { label: 'Status', value: appointment.status },
    { label: 'Booked On', value: new Date(appointment.created_at).toLocaleString() },
  ];

  return (
    <article className={`trace-certificate ${isCertificate ? 'trace-certificate--formal' : ''}`}>
      <header className="trace-cert-header">
        <div className="trace-cert-seal">CS</div>
        <div>
          <p className="trace-cert-label">Booking Certificate of Traceability</p>
          <h2>Appointment Record</h2>
          <code className="trace-cert-code">{appointment.appointment_code}</code>
        </div>
      </header>

      <div className="trace-cert-body">
        <div className="trace-cert-grid">
          {details.map((d) => (
            <div key={d.label} className={`trace-cert-field ${d.wide ? 'wide' : ''}`}>
              <span>{d.label}</span>
              <p>{d.value || '—'}</p>
            </div>
          ))}
        </div>

        {(appointment.qrCodeUrl || appointment.qr_code_url) && (
          <div className="trace-cert-qr">
            <img src={appointment.qrCodeUrl || appointment.qr_code_url} alt="Traceability QR code" />
            <div>
              <strong>Appointment QR Code</strong>
              <p>Scan to instantly verify scheduling status</p>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
