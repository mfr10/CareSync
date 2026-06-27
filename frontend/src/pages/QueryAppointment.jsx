import { useState } from 'react';
import { api } from '../api';
import AppointmentTraceView from '../components/AppointmentTraceView';

export default function QueryAppointment() {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!code.trim()) return;

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await api.queryAppointment(code);
      setResult(data);
    } catch (err) {
      setError(err.message || 'Booking not found in registration logs');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="trace-page">
      <header className="trace-hero">
        <div className="trace-hero-inner">
          <h1>Trace Appointment Booking</h1>
          <p>
            Verify appointment records, doctor diagnostics status, and lookup registration details by appointment code.
          </p>
          <form onSubmit={handleSearch} className="trace-search-bar">
            <span className="trace-search-icon">🔍</span>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. CS-2026-XXXXXX"
              required
            />
            <button type="submit" className="btn btn-primary trace-search-btn" disabled={loading}>
              {loading ? 'Searching...' : 'Trace Booking'}
            </button>
          </form>
          <div className="trace-hints">
            <span>Enter a unique CareSync appointment code to verify scheduling and doctor signature logs</span>
          </div>
        </div>
      </header>

      <main className="trace-body container">
        {error && (
          <div className="trace-not-found">
            <div className="trace-not-found-icon">!</div>
            <div>
              <h3>Booking Not Verified</h3>
              <p>{error}</p>
            </div>
          </div>
        )}

        {loading && (
          <div className="trace-loading">
            <div className="trace-spinner"></div>
            <p>Searching appointment records...</p>
          </div>
        )}

        {result && (
          <div className="trace-result-wrap">
            {result.verified && (
              <div className="trace-verified-strip">
                <span className="verified-dot"></span>
                Verified Appointment Record
              </div>
            )}
            <AppointmentTraceView data={result} />
          </div>
        )}

        {!result && !loading && !error && (
          <div className="trace-empty">
            <div className="trace-empty-loom">🏥</div>
            <h3>Waiting for Query</h3>
            <p>Input a scheduling code to query appointment records and audit logs.</p>
          </div>
        )}
      </main>
    </div>
  );
}
