import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, extractApiError, isDemoMode } from '../api/client';

const AuthContext = createContext(null);
const DEMO_SESSION_KEY = 'shieldstack_demo_session';
const DEMO_USER = { full_name: 'Demo User', email: 'demo@example.com' };

export function AuthProvider({ children }) {
  const [demoAuthenticated, setDemoAuthenticated] = useState(
    () => isDemoMode && sessionStorage.getItem(DEMO_SESSION_KEY) === 'active',
  );
  const [token, setToken] = useState(() => isDemoMode ? null : localStorage.getItem('shieldstack_token'));
  const [user, setUser] = useState(() => {
    if (isDemoMode) return null;
    try {
      const saved = localStorage.getItem('shieldstack_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => Boolean(token));

  const clearSession = useCallback(() => {
    localStorage.removeItem('shieldstack_token');
    localStorage.removeItem('shieldstack_user');
    setToken(null);
    setUser(null);
  }, []);

  const persistSession = useCallback((accessToken, userData) => {
    localStorage.setItem('shieldstack_token', accessToken);
    localStorage.setItem('shieldstack_user', JSON.stringify(userData));
    setToken(accessToken);
    setUser(userData);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener('shieldstack:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('shieldstack:unauthorized', handleUnauthorized);
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    async function verifySession() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const me = await authApi.me();
        if (active) {
          setUser(me);
          localStorage.setItem('shieldstack_user', JSON.stringify(me));
        }
      } catch {
        if (active) {
          clearSession();
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    verifySession();
    return () => {
      active = false;
    };
  }, [token, clearSession]);

  const login = async (credentials) => {
    const data = await authApi.login(credentials);
    const accessToken = data.access_token;
    let userData = data.user;
    if (!userData) {
      localStorage.setItem('shieldstack_token', accessToken);
      try {
        userData = await authApi.me();
      } catch (err) {
        localStorage.removeItem('shieldstack_token');
        throw new Error(extractApiError(err, 'Unable to fetch authenticated user profile.'));
      }
    }
    persistSession(accessToken, userData);
    return userData;
  };

  const register = async (payload) => {
    if (isDemoMode) {
      sessionStorage.setItem(DEMO_SESSION_KEY, 'active');
      setDemoAuthenticated(true);
      return { authenticated: true, user: DEMO_USER };
    }
    const data = await authApi.register(payload);
    if (data.access_token) {
      const userData = data.user || {
        full_name: payload.full_name,
        email: payload.email,
      };
      persistSession(data.access_token, userData);
      return { authenticated: true, user: userData };
    }
    return { authenticated: false, user: data };
  };

  const logout = useCallback(() => {
    if (demoAuthenticated) {
      sessionStorage.removeItem(DEMO_SESSION_KEY);
      setDemoAuthenticated(false);
      return;
    }
    clearSession();
  }, [clearSession, demoAuthenticated]);

  return (
    <AuthContext.Provider
      value={{
        token,
        user: demoAuthenticated ? DEMO_USER : user,
        loading,
        isAuthenticated: demoAuthenticated || Boolean(token && user),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
