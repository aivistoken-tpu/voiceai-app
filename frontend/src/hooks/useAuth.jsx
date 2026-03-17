import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    const token = localStorage.getItem('voiceai_token');
    if (!token) { setLoading(false); return; }
    try {
      const { user, profile } = await api.me();
      setUser(user); setProfile(profile);
    } catch {
      localStorage.removeItem('voiceai_token');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { loadMe(); }, [loadMe]);

  const signin = async (email, password) => {
    const { session, user } = await api.signin(email, password);
    localStorage.setItem('voiceai_token', session.access_token);
    setUser(user);
    await loadMe();
  };

  const signup = async (email, password, name) => {
    const { session, user } = await api.signup(email, password, name);
    localStorage.setItem('voiceai_token', session?.access_token);
    setUser(user);
    await loadMe();
  };

  const signout = async () => {
    await api.signout().catch(() => {});
    localStorage.removeItem('voiceai_token');
    setUser(null); setProfile(null);
  };

  const refreshProfile = async () => {
    const { profile: p } = await api.me();
    setProfile(p);
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, signin, signup, signout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
