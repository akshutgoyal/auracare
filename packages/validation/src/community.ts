import { z } from "zod";
import { reportCategorySchema, supportPreferenceSchema } from "./auth";

export const createPostSchema = z.object({
  communityId: z.string().uuid(),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  body: z.string().trim().min(10, "Share at least a sentence or two").max(5000),
  supportPreference: supportPreferenceSchema,
});

export const updatePostSchema = z.object({
  title: z.string().trim().min(3).max(120).optional(),
  body: z.string().trim().min(10).max(5000).optional(),
  supportPreference: supportPreferenceSchema.optional(),
});

export const createCommentSchema = z.object({
  body: z.string().trim().min(1, "Comment cannot be empty").max(2000),
});

export const createReportSchema = z.object({
  targetType: z.enum(["post", "comment", "user"]),
  targetId: z.string().uuid(),
  category: reportCategorySchema,
  reason: z.string().trim().min(5, "Please describe the issue").max(1000),
});

export const createCommunitySchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers and hyphens"),
  name: z.string().trim().min(3).max(80),
  description: z.string().trim().min(10).max(600),
  category: z.string().trim().min(2).max(60),
  ageBands: z.array(z.enum(["under_13", "teen_13_15", "teen_16_17", "adult"])).min(1),
  guidelines: z.array(z.string().trim().min(5).max(300)).min(1).max(10),
});

export const updateCommunitySchema = createCommunitySchema.partial().extend({
  isArchived: z.boolean().optional(),
});

export const feedQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  communityId: z.string().uuid().optional(),
  supportPreference: supportPreferenceSchema.optional(),
});

export const blockUserSchema = z.object({ userId: z.string().uuid() });
