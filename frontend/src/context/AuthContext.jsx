import { createContext, useContext, useState, useEffect } from 'react';
import { api, getToken, getUser, setAuth, clearAuth } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getUser());
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    if (getToken()) {
      api.me()
        .then(({ user: u }) => setUser(u))
        .catch(() => { clearAuth(); setUser(null); })
        .finally(() => setLoading(false));
    }
  }, []);

  const login = async (credentials) => {
    const { token, user: u } = await api.login(credentials);
    setAuth(token, u);
    setUser(u);
    return u;
  };

  const register = async (data) => {
    const { token, user: u } = await api.register(data);
    setAuth(token, u);
    setUser(u);
    return u;
  };

  const logout = () => {
    clearAuth();
    setUser(null);
  };

  const isAdmin = user?.role === 'ADMIN';
  const isDoctor = user?.role === 'DOCTOR';
  const isPatient = user?.role === 'PATIENT';

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      login,
      register,
      logout,
      isAuthenticated: !!user,
      isAdmin,
      isDoctor,
      isPatient,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
