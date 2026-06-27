import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api';
import AppointmentTraceView from '../components/AppointmentTraceView';

export default function TraceAppointment() {
  const { code } = useParams();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (code) {
      setLoading(true);
      setError('');
      api.queryAppointment(code)
        .then(setData)
        .catch((err) => setError(err.message || 'Filing record not verified'))
        .finally(() => setLoading(false));
    }
  }, [code]);

  return (
    <div className="trace-page">
      <header className="trace-hero trace-hero--compact">
        <div className="trace-hero-inner">
          <span className="page-badge page-badge--light">Appointment Verification</span>
          <h1>Appointment Authenticity Certificate</h1>
          <p style={{ marginBottom: 0 }}>Verification for booking code: <code style={{ color: 'var(--accent-light)', fontFamily: 'monospace' }}>{code}</code></p>
        </div>
      </header>

      <main className="trace-body container">
        {loading && (
          <div className="trace-loading">
            <div className="trace-spinner"></div>
            <p>Verifying appointment record...</p>
          </div>
        )}

        {error && (
          <div className="trace-not-found">
            <div className="trace-not-found-icon">!</div>
            <div>
              <h3>Filing Record Verification Failed</h3>
              <p>{error}</p>
              <div style={{ marginTop: '0.75rem' }}>
                <Link to="/query" className="btn btn-primary btn-sm">Search Another Code</Link>
              </div>
            </div>
          </div>
        )}

        {data && (
          <div className="trace-result-wrap">
            {data.verified && (
              <div className="trace-verified-strip">
                <span className="verified-dot"></span>
                Verified Appointment Record
              </div>
            )}
            <AppointmentTraceView data={data} variant="certificate" />
            <div style={{ textAlign: 'center', marginTop: '1.5rem' }}>
              <Link to="/query" className="btn btn-outline btn-sm">Trace Another Appointment</Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
