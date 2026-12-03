import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const API_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === "android" ? "http://10.0.2.2:4000" : "http://localhost:4000");

export class ApiError extends Error {
  code: string;
  status: number;
  details?: unknown;
  constructor(message: string, code: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

const ACCESS_KEY = "auracare.accessToken";
const REFRESH_KEY = "auracare.refreshToken";

/**
 * Tokens live in the OS keychain/keystore via SecureStore — never in plain
 * AsyncStorage, which is readable on rooted devices.
 */
export const tokenStore = {
  async get() {
    if (Platform.OS === "web") {
      return {
        access: globalThis.localStorage?.getItem(ACCESS_KEY) ?? null,
        refresh: globalThis.localStorage?.getItem(REFRESH_KEY) ?? null,
      };
    }
    const [access, refresh] = await Promise.all([
      SecureStore.getItemAsync(ACCESS_KEY),
      SecureStore.getItemAsync(REFRESH_KEY),
    ]);
    return { access, refresh };
  },
  async set(access: string, refresh: string) {
    if (Platform.OS === "web") {
      globalThis.localStorage?.setItem(ACCESS_KEY, access);
      globalThis.localStorage?.setItem(REFRESH_KEY, refresh);
      return;
    }
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_KEY, access),
      SecureStore.setItemAsync(REFRESH_KEY, refresh),
    ]);
  },
  async clear() {
    if (Platform.OS === "web") {
      globalThis.localStorage?.removeItem(ACCESS_KEY);
      globalThis.localStorage?.removeItem(REFRESH_KEY);
      return;
    }
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_KEY),
      SecureStore.deleteItemAsync(REFRESH_KEY),
    ]);
  },
};

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  auth?: boolean;
  retryOn401?: boolean;
}

let onSessionExpired: (() => void) | null = null;
export function setSessionExpiredHandler(fn: () => void) {
  onSessionExpired = fn;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, auth = true, retryOn401 = true } = options;
  const { access } = auth ? await tokenStore.get() : { access: null };

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(access ? { Authorization: `Bearer ${access}` } : {}),
      "X-Client": "auracare-mobile",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && auth && retryOn401) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, retryOn401: false });
    }
    onSessionExpired?.();
    throw new ApiError("Your session has expired. Please sign in again.", "TOKEN_EXPIRED", 401);
  }

  if (res.status === 204) return undefined as T;

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new ApiError(
      json?.error?.message ?? "Something went wrong.",
      json?.error?.code ?? "INTERNAL_ERROR",
      res.status,
      json?.error?.details,
    );
  }
  return json as T;
}

