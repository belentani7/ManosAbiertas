'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiLogin,
  apiLogout,
  apiMe,
  apiRegister,
  type AccountUser,
} from '@/lib/account-api';

type AuthContextValue = {
  user: AccountUser | null;
  loading: boolean;
  login: (input: { email: string; password: string }) => Promise<AccountUser>;
  register: (input: { name: string; email: string; password: string }) => Promise<AccountUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { user: me } = await apiMe();
      setUser(me);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (input: { email: string; password: string }) => {
    const { user: logged } = await apiLogin(input);
    setUser(logged);
    return logged;
  }, []);

  const register = useCallback(
    async (input: { name: string; email: string; password: string }) => {
      const { user: created } = await apiRegister(input);
      setUser(created);
      return created;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await apiLogout();
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth debe usarse dentro de <AuthProvider>.');
  return value;
}
