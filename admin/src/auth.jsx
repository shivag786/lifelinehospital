import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = checking, null = signed out

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    api.get('/auth/me').then((r) => setUser(r.user)).catch(() => setUser(null));
  }, []);

  const login = useCallback(async (email, password) => {
    const r = await api.post('/auth/login', { email, password });
    setUser(r.user);
    return r.user;
  }, []);
  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {});
    setUser(null);
  }, []);
  const refresh = useCallback(() => api.get('/auth/me').then((r) => setUser(r.user)), []);

  const value = useMemo(() => ({
    user, login, logout, refresh, setUser,
    /** can('doctors.edit') or can('doctors') for "any action on doctors" */
    can: (slug) => {
      if (!user) return false;
      if (user.is_super_admin) return true;
      return slug.includes('.') ? user.permissions.includes(slug) : user.permissions.some((p) => p.startsWith(`${slug}.`));
    }
  }), [user, login, logout, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