async function tryRefresh(): Promise<boolean> {
  const { refresh } = await tokenStore.get();
  if (!refresh) return false;
  try {
    const res = await fetch(`${API_URL}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Client": "auracare-mobile" },
      body: JSON.stringify({ refreshToken: refresh }),
    });
    if (!res.ok) return false;
    const json = await res.json();
    if (!json?.success) return false;
    await tokenStore.set(json.data.tokens.accessToken, json.data.tokens.refreshToken);
    return true;
  } catch {
    return false;
  }
}

export interface MobileUser {
  id: string;
  email: string;
  displayName: string;
  role: "user" | "moderator" | "specialist" | "super_admin";
  accountStatus: string;
  emailVerified: boolean;
  ageBand: string;
  avatarUrl: string | null;
  createdAt: string;
}

type Envelope<T> = { success: true; data: T };
type Paged<T> = {
  success: true;
  data: { items: T[]; meta: { page: number; pageSize: number; total: number; totalPages: number } };
};

export const api = {
  login: (email: string, password: string) =>
    apiRequest<Envelope<{ user: MobileUser; tokens: { accessToken: string; refreshToken: string } }>>(
      "/api/auth/login",
      { method: "POST", body: { email, password }, auth: false },
    ),

  register: (body: {
    email: string;
    password: string;
    displayName: string;
    dateOfBirth: string;
    acceptedTerms: boolean;
    acceptedPrivacy: boolean;
    guardianEmail?: string;
    isGuardianConsent?: boolean;
  }) =>
    apiRequest<Envelope<{ user: MobileUser; tokens: { accessToken: string; refreshToken: string } }>>(
      "/api/auth/register",
      { method: "POST", body, auth: false },
    ),

  me: () => apiRequest<Envelope<MobileUser>>("/api/auth/me"),

  logout: () => apiRequest<void>("/api/auth/logout", { method: "POST", body: {} }),

  forgotPassword: (email: string) =>
    apiRequest<Envelope<{ message: string }>>("/api/auth/forgot-password", {
      method: "POST",
      body: { email },
      auth: false,
    }),

  dashboard: () =>
    apiRequest<
      Envelope<{
        circles: { id: string; name: string; slug: string; category: string }[];
        circlesJoined: number;
        auraCheck: { lastCheckInAt: string | null; checkedInToday: boolean };
        auraPoints: number;
        membership: { tier: string; status: string; pricingLabel: string };
        appointments: { upcomingCount: number; next: { id: string; specialistName: string } | null };
        unreadNotifications: number;
      }>
    >("/api/users/me/dashboard"),

  communities: () =>
    apiRequest<
      Envelope<
        {
          id: string;
          slug: string;
          name: string;
          description: string;
          category: string;
          ageBands: string[];
          memberCount: number;
          postCount: number;
          isMember: boolean;
          guidelines: string[];
        }[]
      >
    >("/api/communities"),

  joinCommunity: (slug: string) =>
    apiRequest<Envelope<{ joined: boolean }>>(`/api/communities/${slug}/join`, { method: "POST", body: {} }),

  leaveCommunity: (slug: string) =>
    apiRequest<void>(`/api/communities/${slug}/leave`, { method: "DELETE" }),

  feed: (params: { page?: number; communityId?: string } = {}) => {
    const qs = new URLSearchParams();
    qs.set("pageSize", "20");
    if (params.page) qs.set("page", String(params.page));
    if (params.communityId) qs.set("communityId", params.communityId);
    return apiRequest<
      Paged<{
        id: string;
        communityName: string;
        authorName: string;
        title: string;
        body: string;
        supportPreference: string;
        likeCount: number;
        commentCount: number;
        hasLiked: boolean;
        createdAt: string;
      }>
    >(`/api/posts?${qs.toString()}`);
  },

  createPost: (body: {
    communityId: string;
    title: string;
    body: string;
    supportPreference: string;
  }) => apiRequest<Envelope<{ id: string }>>("/api/posts", { method: "POST", body }),

  post: (id: string) =>
    apiRequest<
      Envelope<{
        id: string;
        communityName: string;
        authorId: string;
        authorName: string;
        title: string;
        body: string;
        supportPreference: string;
        likeCount: number;
        commentCount: number;
        hasLiked: boolean;
        createdAt: string;
      }>
    >(`/api/posts/${id}`),

  comments: (postId: string) =>
    apiRequest<Envelope<{ id: string; authorName: string; body: string; createdAt: string }[]>>(
      `/api/posts/${postId}/comments`,
    ),

  addComment: (postId: string, body: string) =>
    apiRequest<Envelope<{ id: string }>>(`/api/posts/${postId}/comments`, {
      method: "POST",
      body: { body },
    }),

  appreciate: (postId: string) =>
    apiRequest<Envelope<{ appreciated: boolean }>>(`/api/posts/${postId}/appreciate`, {
      method: "POST",
      body: {},
    }),

  report: (body: { targetType: string; targetId: string; category: string; reason: string }) =>
    apiRequest<Envelope<{ id: string; message: string }>>("/api/reports", { method: "POST", body }),

  block: () => Promise.reject(new Error("Use blockUser with a userId")),

  blockUser: (userId: string) =>
    apiRequest<Envelope<unknown>>("/api/users/me/blocks", { method: "POST", body: { userId } }),

  checkInToday: () =>
    apiRequest<Envelope<{ dailyCompleted: boolean; weeklyDue: boolean }>>("/api/checkins/today"),

  checkIns: () =>
    apiRequest<
      Paged<{
        id: string;
        kind: string;
        moodScore: number;
        energyScore: number | null;
        reflection: string | null;
        createdAt: string;
      }>
    >("/api/checkins?pageSize=20"),

  createCheckIn: (body: {
    kind: "daily" | "weekly";
    moodScore: number;
    energyScore?: number;
    sleepQuality?: number;
    reflection?: string;
  }) => apiRequest<Envelope<{ id: string }>>("/api/checkins", { method: "POST", body }),

  checkInTrend: () =>
    apiRequest<Envelope<{ disclaimer: string; points: { date: string; mood: number | null }[] }>>(
      "/api/checkins/trend",
    ),

  journals: () =>
    apiRequest<Paged<{ id: string; title: string | null; body: string; mood: number | null; createdAt: string }>>(
      "/api/journals",
    ),

  createJournal: (body: { title?: string; body: string; mood?: number }) =>
    apiRequest<Envelope<{ id: string }>>("/api/journals", { method: "POST", body }),

  deleteJournal: (id: string) => apiRequest<void>(`/api/journals/${id}`, { method: "DELETE" }),

  points: () =>
    apiRequest<
      Envelope<{
        balance: number;
        lifetimeEarned: number;
        badges: { id: string; name: string; description: string }[];
        recent: { id: string; amount: number; reason: string; note: string | null; createdAt: string }[];
        policy: { note: string };
      }>
    >("/api/points/me"),

  membership: () =>
    apiRequest<
      Envelope<{
        tier: string;
        status: string;
        pricingLabel: string;
        features: { tier: string; key: string; label: string; included: boolean }[];
      }>
    >("/api/memberships/me"),

  specialists: () =>
    apiRequest<
      Envelope<{
        items: {
          id: string;
          displayName: string;
          headline: string;
          expertise: string[];
          sessionFeeInr: number | null;
          isDemo: boolean;
          status: string;
          nextAvailableAt: string | null;
        }[];
        bookingNotice: string;
        bookingsEnabled: boolean;
      }>
    >("/api/specialists"),

  appointments: () =>
    apiRequest<
      Envelope<
        {
          id: string;
          specialistName: string;
          startsAt: string;
          endsAt: string;
          status: string;
          mode: string;
          isDemonstration: boolean;
        }[]
      >
    >("/api/appointments/me"),

  notifications: () =>
    apiRequest<
      Paged<{ id: string; type: string; title: string; body: string; isRead: boolean; createdAt: string }>
    >("/api/notifications?pageSize=30"),

  markNotificationRead: (id: string) =>
    apiRequest<Envelope<{ read: boolean }>>(`/api/notifications/${id}/read`, { method: "POST", body: {} }),

  profile: () =>
    apiRequest<
      Envelope<{
        displayName: string;
        bio: string | null;
        ageBand: string;
        interests: string[];
        pointsBalance: number;
        membershipTier: string;
      }>
    >("/api/users/me/profile"),

  workshops: () =>
    apiRequest<
      Envelope<
        {
          id: string;
          title: string;
          description: string;
          hostName: string;
          startsAt: string;
          plusOnly: boolean;
          isRegistered: boolean;
        }[]
      >
    >("/api/workshops"),

  registerWorkshop: (id: string) =>
    apiRequest<Envelope<{ registered: boolean }>>(`/api/workshops/${id}/register`, {
      method: "POST",
      body: {},
    }),
};

export { API_URL };
