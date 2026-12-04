"use client";

import * as React from "react";
import { api, ApiClientError, type SessionUser } from "./api";

interface AuthState {
  user: SessionUser | null;
  token: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<SessionUser>;
  register: (payload: RegisterPayload) => Promise<SessionUser>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
  /** Patch the cached session user after a profile change (e.g. a new avatar). */
  updateUser: (patch: Partial<SessionUser>) => void;
}

export interface RegisterPayload {
  email: string;
  password: string;
  displayName: string;
  dateOfBirth: string;
  acceptedTerms: boolean;
  acceptedPrivacy: boolean;
  guardianEmail?: string;
  isGuardianConsent?: boolean;
}

/**
 * Default value keeps components renderable outside the provider — used when
 * Next.js prerenders a fallback page such as the 404 route.
 */
const NOOP_AUTH: AuthState = {
  user: null,
  token: null,
  loading: false,
  signIn: async () => {
    throw new Error("AuthProvider is not mounted");
  },
  register: async () => {
    throw new Error("AuthProvider is not mounted");
  },
  signOut: async () => {},
  refreshSession: async () => {},
  updateUser: () => {},
};

const AuthContext = React.createContext<AuthState>(NOOP_AUTH);

const STORAGE_KEY = "auracare.session";

function readStored(): { token: string | null; user: SessionUser | null } {
  if (typeof window === "undefined") return { token: null, user: null };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { token: null, user: null };
    return JSON.parse(raw) as { token: string | null; user: SessionUser | null };
  } catch {
    return { token: null, user: null };
  }
}

function persist(token: string | null, user: SessionUser | null) {
  if (typeof window === "undefined") return;
  if (!token || !user) {
    window.localStorage.removeItem(STORAGE_KEY);
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user }));
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<SessionUser | null>(null);
  const [token, setToken] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  // Restore the session and confirm it against the API rather than trusting
  // cached local state.
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = readStored();
      if (!stored.token) {
        setLoading(false);
        return;
      }
      try {
        const me = await api.me(stored.token);
        if (cancelled) return;
        setUser(me.data);
        setToken(stored.token);
      } catch (error) {
        if (error instanceof ApiClientError && error.status === 401) {
          // Try a silent refresh using the httpOnly refresh cookie
          try {
            const refreshed = await api.refresh(stored.token ? undefined : undefined);
            if (cancelled) return;
            setUser(refreshed.data.user);
            setToken(refreshed.data.tokens.accessToken);
            persist(refreshed.data.tokens.accessToken, refreshed.data.user);
          } catch {
            persist(null, null);
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = React.useCallback(async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setUser(res.data.user);
    setToken(res.data.tokens.accessToken);
    persist(res.data.tokens.accessToken, res.data.user);
    return res.data.user;
  }, []);

  const register = React.useCallback(async (payload: RegisterPayload) => {
    const res = await api.register(payload);
    setUser(res.data.user);
    setToken(res.data.tokens.accessToken);
    persist(res.data.tokens.accessToken, res.data.user);
    return res.data.user;
  }, []);

  const signOut = React.useCallback(async () => {
    try {
      if (token) await api.logout(token);
    } catch {
      // Sign-out must succeed locally even if the network call fails
    }
    setUser(null);
    setToken(null);
    persist(null, null);
  }, [token]);

  const refreshSession = React.useCallback(async () => {
    const res = await api.refresh();
    setUser(res.data.user);
    setToken(res.data.tokens.accessToken);
    persist(res.data.tokens.accessToken, res.data.user);
  }, []);

  const updateUser = React.useCallback(
    (patch: Partial<SessionUser>) => {
      setUser((current) => {
        if (!current) return current;
        const next = { ...current, ...patch };
        // Keep the stored copy in step so a reload does not resurrect the old
        // value before the API call resolves.
        persist(token, next);
        return next;
      });
    },
    [token],
  );

  const value = React.useMemo(
    () => ({ user, token, loading, signIn, register, signOut, refreshSession, updateUser }),
    [user, token, loading, signIn, register, signOut, refreshSession, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return React.useContext(AuthContext);
}
