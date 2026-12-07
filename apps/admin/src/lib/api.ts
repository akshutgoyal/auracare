/**
 * API base URL.
 *
 * The admin panel is deployed on its own host, so API calls are cross-site and
 * this must be an absolute URL (set NEXT_PUBLIC_API_URL at build time). The API
 * allows it via ADMIN_ORIGIN and issues the refresh cookie with
 * SameSite=None, which is what makes cross-site refresh work at all.
 */
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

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

interface Options extends Omit<RequestInit, "body"> {
  body?: unknown;
  token?: string | null;
}

export async function apiRequest<T>(path: string, options: Options = {}): Promise<T> {
  const { body, token, headers, ...rest } = options;
  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    credentials: "include",
    headers: {
      ...(body && !(body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "X-Client": "auracare-admin",
      ...headers,
    },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new ApiClientError(
      json?.error?.message ?? "Request failed",
      json?.error?.code ?? "INTERNAL_ERROR",
      res.status,
      json?.error?.details,
    );
  }
  return json as T;
}

export interface AdminUser {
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

interface Envelope<T> {
  success: true;
  data: T;
}

interface Paged<T> {
  success: true;
  data: { items: T[]; meta: { page: number; pageSize: number; total: number; totalPages: number } };
}

type MembershipRow = {
  userId: string;
  displayName: string;
  email: string;
  tier: string;
  status: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  startedAt: string;
  paymentCount: number;
};

type MembershipPayload = {
  memberships: MembershipRow[];
  summary: {
    plus: number;
    free: number;
    active: number;
    canceling: number;
    revenueInr: number | null;
    pricingLabel: string;
    paymentsConnected: boolean;
  };
};

export const api = {
  login: (email: string, password: string) =>
    apiRequest<
      Envelope<{ user: AdminUser; tokens: { accessToken: string; refreshToken: string; expiresIn: number } }>
    >("/api/auth/login", { method: "POST", body: { email, password } }),

  me: (token: string) => apiRequest<Envelope<AdminUser>>("/api/auth/me", { token }),

  logout: (token: string | null) => apiRequest<void>("/api/auth/logout", { method: "POST", token }),

  refresh: () =>
    apiRequest<
      Envelope<{ user: AdminUser; tokens: { accessToken: string; refreshToken: string; expiresIn: number } }>
    >("/api/auth/refresh", { method: "POST", body: {} }),

  stats: (token: string) =>
    apiRequest<
      Envelope<{
        totalUsers: number;
        activeUsersLast30d: number;
        newUsersLast30d: number;
        minorUsers: number;
        totalCommunities: number;
        totalPosts: number;
        pendingReports: number;
        verifiedSpecialists: number;
        totalAppointments: number;
        upcomingAppointments: number;
        activePlusSubscriptions: number;
        revenueInr: number | null;
        paymentsConnected: boolean;
        isDemonstrationData: boolean;
        generatedAt: string;
      }>
    >("/api/admin/stats", { token }),

  analytics: (token: string) =>
    apiRequest<
      Envelope<{
        userGrowth: { date: string; value: number }[];
        memberships: { tier: string; count: number }[];
        communityActivity: { community: string; posts: number; comments: number }[];
        moderation: { status: string; count: number }[];
      }>
    >("/api/admin/analytics", { token }),

  users: (token: string, params: Record<string, string | number | undefined> = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") qs.set(k, String(v));
    return apiRequest<
      Paged<{
        id: string;
        email: string;
        displayName: string;
        role: string;
        accountStatus: string;
        ageBand: string;
        isMinor: boolean;
        emailVerified: boolean;
        membershipTier: string;
        createdAt: string;
        lastActiveAt: string | null;
        deletionRequestedAt: string | null;
      }>
    >(`/api/admin/users?${qs.toString()}`, { token });
  },

  updateUserStatus: (token: string, id: string, status: string, reason: string) =>
    apiRequest<Envelope<{ id: string; accountStatus: string }>>(`/api/admin/users/${id}/status`, {
      method: "PATCH",
      body: { status, reason },
      token,
    }),

  assignRole: (token: string, id: string, role: string) =>
    apiRequest<Envelope<{ id: string; role: string }>>(`/api/admin/users/${id}/role`, {
      method: "POST",
      body: { role },
      token,
    }),

  moderationQueue: (token: string, params: Record<string, string | undefined> = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
    return apiRequest<
      Paged<{
        id: string;
        category: string;
        status: string;
        reason: string;
        reporterId: string;
        reporterName: string;
        targetType: string;
        targetId: string;
        targetPreview: string;
        createdAt: string;
        resolvedAt: string | null;
        lastDecision: { action: string; notes: string; moderatorName: string; createdAt: string } | null;
      }>
    >(`/api/moderation/reports?${qs.toString()}`, { token });
  },

  reportDetail: (token: string, id: string) =>
    apiRequest<
      Envelope<{
        id: string;
        category: string;
        status: string;
        reason: string;
        createdAt: string;
        reporter: { id: string; displayName: string };
        target: {
          type: string;
          id: string;
          title?: string;
          body?: string;
          postTitle?: string;
          communityName?: string;
          authorName?: string;
        };
        history: {
          id: string;
          action: string;
          status: string;
          notes: string;
          moderatorName: string;
          createdAt: string;
          auditHash: string;
          prevAuditHash: string | null;
        }[];
      }>
    >(`/api/moderation/reports/${id}`, { token }),

  moderate: (token: string, body: { reportId: string; action: string; notes: string; status: string }) =>
    apiRequest<Envelope<{ id: string; auditHash: string }>>("/api/moderation/decisions", {
      method: "POST",
      body,
      token,
    }),

  chainVerify: (token: string) =>
    apiRequest<Envelope<{ intact: boolean; entries: number; breaks: string[] }>>(
      "/api/moderation/chain/verify",
      { token },
    ),

  communities: (token: string) =>
    apiRequest<
      Envelope<
        {
          id: string;
          slug: string;
          name: string;
          description: string;
          category: string;
          ageBands: string[];
          isArchived: boolean;
          memberCount: number;
          postCount: number;
          moderatorCount: number;
          guidelines: string[];
          createdAt: string;
        }[]
      >
    >("/api/admin/communities", { token }),

  createCommunity: (token: string, body: unknown) =>
    apiRequest<Envelope<{ id: string; slug: string }>>("/api/communities", { method: "POST", body, token }),

  updateCommunity: (token: string, id: string, body: unknown) =>
    apiRequest<Envelope<{ id: string }>>(`/api/communities/${id}`, { method: "PATCH", body, token }),

  archiveCommunity: (token: string, id: string) =>
    apiRequest<Envelope<{ archived: boolean; id: string }>>(`/api/communities/${id}`, {
      method: "DELETE",
      token,
    }),

  specialists: (token: string) =>
    apiRequest<
      Envelope<
        {
          id: string;
          displayName: string;
          headline: string;
          status: string;
          isDemo: boolean;
          email: string | null;
          yearsExperience: number | null;
          sessionFeeInr: number | null;
          expertise: string[];
          appointments: number;
          credentials: {
            id: string;
            title: string;
            institution: string;
            year: number | null;
            verificationStatus: string;
          }[];
          createdAt: string;
        }[]
      >
    >("/api/specialists/admin/applications", { token }),

  verifySpecialist: (token: string, id: string, decision: string, notes?: string) =>
    apiRequest<Envelope<{ id: string; status: string }>>(`/api/specialists/admin/${id}/verify`, {
      method: "POST",
      body: { decision, notes },
      token,
    }),

  suspendSpecialist: (token: string, id: string) =>
    apiRequest<Envelope<{ id: string; status: string }>>(`/api/specialists/admin/${id}/suspend`, {
      method: "POST",
      token,
    }),

  memberships: (token: string) => apiRequest<Envelope<MembershipPayload>>("/api/admin/memberships", { token }),

  updateMembership: (token: string, userId: string, body: Record<string, unknown>) =>
    apiRequest<Envelope<{ userId: string; tier: string; status: string }>>(
      `/api/admin/memberships/${userId}`,
      { method: "PATCH", body, token },
    ),

  surveys: (token: string) =>
    apiRequest<Envelope<{ importId: string; fileName: string; importedAt: string; respondentCount: number }[]>>(
      "/api/surveys",
      { token },
    ),

  surveyAggregate: (token: string, id: string) =>
    apiRequest<
      Envelope<{
        importId: string;
        fileName: string;
        importedAt: string;
        respondentCount: number;
        ageGroups: { label: string; count: number }[];
        challenges: { label: string; count: number }[];
        peerSupportInterest: { label: string; count: number }[];
        preferredFeatures: { label: string; count: number }[];
        specialistInterest: { label: string; count: number }[];
        plusInterest: { label: string; count: number }[];
        suggestions: string[];
      }>
    >(`/api/surveys/${id}/aggregate`, { token }),

  importSurvey: (token: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return apiRequest<Envelope<{ importId: string; rowCount: number; droppedColumns: string[]; message: string }>>(
      "/api/surveys/import",
      { method: "POST", body: form, token },
    );
  },

  pointsBadges: (token: string) =>
    apiRequest<
      Envelope<{ id: string; slug: string; name: string; description: string; icon: string; reason: string; threshold: number }[]>
    >("/api/points/badges", { token }),

  pages: (token: string) =>
    apiRequest<
      Envelope<
        { id: string; slug: string; title: string; body: string; status: string; updatedAt: string; publishedAt: string | null }[]
      >
    >("/api/content/admin/pages", { token }),

  savePage: (
    token: string,
    slug: string,
    body: { slug: string; title: string; body: string; status: string },
  ) =>
    apiRequest<Envelope<{ id: string; slug: string; status: string }>>(`/api/content/admin/pages/${slug}`, {
      method: "PUT",
      body,
      token,
    }),

  contactMessages: (token: string) =>
    apiRequest<
      Envelope<{ id: string; name: string; email: string; topic: string; message: string; status: string; createdAt: string }[]>
    >("/api/content/admin/contact-messages", { token }),

  updateContact: (token: string, id: string, status: string) =>
    apiRequest<Envelope<{ id: string; status: string }>>(`/api/content/admin/contact-messages/${id}`, {
      method: "PATCH",
      body: { status },
      token,
    }),

  faqs: (token: string) =>
    apiRequest<
      Envelope<
        { id: string; question: string; answer: string; order: number; status: string; updatedAt: string }[]
      >
    >("/api/content/admin/faqs", { token }),

  createFaq: (
    token: string,
    body: { question: string; answer: string; order: number; status: string },
  ) =>
    apiRequest<Envelope<{ id: string }>>("/api/content/admin/faqs", {
      method: "POST",
      body,
      token,
    }),

  updateFaq: (
    token: string,
    id: string,
    body: { question?: string; answer?: string; order?: number; status?: string },
  ) =>
    apiRequest<Envelope<{ id: string }>>(`/api/content/admin/faqs/${id}`, {
      method: "PATCH",
      body,
      token,
    }),

  deleteFaq: (token: string, id: string) =>
    apiRequest<unknown>(`/api/content/admin/faqs/${id}`, { method: "DELETE", token }),

  allWorkshops: (token: string) =>
    apiRequest<
      Envelope<
        {
          id: string;
          title: string;
          description: string;
          hostName: string;
          startsAt: string;
          endsAt: string;
          capacity: number;
          attendeeCount: number;
          plusOnly: boolean;
          isPast: boolean;
        }[]
      >
    >("/api/workshops/admin/all", { token }),

  createWorkshop: (
    token: string,
    body: {
      title: string;
      description: string;
      hostName: string;
      startsAt: string;
      endsAt: string;
      capacity: number;
      plusOnly: boolean;
    },
  ) =>
    apiRequest<Envelope<{ id: string }>>("/api/workshops", { method: "POST", body, token }),

  deleteWorkshop: (token: string, id: string) =>
    apiRequest<unknown>(`/api/workshops/${id}`, { method: "DELETE", token }),

  broadcast: (token: string, body: unknown) =>
    apiRequest<Envelope<{ delivered: number; audience: string }>>("/api/notifications/broadcast", {
      method: "POST",
      body,
      token,
    }),

  auditLogs: (token: string) =>
    apiRequest<
      Envelope<
        {
          id: string;
          actorName: string;
          action: string;
          entityType: string;
          entityId: string | null;
          metadata: unknown;
          createdAt: string;
          hash: string;
          prevHash: string | null;
        }[]
      >
    >("/api/admin/audit-logs", { token }),

  auditVerify: (token: string) =>
    apiRequest<Envelope<{ intact: boolean; entries: number; breaks: string[] }>>("/api/admin/audit-verify", {
      token,
    }),

  deletionRequests: (token: string) =>
    apiRequest<
      Envelope<{ id: string; email: string; displayName: string; deletionRequestedAt: string | null; deletedAt: string | null }[]>
    >("/api/admin/deletion-requests", { token }),

  specialistAppointments: (token: string) =>
    apiRequest<
      Envelope<
        {
          id: string;
          specialistName: string;
          userName: string;
          startsAt: string;
          endsAt: string;
          status: string;
          mode: string;
          feeInr: number | null;
          paymentStatus: string;
          notes: string | null;
          meetingUrl: string | null;
          threadId: string | null;
          createdAt: string;
        }[]
      >
    >("/api/appointments/specialist/me", { token }),

  setMeetingLink: (token: string, id: string, meetingUrl: string) =>
    apiRequest<Envelope<{ id: string; meetingUrl: string | null }>>(
      `/api/appointments/${id}/meeting-link`,
      { method: "PATCH", token, body: { meetingUrl } },
    ),

  threads: (token: string) =>
    apiRequest<
      Envelope<
        {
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
        }[]
      >
    >("/api/threads", { token }),

  threadMessages: (token: string, threadId: string, after?: string) =>
    apiRequest<
      Envelope<
        {
          id: string;
          body: string;
          senderId: string;
          senderRole: string;
          senderName: string;
          mine: boolean;
          readAt: string | null;
          createdAt: string;
        }[]
      >
    >(
      `/api/threads/${threadId}/messages${after ? `?after=${encodeURIComponent(after)}` : ""}`,
      { token },
    ),

  sendThreadMessage: (token: string, threadId: string, body: string) =>
    apiRequest<Envelope<{ id: string; createdAt: string }>>(`/api/threads/${threadId}/messages`, {
      method: "POST",
      token,
      body: { body },
    }),

  markThreadRead: (token: string, threadId: string) =>
    apiRequest<Envelope<{ marked: number }>>(`/api/threads/${threadId}/read`, {
      method: "POST",
      token,
    }),

  openThread: (token: string, appointmentId: string) =>
    apiRequest<Envelope<{ id: string }>>("/api/threads", {
      method: "POST",
      token,
      body: { appointmentId },
    }),

  adminThreads: (token: string) =>
    apiRequest<
      Envelope<
        {
          id: string;
          memberName: string;
          specialistName: string;
          lastMessageAt: string | null;
          closesAt: string;
          appointmentStatus: string;
        }[]
      >
    >("/api/threads/admin", { token }),

  adminTranscript: (token: string, threadId: string) =>
    apiRequest<
      Envelope<{
        id: string;
        memberName: string;
        specialistName: string;
        opensAt: string;
        closesAt: string;
        messages: {
          id: string;
          body: string;
          senderName: string;
          senderRole: string;
          createdAt: string;
        }[];
      }>
    >(`/api/threads/admin/${threadId}`, { token }),

  confirmAppointment: (token: string, id: string) =>
    apiRequest<Envelope<{ id: string; status: string }>>(`/api/appointments/${id}/confirm`, {
      method: "POST",
      token,
    }),

  completeAppointment: (token: string, id: string) =>
    apiRequest<Envelope<{ id: string; status: string }>>(`/api/appointments/${id}/complete`, {
      method: "POST",
      token,
    }),

  mySpecialistProfile: (token: string) =>
    apiRequest<
      Envelope<{
        id: string;
        displayName: string;
        headline: string;
        bio: string;
        status: string;
        isDemo: boolean;
        expertise: string[];
        languages: string[];
        yearsExperience: number | null;
        sessionFeeInr: number | null;
        availability: { id: string; startsAt: string; endsAt: string; isBooked: boolean; mode: string }[];
      }>
    >("/api/specialists/me/profile", { token }),

  addAvailability: (token: string, body: { startsAt: string; endsAt: string; mode: string }) =>
    apiRequest<Envelope<{ id: string }>>("/api/specialists/me/availability", {
      method: "POST",
      body,
      token,
    }),
};

export { API_URL };
export type { Envelope, Paged };
