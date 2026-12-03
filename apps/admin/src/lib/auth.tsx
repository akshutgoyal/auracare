"use client";

import * as React from "react";
import { api, ApiClientError, type AdminUser } from "./api";

interface AuthState {
  user: AdminUser | null;
  token: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<AdminUser>;
  signOut: () => Promise<void>;
}

const AuthContext = React.createContext<AuthState | null>(null);
const STORAGE_KEY = "auracare.admin.session";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<AdminUser | null>(null);
  const [token, setToken] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          setLoading(false);
          return;
        }
        const stored = JSON.parse(raw) as { token: string };
        const me = await api.me(stored.token);
        if (cancelled) return;
        // Only staff roles may hold an admin session
        if (me.data.role !== "super_admin" && me.data.role !== "moderator" && me.data.role !== "specialist") {
          window.localStorage.removeItem(STORAGE_KEY);
          setLoading(false);
          return;
        }
        setUser(me.data);
        setToken(stored.token);
      } catch {
        window.localStorage.removeItem(STORAGE_KEY);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = React.useCallback(async (email: string, password: string) => {
    const res = await api.login(email, password);
    const role = res.data.user.role;
    if (role !== "super_admin" && role !== "moderator" && role !== "specialist") {
      throw new ApiClientError("This portal is for AuraCare staff and specialists only.", "FORBIDDEN", 403);
    }
    setUser(res.data.user);
    setToken(res.data.tokens.accessToken);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: res.data.tokens.accessToken }));
    return res.data.user;
  }, []);

  const signOut = React.useCallback(async () => {
    try {
      if (token) await api.logout(token);
    } catch {
      /* local sign-out must always succeed */
    }
    window.localStorage.removeItem(STORAGE_KEY);
    setUser(null);
    setToken(null);
  }, [token]);

  const value = React.useMemo(
    () => ({ user, token, loading, signIn, signOut }),
    [user, token, loading, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
