import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import api, { setAccessToken, getAccessToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    if (!getAccessToken()) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.data);
      return res.data.data;
    } catch {
      setAccessToken(null);
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const login = useCallback(
    async (identifier, password) => {
      const res = await api.post('/auth/login', { identifier, password });
      setAccessToken(res.data.data.accessToken);
      const me = await fetchMe();
      return me || res.data.data.user;
    },
    [fetchMe]
  );

  const loginWithGoogle = useCallback(
    async (credential) => {
      const res = await api.post('/auth/google', { credential });
      setAccessToken(res.data.data.accessToken);
      const me = await fetchMe();
      return {
        user: me || res.data.data.user,
        hasCompletedRegistration: Boolean(res.data.data.hasCompletedRegistration),
      };
    },
    [fetchMe]
  );

  const register = useCallback(
    async (payload) => {
      const res = await api.post('/auth/register', payload);
      setAccessToken(res.data.data.accessToken);
      await fetchMe();
      return res.data.data;
    },
    [fetchMe]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, loginWithGoogle, register, logout, refreshUser: fetchMe }),
    [user, loading, login, loginWithGoogle, register, logout, fetchMe]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
