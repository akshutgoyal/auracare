import { Router } from "express";
import { prisma } from "@auracare/database";
import { createJournalSchema, updateJournalSchema } from "@auracare/validation";
import { authenticate, requireActive } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, created, noContent, paginated } from "../lib/http.js";
import { notFound } from "../lib/errors.js";
import { encryptJournal, decryptJournal } from "../lib/crypto.js";
import { writeLimiter } from "../middleware/rateLimit.js";

export const journalsRouter: Router = Router();

/**
 * PRIVACY BOUNDARY
 * Journal routes are mounted behind `authenticate` only. There is deliberately
 * no moderator/admin route that can read journal content, and the encrypted
 * body never appears in any other API response. Decryption happens per-request
 * for the owning user and is never cached or logged.
 */
journalsRouter.use(authenticate);

journalsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 20));
    const where = { userId: req.user!.id, deletedAt: null };

    const [total, rows] = await Promise.all([
      prisma.journalEntry.count({ where }),
      prisma.journalEntry.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return ok(
      res,
      paginated(
        rows.map((e) => ({
          id: e.id,
          title: e.title,
          body: decryptJournal(e.encryptedBody),
          mood: e.mood,
          promptId: e.promptId,
          createdAt: e.createdAt.toISOString(),
          updatedAt: e.updatedAt.toISOString(),
        })),
        total,
        page,
        pageSize,
      ),
    );
  }),
);

journalsRouter.get(
  "/prompts/active",
  asyncHandler(async (req, res) => {
    const kind = req.query.kind === "weekly" ? "weekly" : "daily";
    const prompts = await prisma.reflectionPrompt.findMany({
      where: { kind, isActive: true },
      orderBy: { order: "asc" },
    });
    return ok(res, prompts.map((p) => ({ id: p.id, question: p.question, kind: p.kind, order: p.order })));
  }),
);

journalsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const entry = await prisma.journalEntry.findFirst({
      where: { id: req.params.id, userId: req.user!.id, deletedAt: null },
    });
    if (!entry) throw notFound("That journal entry could not be found.");
    return ok(res, {
      id: entry.id,
      title: entry.title,
      body: decryptJournal(entry.encryptedBody),
      mood: entry.mood,
      promptId: entry.promptId,
      createdAt: entry.createdAt.toISOString(),
      updatedAt: entry.updatedAt.toISOString(),
    });
  }),
);

journalsRouter.post(
  "/",
  writeLimiter,
  requireActive,
  validate(createJournalSchema),
  asyncHandler(async (req, res) => {
    const entry = await prisma.journalEntry.create({
      data: {
        userId: req.user!.id,
        title: req.body.title,
        encryptedBody: encryptJournal(req.body.body),
        mood: req.body.mood,
        promptId: req.body.promptId,
      },
    });
    return created(res, {
      id: entry.id,
      title: entry.title,
      body: req.body.body,
      mood: entry.mood,
      promptId: entry.promptId,
      createdAt: entry.createdAt.toISOString(),
      updatedAt: entry.updatedAt.toISOString(),
    });
  }),
);

journalsRouter.patch(
  "/:id",
  requireActive,
  validate(updateJournalSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.journalEntry.findFirst({
      where: { id: req.params.id, userId: req.user!.id, deletedAt: null },
    });
    if (!existing) throw notFound("That journal entry could not be found.");

    const entry = await prisma.journalEntry.update({
      where: { id: existing.id },
      data: {
        ...(req.body.title !== undefined && { title: req.body.title }),
        ...(req.body.body !== undefined && { encryptedBody: encryptJournal(req.body.body) }),
        ...(req.body.mood !== undefined && { mood: req.body.mood }),
      },
    });

    return ok(res, {
      id: entry.id,
      title: entry.title,
      body: req.body.body ?? decryptJournal(entry.encryptedBody),
      mood: entry.mood,
      promptId: entry.promptId,
      createdAt: entry.createdAt.toISOString(),
      updatedAt: entry.updatedAt.toISOString(),
    });
  }),
);

journalsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const existing = await prisma.journalEntry.findFirst({
      where: { id: req.params.id, userId: req.user!.id, deletedAt: null },
    });
    if (!existing) throw notFound("That journal entry could not be found.");
    // Soft-delete: content is purged by the retention job, and is already
    // unreachable through every API path.
    await prisma.journalEntry.update({
      where: { id: existing.id },
      data: { deletedAt: new Date(), encryptedBody: "" },
    });
    return noContent(res);
  }),
);
