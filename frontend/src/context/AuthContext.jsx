import { createContext, useContext, useState, useCallback } from 'react';
import { api } from '../api';

const AuthContext = createContext(null);

function loadStoredSession() {
  try {
    const raw = localStorage.getItem('taaja_session');
    return raw ? JSON.parse(raw) : { token: null, user: null };
  } catch {
    return { token: null, user: null };
  }
}

export function AuthProvider({ children }) {
  const stored = loadStoredSession();
  const [token, setToken] = useState(stored.token);
  const [user, setUser] = useState(stored.user);

  const persist = (t, u) => {
    setToken(t);
    setUser(u);
    if (t) localStorage.setItem('taaja_session', JSON.stringify({ token: t, user: u }));
    else localStorage.removeItem('taaja_session');
  };

  const login = useCallback(async (email, password) => {
    const { token: t, user: u } = await api.login({ email, password });
    persist(t, u);
    return u;
  }, []);

  const register = useCallback(async (payload) => {
    const { token: t, user: u } = await api.register(payload);
    persist(t, u);
    return u;
  }, []);

  const logout = useCallback(() => persist(null, null), []);

  return (
    <AuthContext.Provider value={{ token, user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
