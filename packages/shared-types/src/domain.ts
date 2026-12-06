import type {
  AccountStatus,
  AgeBand,
  AppointmentStatus,
  CheckinKind,
  ContentStatus,
  MembershipTier,
  ModerationAction,
  NotificationType,
  PointReason,
  ReportCategory,
  ReportStatus,
  Role,
  SpecialistStatus,
  SubscriptionStatus,
  SupportPreference,
} from "./enums";

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  accountStatus: AccountStatus;
  emailVerified: boolean;
  ageBand: AgeBand;
  avatarUrl: string | null;
  /**
   * True when a member under 18 is waiting for a guardian to approve the account.
   *
   * Surfaced so the UI can explain why posting is blocked rather than showing a
   * generic error. The guardian's email address is never included.
   */
  guardianPending?: boolean;
  createdAt: string;
}

export interface UserProfileView {
  userId: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  ageBand: AgeBand;
  pronouns: string | null;
  interests: string[];
  pointsBalance: number;
  membershipTier: MembershipTier;
  createdAt: string;
}

export interface CommunitySummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  ageBands: AgeBand[];
  memberCount: number;
  postCount: number;
  isMember: boolean;
  isArchived: boolean;
  guidelines: string[];
}

export interface PostView {
  id: string;
  communityId: string;
  communityName: string;
  communitySlug: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  title: string;
  body: string;
  supportPreference: SupportPreference;
  likeCount: number;
  commentCount: number;
  hasLiked: boolean;
  isRemoved: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CommentView {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  body: string;
  isRemoved: boolean;
  createdAt: string;
}

export interface JournalEntryView {
  id: string;
  title: string | null;
  body: string;
  mood: number | null;
  promptId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CheckInView {
  id: string;
  kind: CheckinKind;
  moodScore: number;
  energyScore: number | null;
  sleepQuality: number | null;
  reflection: string | null;
  answers: Record<string, string> | null;
  createdAt: string;
}

export interface ReflectionPromptView {
  id: string;
  kind: CheckinKind;
  question: string;
  order: number;
}

export interface BadgeView {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  reason: PointReason;
  awardedAt: string;
}

export interface PointsSummary {
  balance: number;
  lifetimeEarned: number;
  badges: BadgeView[];
  recent: PointsTransactionView[];
}

export interface PointsTransactionView {
  id: string;
  amount: number;
  reason: PointReason;
  note: string | null;
  createdAt: string;
}

export interface MembershipView {
  tier: MembershipTier;
  status: SubscriptionStatus | "none";
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  pricingLabel: string;
  features: { tier: MembershipTier; key: string; label: string; included: boolean }[];
}

export interface SpecialistSummary {
  id: string;
  userId: string | null;
  displayName: string;
  headline: string;
  expertise: string[];
  languages: string[];
  yearsExperience: number | null;
  sessionFeeInr: number | null;
  status: SpecialistStatus;
  isDemo: boolean;
  avatarUrl: string | null;
  nextAvailableAt: string | null;
}

export interface SpecialistDetailView extends SpecialistSummary {
  bio: string;
  qualifications: SpecialistCredentialView[];
  availability: SpecialistAvailabilityView[];
}

export interface SpecialistCredentialView {
  id: string;
  title: string;
  institution: string;
  year: number | null;
  verificationStatus: "pending" | "verified" | "rejected";
}

export interface SpecialistAvailabilityView {
  id: string;
  startsAt: string;
  endsAt: string;
  isBooked: boolean;
  mode: "video" | "audio" | "in_person";
}

export interface AppointmentView {
  id: string;
  specialistId: string;
  specialistName: string;
  userId: string;
  userName: string;
  availabilityId: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  mode: string;
  feeInr: number | null;
  paymentStatus: "not_required" | "pending" | "paid" | "refunded";
  notes: string | null;
  createdAt: string;
}

export interface NotificationView {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface ReportView {
  id: string;
  category: ReportCategory;
  status: ReportStatus;
  reason: string;
  reporterId: string;
  reporterName: string;
  targetType: "post" | "comment" | "user";
  targetId: string;
  targetPreview: string;
  createdAt: string;
  resolvedAt: string | null;
}

export interface ModerationCaseView {
  id: string;
  reportId: string;
  moderatorId: string | null;
  moderatorName: string | null;
  action: ModerationAction;
  notes: string | null;
  escalation: boolean;
  createdAt: string;
  auditHash: string;
  prevAuditHash: string | null;
}

export interface WebsitePageView {
  id: string;
  slug: string;
  title: string;
  body: string;
  status: ContentStatus;
  updatedAt: string;
  publishedAt: string | null;
}

export interface DashboardStats {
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
  isDemonstrationData: boolean;
}

export interface TimeSeriesPoint {
  date: string;
  value: number;
}

export interface AdminAnalytics {
  userGrowth: TimeSeriesPoint[];
  memberships: { tier: MembershipTier; count: number }[];
  communityActivity: { community: string; posts: number; comments: number }[];
  moderation: { status: ReportStatus; count: number }[];
}

export interface SurveyAggregate {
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
}

export interface ContactMessageView {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  status: "new" | "in_progress" | "closed";
  createdAt: string;
}

export interface WorkshopView {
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
}
