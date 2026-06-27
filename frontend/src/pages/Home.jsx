import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Home() {
  const { isAuthenticated, user, isAdmin, isDoctor, isPatient } = useAuth();

  let dashboardPath = '/login';
  if (isAuthenticated) {
    if (isAdmin) dashboardPath = '/admin-dashboard';
    else if (isDoctor) dashboardPath = '/doctor-dashboard';
    else if (isPatient) dashboardPath = '/patient-dashboard';
  }

  return (
    <div className="home-page">
      <header className="hero">
        <div className="container">
          <h1>Your Health, Scheduled Semantically</h1>
          <p>
            CareSync eliminates waiting lines. Book instant appointments with board-certified specialists,
            manage your health history, and trace appointment records with full audit logging.
          </p>
          <div className="hero-actions">
            {isAuthenticated ? (
              <Link to={dashboardPath} className="btn btn-gold">
                Go to Dashboard ({user?.username})
              </Link>
            ) : (
              <>
                <Link to="/register" className="btn btn-gold">
                  Register Profile
                </Link>
                <Link to="/login" className="btn btn-outline btn-ghost">
                  Access Dashboard
                </Link>
              </>
            )}
            <Link to="/doctors" className="btn btn-outline" style={{ color: 'white', borderColor: 'white' }}>
              Browse Doctors
            </Link>
          </div>
        </div>
      </header>

      <section className="page container">
        <div className="features">
          <div className="feature-card">
            <div className="feature-icon">📅</div>
            <h3>Smart Scheduling</h3>
            <p>
              Dynamic slot booking that prevents duplicate doctor sessions, overlap timings, or back-to-back conflicts.
            </p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">📝</div>
            <h3>Clinical Notes</h3>
            <p>
              Direct medical reports creation for doctors to document diagnoses and patient history records securely.
            </p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🔍</div>
            <h3>Appointment Trace</h3>
            <p>
              Look up any appointment by code with full IP and lookup auditing logs for secure verification.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
