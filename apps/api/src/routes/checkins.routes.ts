import { Router } from "express";
import { prisma } from "@auracare/database";
import { createCheckInSchema, checkInHistoryQuery } from "@auracare/validation";
import { authenticate, requireActive } from "../middleware/auth.js";
import { validate, validateQuery } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, created, paginated } from "../lib/http.js";
import { conflict } from "../lib/errors.js";
import { checkDateLocal } from "../lib/age.js";

export const checkinsRouter: Router = Router();

checkinsRouter.use(authenticate);

/**
 * AuraCheck is a private reflection tool. It is explicitly NOT a clinical
 * assessment: we never compute a "wellbeing score" or infer a diagnosis.
 */
checkinsRouter.post(
  "/",
  requireActive,
  validate(createCheckInSchema),
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const { kind, moodScore, energyScore, sleepQuality, reflection, answers } = req.body;
    const checkDate = checkDateLocal();

    const existing = await prisma.wellbeingCheckIn.findUnique({
      where: { userId_kind_checkDate: { userId, kind, checkDate } },
    });
    if (existing) {
      throw conflict("You've already completed this check-in today.");
    }

    const prompt =
      await prisma.reflectionPrompt.findFirst({
        where: { kind, isActive: true },
        orderBy: { order: "asc" },
      });

    const checkIn = await prisma.wellbeingCheckIn.create({
      data: {
        userId,
        kind,
        checkDate,
        moodScore,
        energyScore,
        sleepQuality,
        reflection,
        answers: answers ?? undefined,
        promptId: prompt?.id,
      },
    });

    return created(res, {
      id: checkIn.id,
      kind: checkIn.kind,
      moodScore: checkIn.moodScore,
      energyScore: checkIn.energyScore,
      sleepQuality: checkIn.sleepQuality,
      reflection: checkIn.reflection,
      answers: checkIn.answers as Record<string, string> | null,
      createdAt: checkIn.createdAt.toISOString(),
    });
  }),
);

checkinsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = validateQuery(checkInHistoryQuery, req.query);
    const where = {
      userId: req.user!.id,
      ...(query.kind ? { kind: query.kind } : {}),
    };
    const [total, rows] = await Promise.all([
      prisma.wellbeingCheckIn.count({ where }),
      prisma.wellbeingCheckIn.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    return ok(
      res,
      paginated(
        rows.map((c) => ({
          id: c.id,
          kind: c.kind,
          moodScore: c.moodScore,
          energyScore: c.energyScore,
          sleepQuality: c.sleepQuality,
          reflection: c.reflection,
          answers: c.answers as Record<string, string> | null,
          createdAt: c.createdAt.toISOString(),
        })),
        total,
        query.page,
        query.pageSize,
      ),
    );
  }),
);

checkinsRouter.get(
  "/today",
  asyncHandler(async (req, res) => {
    const checkDate = checkDateLocal();
    const [daily, weekly] = await Promise.all([
      prisma.wellbeingCheckIn.findUnique({
        where: { userId_kind_checkDate: { userId: req.user!.id, kind: "daily", checkDate } },
      }),
      prisma.wellbeingCheckIn.findFirst({
        where: { userId: req.user!.id, kind: "weekly" },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    return ok(res, {
      dailyCompleted: Boolean(daily),
      weeklyLastCompletedAt: weekly?.createdAt.toISOString() ?? null,
      weeklyDue: !weekly || Date.now() - weekly.createdAt.getTime() > 7 * 864e5,
    });
  }),
);

checkinsRouter.get(
  "/prompts",
  asyncHandler(async (req, res) => {
    const kind = req.query.kind === "weekly" ? "weekly" : "daily";
    const prompts = await prisma.reflectionPrompt.findMany({
      where: { kind, isActive: true },
      orderBy: { order: "asc" },
    });
    return ok(
      res,
      prompts.map((p) => ({ id: p.id, kind: p.kind, question: p.question, order: p.order })),
    );
  }),
);

/**
 * Trend data for the Reflection history chart. Returns the user's own mood
 * observations labelled as self-reported, not as a clinical measure.
 */
checkinsRouter.get(
  "/trend",
  asyncHandler(async (req, res) => {
    const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));
    const since = new Date(Date.now() - days * 864e5);
    const rows = await prisma.wellbeingCheckIn.findMany({
      where: { userId: req.user!.id, kind: "daily", createdAt: { gte: since } },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true, checkDate: true, moodScore: true, energyScore: true, sleepQuality: true },
    });
    return ok(res, {
      disclaimer:
        "These are your own self-reported reflections. They are not a medical assessment or diagnosis.",
      points: rows.map((r) => ({
        date: r.checkDate,
        mood: r.moodScore,
        energy: r.energyScore,
        sleep: r.sleepQuality,
      })),
    });
  }),
);
