import { createContext, useEffect, useContext, useState, useCallback, type ReactNode } from 'react';

/* ── Types ──────────────────────────────────────────────────── */
export type UserRole = 'admin' | 'employee';

export interface AuthUser {
  email: string;
  full_name?: string;
  role: UserRole;
  access_token: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoggedIn: boolean;
  login: (user: AuthUser) => void;
  logout: () => void;
}

/* ── Context ────────────────────────────────────────────────── */
const AuthContext = createContext<AuthContextValue | null>(null);

const STORAGE_KEY = 'nexdesk_auth';

function remaining(user: AuthUser) {
  try {
    const payload = user.access_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')
    return Number(JSON.parse(atob(payload)).exp)*1000-Date.now()
  } catch { return 0 }
}

function loadFromStorage(): AuthUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw && JSON.parse(raw);
    return parsed && remaining(parsed)>0 ? parsed : null;
  } catch {
    return null;
  }
}

/* ── Provider ───────────────────────────────────────────────── */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(loadFromStorage);

  const login = useCallback((incoming: AuthUser) => {
    setUser(incoming);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(incoming));
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  useEffect(()=>{
    if (!user) return
    const timer = window.setTimeout(logout, Math.max(0,remaining(user)))
    return ()=>window.clearTimeout(timer)
  },[user,logout])
  useEffect(()=>{
    const sync = ()=>setUser(loadFromStorage())
    window.addEventListener('storage',sync)
    return ()=>window.removeEventListener('storage',sync)
  },[])
  return (
    <AuthContext.Provider value={{ user, isLoggedIn: !!user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

/* ── Hook ───────────────────────────────────────────────────── */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
