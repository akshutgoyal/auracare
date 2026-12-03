import { z } from "zod";
import { emailSchema } from "./auth";

export const moderationDecisionSchema = z.object({
  reportId: z.string().uuid(),
  action: z.enum([
    "none",
    "content_removed",
    "account_restricted",
    "account_suspended",
    "escalated_safeguarding",
  ]),
  notes: z.string().trim().min(5, "Add a moderator note").max(2000),
  status: z.enum(["under_review", "resolved", "escalated", "dismissed"]),
});

export const userSearchQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  role: z.enum(["user", "moderator", "specialist", "super_admin"]).optional(),
  status: z.enum(["active", "restricted", "suspended", "deactivated"]).optional(),
  tier: z.enum(["free", "plus"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(["active", "restricted", "suspended", "deactivated"]),
  reason: z.string().trim().min(5).max(500),
});

export const assignRoleSchema = z.object({
  role: z.enum(["user", "moderator", "specialist", "super_admin"]),
});

export const membershipUpdateSchema = z.object({
  userId: z.string().uuid(),
  tier: z.enum(["free", "plus"]),
  status: z.enum(["trialing", "active", "past_due", "canceled", "expired"]).optional(),
  currentPeriodEnd: z.string().datetime().optional(),
});

export const websitePageSchema = z.object({
  slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/),
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().min(1).max(50000),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
});

export const faqSchema = z.object({
  question: z.string().trim().min(5).max(300),
  answer: z.string().trim().min(10).max(3000),
  order: z.number().int().min(0).default(0),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
});

export const contactMessageSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: emailSchema,
  topic: z.enum(["general", "education_partnership", "specialist_onboarding", "business"]),
  message: z.string().trim().min(10).max(3000),
});

export const notificationBroadcastSchema = z.object({
  type: z.enum(["community_announcement", "workshop_announcement", "platform_update", "membership"]),
  title: z.string().trim().min(3).max(140),
  body: z.string().trim().min(3).max(1000),
  audience: z.enum(["all", "plus", "free", "moderators", "specialists"]).default("all"),
});

export const badgeSchema = z.object({
  slug: z.string().trim().toLowerCase().min(2).max(60).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(300),
  icon: z.string().trim().min(1).max(40),
  reason: z.enum([
    "kindness_badge",
    "constructive_contribution",
    "community_appreciation",
    "participation_milestone",
  ]),
  threshold: z.number().int().min(1).max(1000).default(1),
});

export const workshopSchema = z.object({
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(10).max(2000),
  hostName: z.string().trim().min(2).max(120),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  capacity: z.number().int().min(1).max(500),
  plusOnly: z.boolean().default(true),
});

export const surveyColumnMappingSchema = z.object({
  ageGroup: z.string().optional(),
  challenges: z.string().optional(),
  peerSupportInterest: z.string().optional(),
  preferredFeatures: z.string().optional(),
  specialistInterest: z.string().optional(),
  plusInterest: z.string().optional(),
  suggestions: z.string().optional(),
});
