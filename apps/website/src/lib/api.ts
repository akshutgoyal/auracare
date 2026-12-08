/**
 * API base URL.
 *
 * Two different values are needed, and conflating them breaks either cookies or
 * server rendering:
 *
 * - **In the browser**, production uses a relative base (empty string) so
 *   requests go to the same origin and the host proxies them to the API. That
 *   keeps the refresh cookie first-party; a cross-site cookie is dropped by
 *   Safari's default tracking prevention, and login would appear to succeed
 *   while every following request 401s.
 * - **On the server** (React Server Components rendering at request time) fetch
 *   cannot resolve a relative URL, and `NODE_ENV` is always "production" during
 *   `next build`, so the browser rule cannot be reused. Server-side calls need
 *   an absolute URL, which is what `API_INTERNAL_URL` provides. Those calls are
 *   server-to-server, so cookies are irrelevant and CORS does not apply.
 *
 * Getting this wrong is silent: the FAQ loader catches its errors and would
 * quietly serve the hardcoded fallback forever, so admin edits would never
 * appear on the homepage.
 */
function resolveApiBase(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL;
  if (configured) return configured;

  const isServer = typeof window === "undefined";
  if (isServer) {
    return process.env.API_INTERNAL_URL ?? "http://localhost:4000";
  }
  return process.env.NODE_ENV === "production" ? "" : "http://localhost:4000";
}

const API_URL = resolveApiBase();

/**
 * Absolute base for uploads only.
 *
 * Uploads run only in the browser and must bypass the host proxy on purpose:
 * Vercel caps proxied request bodies at 4.5 MB, below the 5 MB the API accepts,
 * so a legitimate photo would fail with a 413 unrelated to our own limits.
 *
 * This therefore needs an absolute URL even though `API_URL` is deliberately
 * relative in production. Uploads authenticate with a bearer token rather than
 * the cookie, so crossing origins is safe here.
 */
const UPLOAD_API_URL =
  process.env.NEXT_PUBLIC_UPLOAD_API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:4000";

export class ApiClientError extends Error {
  code: string;
  status: number;
  details?: unknown;

