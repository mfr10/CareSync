import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, isAuthenticated, isAdmin, isDoctor, isPatient, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <div className="container">
        <Link to="/" className="nav-brand">
          <div className="nav-brand-icon">🏥</div>
          <div className="nav-brand-text">
            <h1>CareSync</h1>
            <span>Hospital Appointment & Traceability</span>
          </div>
        </Link>

        <div className="nav-links">
          <NavLink to="/doctors">Browse Doctors</NavLink>
          <NavLink to="/query">Trace Booking</NavLink>
          {isAuthenticated ? (
            <>
              {isPatient && (
                <NavLink to="/patient-dashboard">My Appointments</NavLink>
              )}
              {isDoctor && (
                <NavLink to="/doctor-dashboard">Doctor Dashboard</NavLink>
              )}
              {isAdmin && (
                <NavLink to="/admin-dashboard">Admin Dashboard</NavLink>
              )}
              <span className="nav-user">
                {user?.username}
                <span className={`role-badge role-badge--${user?.role?.toLowerCase()}`}>{user?.role}</span>
              </span>
              <button type="button" className="btn btn-ghost" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login">Login</NavLink>
              <Link to="/register" className="btn btn-gold" style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}>
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
