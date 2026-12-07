import { z } from "zod";

export const specialistApplicationSchema = z.object({
  headline: z.string().trim().min(10).max(140),
  bio: z.string().trim().min(50).max(3000),
  expertise: z.array(z.string().trim().min(2).max(60)).min(1).max(10),
  languages: z.array(z.string().trim().min(2).max(40)).min(1).max(10),
  yearsExperience: z.number().int().min(0).max(60).optional(),
  sessionFeeInr: z.number().int().min(0).max(100000).optional(),
  credentials: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(140),
        institution: z.string().trim().min(2).max(160),
        year: z.number().int().min(1950).max(2100).optional(),
      }),
    )
    .min(1)
    .max(10),
});

export const availabilitySchema = z.object({
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  mode: z.enum(["video", "audio", "in_person"]).default("video"),
});

export const createBookingSchema = z.object({
  specialistId: z.string().uuid(),
  availabilityId: z.string().uuid(),
  notes: z.string().trim().max(1000).optional(),
});

export const specialistQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  expertise: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const verifySpecialistSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  notes: z.string().trim().max(1000).optional(),
});

/**
 * Where the session happens.
 *
 * Restricted to https on purpose. A `javascript:` URL would execute in the
 * member's browser when clicked, and plain http would silently downgrade a
 * session that may involve a minor. Both are refused at the boundary rather
 * than sanitised later, so nothing unsafe is ever stored.
 */
export const meetingLinkSchema = z.object({
  meetingUrl: z
    .string()
    .trim()
    .min(8, "Enter a meeting link")
    .max(2000, "That link is too long")
    .refine((v) => {
      try {
        return new URL(v).protocol === "https:";
      } catch {
        return false;
      }
    }, "Use a full https:// meeting link"),
});

export const sendThreadMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Write a message first")
    .max(2000, "Messages are limited to 2000 characters"),
});

export const openThreadSchema = z.object({
  appointmentId: z.string().uuid(),
});