  constructor(message: string, code: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  token?: string | null;
  client?: string;
}

/**
 * Single API entry point for the website. The same backend serves the mobile
 * app and admin panel, so all writes land in the shared database.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, token, headers, client, ...rest } = options;

  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    credentials: "include",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "X-Client": client ?? "auracare-website",
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  if (res.status === 204) return undefined as T;

  const json = await res.json().catch(() => null);

  if (!res.ok || !json?.success) {
    const error = json?.error;
    throw new ApiClientError(
      error?.message ?? "Something went wrong. Please try again.",
      error?.code ?? "INTERNAL_ERROR",
      res.status,
      error?.details,
    );
  }

  return json as T;
}

/**
 * Multipart upload.
 *
 * Separate from `apiRequest` because that helper JSON-encodes the body and
 * sets `Content-Type: application/json`. A FormData body must be sent as-is:
 * the browser has to add its own multipart boundary, and setting the header
 * manually would break the request.
 */
export async function apiUpload<T>(
  path: string,
  form: FormData,
  token: string | null,
  method: "POST" | "DELETE" = "POST",
): Promise<T> {
  const res = await fetch(`${UPLOAD_API_URL}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "X-Client": "auracare-website",
    },
    body: method === "DELETE" ? undefined : form,
    cache: "no-store",
  });

  if (res.status === 204) return undefined as T;

  const json = await res.json().catch(() => null);

  if (!res.ok || !json?.success) {
    const error = json?.error;
    throw new ApiClientError(
      error?.message ?? "Something went wrong. Please try again.",
      error?.code ?? "INTERNAL_ERROR",
      res.status,
      error?.details,
    );
  }

  return json as T;
}

export interface SessionUser {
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

export interface AppointmentSummary {
  id: string;
  specialistId: string;
  specialistName: string;
  status: string;
  mode: string;
  feeInr: number | null;
  paymentStatus: string;
  notes: string | null;
  /** Null until the specialist publishes it; the Join button depends on this. */
  meetingUrl: string | null;
  /** Null until a conversation exists for this booking. */
  threadId: string | null;
  startsAt: string;
  endsAt: string;
  isDemonstration: boolean;
  createdAt: string;
}

export interface ThreadSummary {
  id: string;
  appointmentId: string;
  counterpartName: string;
  iAmMember: boolean;
  appointmentStatus: string;
  sessionAt: string;
  closesAt: string;
  closed: boolean;
  lastMessageAt: string | null;
  unread: number;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  body: string;
  senderId: string;
  senderRole: string;
  senderName: string;
  mine: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface AuthResponse {
  success: true;
  data: {
    user: SessionUser;
    tokens: { accessToken: string; refreshToken: string; expiresIn: number };
  };
}

export const api = {
  register: (body: unknown) =>
    apiRequest<AuthResponse>("/api/auth/register", { method: "POST", body }),
  login: (body: unknown) => apiRequest<AuthResponse>("/api/auth/login", { method: "POST", body }),
  logout: (token: string | null) =>
    apiRequest<void>("/api/auth/logout", { method: "POST", token }),
  me: (token: string) => apiRequest<{ success: true; data: SessionUser }>("/api/auth/me", { token }),
  refresh: (refreshToken?: string) =>
    apiRequest<AuthResponse>("/api/auth/refresh", {
      method: "POST",
      body: refreshToken ? { refreshToken } : {},
    }),
  forgotPassword: (email: string) =>
    apiRequest<{ success: true; data: { message: string } }>("/api/auth/forgot-password", {
      method: "POST",
      body: { email },
    }),
  resetPassword: (token: string, password: string) =>
    apiRequest<{ success: true; data: { message: string } }>("/api/auth/reset-password", {
      method: "POST",
      body: { token, password },
    }),
  verifyEmail: (token: string) =>
    apiRequest<{ success: true; data: { message: string } }>("/api/auth/verify-email", {
      method: "POST",
      body: { token },
    }),

  /**
   * Guardian consent, opened from the emailed link.
   *
   * Unauthenticated by design: the guardian has no AuraCare account and the token
   * in the URL is what authorises the action.
   */
  guardianConsentStatus: (token: string) =>
    apiRequest<{
      success: true;
      data: { displayName: string; status: "pending" | "granted" | "expired" };
    }>(`/api/auth/guardian-consent?token=${encodeURIComponent(token)}`),

  grantGuardianConsent: (token: string) =>
    apiRequest<{
      success: true;
      data: { displayName: string; message: string };
    }>("/api/auth/guardian-consent", {
      method: "POST",
      body: { token },
    }),

  resendGuardianConsent: () =>
    apiRequest<{ success: true; data: { message: string } }>(
      "/api/auth/resend-guardian-consent",
      { method: "POST" },
    ),

  plans: () =>
    apiRequest<{
      success: true;
      data: {
        pricingLabel: string;
        paymentsEnabled: boolean;
        plans: {
          tier: string;
          name: string;
          priceInr: number | null;
          description: string;
          features: string[];
        }[];
        comparison: { key: string; label: string; free: boolean; plus: boolean }[];
      };
    }>("/api/memberships/plans"),

  page: (slug: string) =>
    apiRequest<{
      success: true;
      data: { slug: string; title: string; body: string; status: string; updatedAt: string };
    }>(`/api/content/pages/${slug}`),

  faqs: () =>
    apiRequest<{
      success: true;
      data: { id: string; question: string; answer: string; order: number }[];
    }>("/api/content/faqs"),

  /**
   * Whether this deployment accepts avatar uploads. When false the UI hides
   * the control entirely rather than showing a button that would 503.
   */
  uploadCapabilities: (token: string) =>
    apiRequest<{ success: true; data: { avatarUpload: boolean } }>(
      "/api/uploads/capabilities",
      { token },
    ),

  uploadAvatar: (token: string, file: File) => {
    const form = new FormData();
    form.append("avatar", file);
    return apiUpload<{ success: true; data: { avatarUrl: string } }>(
      "/api/uploads/avatar",
      form,
      token,
    );
  },

  removeAvatar: (token: string) =>
    apiUpload<undefined>("/api/uploads/avatar", new FormData(), token, "DELETE"),

  resources: (token?: string | null) =>
    apiRequest<{
      success: true;
      data: {
        id: string;
        title: string;
        description: string;
        category: string;
        plusOnly: boolean;
        locked: boolean;
        body: string | null;
      }[];
    }>("/api/content/resources", { token }),

  specialists: (token?: string | null) =>
    apiRequest<{
      success: true;
      data: {
        items: {
          id: string;
          displayName: string;
          headline: string;
          expertise: string[];
          languages: string[];
          yearsExperience: number | null;
          sessionFeeInr: number | null;
          status: string;
          isDemo: boolean;
          avatarUrl: string | null;
          nextAvailableAt: string | null;
        }[];
        meta: { page: number; pageSize: number; total: number; totalPages: number };
        bookingNotice: string;
        bookingsEnabled: boolean;
      };
    }>("/api/specialists", { token }),

  specialist: (id: string, token?: string | null) =>
    apiRequest<{
      success: true;
      data: {
        id: string;
        displayName: string;
        headline: string;
        bio: string;
        expertise: string[];
        languages: string[];
        yearsExperience: number | null;
        sessionFeeInr: number | null;
        status: string;
        isDemo: boolean;
        qualifications: {
          id: string;
          title: string;
          institution: string;
          year: number | null;
          verificationStatus: string;
        }[];
        availability: {
          id: string;
          startsAt: string;
          endsAt: string;
          isBooked: boolean;
          mode: string;
        }[];
        bookingNotice: string;
        bookingsEnabled: boolean;
        /** Null for anonymous visitors; drives the free-session pricing copy. */
        freeSessionsRemaining: number | null;
      };
    }>(`/api/specialists/${id}`, token ? { token } : {}),

  contact: (body: unknown) =>
    apiRequest<{ success: true; data: { id: string; message: string } }>("/api/content/contact", {
      method: "POST",
      body,
    }),

  // ── Appointments & conversations ───────────────────────────
  /*
   * `meetingUrl` is null until the specialist publishes it, and `threadId` is null
   * until a conversation exists for the booking. Both are nullable by design, so
   * the UI must handle their absence rather than assume a session is joinable.
   */
  appointments: (token: string) =>
    apiRequest<{
      success: true;
      data: AppointmentSummary[];
    }>("/api/appointments/me", { token }),

  /**
   * Request a session.
   *
   * The server enforces the three real preconditions — verified specialist, AuraPlus
   * membership, and an unbooked future slot — so the UI treats any failure as
   * authoritative rather than trying to pre-validate them all.
   */
  bookAppointment: (
    token: string,
    input: { specialistId: string; availabilityId: string; notes?: string },
  ) =>
    apiRequest<{ success: true; data: AppointmentSummary }>("/api/appointments", {
      method: "POST",
      token,
      body: input,
    }),

  /**
   * Guardian session visibility.
   *
   * Unauthenticated: the guardian has no AuraCare account and the token in the URL
   * is what authorises the read.
   */
  guardianSessions: (token: string) =>
    apiRequest<{
      success: true;
      data: {
        memberName: string;
        ageBand: string;
        consentRecorded: boolean;
        disclosure: string;
        sessions: {
          id: string;
          status: string;
          mode: string;
          feeInr: number | null;
          isFreeSession: boolean;
          startsAt: string;
          specialistName: string;
          hasConversation: boolean;
        }[];
      };
    }>(`/api/guardian/sessions?token=${encodeURIComponent(token)}`),

  requestGuardianAccess: (token: string) =>
    apiRequest<{ success: true; data: { message: string } }>("/api/guardian/access-link", {
      method: "POST",
      token,
    }),

  threads: (token: string) =>
    apiRequest<{ success: true; data: ThreadSummary[] }>("/api/threads", { token }),

  openThread: (token: string, appointmentId: string) =>
    apiRequest<{ success: true; data: ThreadSummary }>("/api/threads", {
      method: "POST",
      token,
      body: { appointmentId },
    }),

  threadMessages: (token: string, threadId: string, after?: string) =>
    apiRequest<{ success: true; data: ChatMessage[] }>(
      `/api/threads/${threadId}/messages${after ? `?after=${encodeURIComponent(after)}` : ""}`,
      { token },
    ),

  sendThreadMessage: (token: string, threadId: string, body: string) =>
    apiRequest<{ success: true; data: ChatMessage }>(`/api/threads/${threadId}/messages`, {
      method: "POST",
      token,
      body: { body },
    }),

  markThreadRead: (token: string, threadId: string) =>
    apiRequest<{ success: true; data: { marked: number } }>(`/api/threads/${threadId}/read`, {
      method: "POST",
      token,
    }),

  dashboard: (token: string) =>
    apiRequest<{
      success: true;
      data: {
        welcome: { displayName: string };
        circles: { id: string; name: string; slug: string; category: string }[];
        circlesJoined: number;
        auraCheck: { lastCheckInAt: string | null; lastMood: number | null; checkedInToday: boolean };
        auraPoints: number;
        membership: { tier: string; status: string; currentPeriodEnd: string | null; pricingLabel: string };
        appointments: { upcomingCount: number; next: { id: string; specialistName: string; status: string } | null };
        recentPosts: { id: string; title: string; createdAt: string }[];
        unreadNotifications: number;
      };
    }>("/api/users/me/dashboard", { token }),

  communities: (token: string) =>
    apiRequest<{
      success: true;
      data: {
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
      }[];
    }>("/api/communities", { token }),

  feed: (token: string, params: { page?: number; pageSize?: number } = {}) => {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", String(params.page));
    if (params.pageSize) qs.set("pageSize", String(params.pageSize));
    return apiRequest<{
      success: true;
      data: {
        items: {
          id: string;
          communityName: string;
          communitySlug: string;
          authorName: string;
          authorAvatarUrl: string | null;
          title: string;
          body: string;
          supportPreference: string;
          likeCount: number;
          commentCount: number;
          hasLiked: boolean;
          createdAt: string;
        }[];
        meta: { page: number; pageSize: number; total: number; totalPages: number };
      };
    }>(`/api/posts?${qs.toString()}`, { token });
  },

  notifications: (token: string) =>
    apiRequest<{
      success: true;
      data: {
        items: {
          id: string;
          type: string;
          title: string;
          body: string;
          isRead: boolean;
          createdAt: string;
        }[];
        meta: { total: number };
      };
    }>("/api/notifications?pageSize=10", { token }),

  profile: (token: string) =>
    apiRequest<{
      success: true;
      data: {
        userId: string;
        displayName: string;
        bio: string | null;
        ageBand: string;
        interests: string[];
        pointsBalance: number;
        membershipTier: string;
      };
    }>("/api/users/me/profile", { token }),

  /*
   * Deletion is password-confirmed server-side: a bearer token alone must not be
   * enough to destroy an account, because it is exactly what a stolen session
   * would carry.
   */
  deleteAccount: (password: string, reason: string | undefined, token: string | null) =>
    apiRequest<{ success: true; data: { message: string } }>("/api/users/me", {
      method: "DELETE",
      body: { password, ...(reason ? { reason } : {}) },
      token,
    }),

  membership: (token: string) =>
    apiRequest<{
      success: true;
      data: {
        tier: string;
        status: string;
        currentPeriodEnd: string | null;
        cancelAtPeriodEnd: boolean;
        pricingLabel: string;
        features: { tier: string; key: string; label: string; included: boolean }[];
      };
    }>("/api/memberships/me", { token }),

  workshops: (token: string) =>
    apiRequest<{
      success: true;
      data: {
        id: string;
        title: string;
        description: string;
        hostName: string;
        startsAt: string;
        endsAt: string;
        capacity: number;
        attendeeCount: number;
        plusOnly: boolean;
        isRegistered: boolean;
      }[];
    }>("/api/workshops", { token }),
};

export { API_URL };
