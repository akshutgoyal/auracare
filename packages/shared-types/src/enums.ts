export const ROLES = ["user", "moderator", "specialist", "super_admin"] as const;
export type Role = (typeof ROLES)[number];

export const AGE_BANDS = ["under_13", "teen_13_15", "teen_16_17", "adult"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

export const MINOR_BANDS: AgeBand[] = ["under_13", "teen_13_15", "teen_16_17"];
export const isMinorBand = (band: AgeBand) => MINOR_BANDS.includes(band);

export const ACCOUNT_STATUSES = ["active", "restricted", "suspended", "deactivated"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const SUPPORT_PREFERENCES = ["listen", "suggestions", "resources"] as const;
export type SupportPreference = (typeof SUPPORT_PREFERENCES)[number];

export const REPORT_CATEGORIES = [
  "harassment",
  "hate_speech",
  "self_harm_concern",
  "spam",
  "misinformation",
  "privacy_violation",
  "other",
] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export const REPORT_STATUSES = ["pending", "under_review", "resolved", "escalated", "dismissed"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const MODERATION_ACTIONS = [
  "none",
  "content_removed",
  "account_restricted",
  "account_suspended",
  "escalated_safeguarding",
] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

export const MEMBERSHIP_TIERS = ["free", "plus"] as const;
export type MembershipTier = (typeof MEMBERSHIP_TIERS)[number];

export const SUBSCRIPTION_STATUSES = [
  "trialing",
  "active",
  "past_due",
  "canceled",
  "expired",
] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const SPECIALIST_STATUSES = [
  "demo",
  "pending_review",
  "verified",
  "rejected",
  "suspended",
] as const;
export type SpecialistStatus = (typeof SPECIALIST_STATUSES)[number];

export const APPOINTMENT_STATUSES = [
  "requested",
  "confirmed",
  "completed",
  "cancelled_by_user",
  "cancelled_by_specialist",
  "no_show",
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const CHECKIN_KINDS = ["daily", "weekly"] as const;
export type CheckinKind = (typeof CHECKIN_KINDS)[number];

export const NOTIFICATION_TYPES = [
  "community_announcement",
  "workshop_announcement",
  "appointment_reminder",
  "membership",
  "platform_update",
  "moderation",
  "system",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const POINT_REASONS = [
  "kindness_badge",
  "constructive_contribution",
  "community_appreciation",
  "participation_milestone",
] as const;
export type PointReason = (typeof POINT_REASONS)[number];

export const CONTENT_STATUSES = ["draft", "published", "archived"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];
