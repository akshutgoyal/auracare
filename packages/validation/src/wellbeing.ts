import { z } from "zod";

export const createCheckInSchema = z.object({
  kind: z.enum(["daily", "weekly"]),
  moodScore: z.number().int().min(1, "Select how you feel").max(5),
  energyScore: z.number().int().min(1).max(5).optional(),
  sleepQuality: z.number().int().min(1).max(5).optional(),
  reflection: z.string().trim().max(2000).optional(),
  answers: z.record(z.string().max(2000)).optional(),
});

export const createJournalSchema = z.object({
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().min(1, "Write something first").max(10000),
  mood: z.number().int().min(1).max(5).optional(),
  promptId: z.string().uuid().optional(),
});

export const updateJournalSchema = z.object({
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().min(1).max(10000).optional(),
  mood: z.number().int().min(1).max(5).optional(),
});

export const checkInHistoryQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(20),
  kind: z.enum(["daily", "weekly"]).optional(),
});
