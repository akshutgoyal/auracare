import * as React from "react";
import { api, tokenStore, setSessionExpiredHandler, type MobileUser, ApiError } from "@/lib/api";

interface AuthState {
  user: MobileUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<MobileUser>;
  register: (payload: RegisterPayload) => Promise<MobileUser>;
  signOut: () => Promise<void>;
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

const AuthContext = React.createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<MobileUser | null>(null);
  const [loading, setLoading] = React.useState(true);

  // Restore from secure storage and validate against the API
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { access } = await tokenStore.get();
        if (!access) return;
        const me = await api.me();
        if (!cancelled) setUser(me.data);
      } catch {
        await tokenStore.clear();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
      void tokenStore.clear();
    });
  }, []);

  const signIn = React.useCallback(async (email: string, password: string) => {
    const res = await api.login(email, password);
    await tokenStore.set(res.data.tokens.accessToken, res.data.tokens.refreshToken);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const register = React.useCallback(async (payload: RegisterPayload) => {
    const res = await api.register(payload);
    await tokenStore.set(res.data.tokens.accessToken, res.data.tokens.refreshToken);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const signOut = React.useCallback(async () => {
    try {
      await api.logout();
    } catch (error) {
      // Ignore network failures on sign-out; local state must clear regardless
      if (!(error instanceof ApiError)) throw error;
    }
    await tokenStore.clear();
    setUser(null);
  }, []);

  const value = React.useMemo(
    () => ({ user, loading, signIn, register, signOut }),
    [user, loading, signIn, register, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
