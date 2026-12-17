import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api, tokenStore } from '../api/client';

export interface User {
  id: number; name: string; email: string; role: 'CUSTOMER' | 'ADMIN';
  phone: string | null; address: string | null; lat: number | null; lng: number | null;
  loyalty_card: 'STANDARD' | 'PREMIUM'; bonus_points: number;
}

interface AuthCtx {
  user: User | null; ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: Record<string, string>) => Promise<void>;
  logout: () => void; refresh: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) { setUser(null); return; }
    try { setUser(await api<User>('/auth/me')); } catch { tokenStore.set(null); setUser(null); }
  }, []);

  useEffect(() => { refresh().finally(() => setReady(true)); }, [refresh]);

  const login = async (email: string, password: string) => {
    const r = await api<{ token: string; user: User }>('/auth/login', { body: { email, password } });
    tokenStore.set(r.token); setUser(r.user);
  };
  const register = async (data: Record<string, string>) => {
    const r = await api<{ token: string; user: User }>('/auth/register', { body: data });
    tokenStore.set(r.token); setUser(r.user);
  };
  const logout = () => { tokenStore.set(null); setUser(null); };

  return <Ctx.Provider value={{ user, ready, login, register, logout, refresh }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
