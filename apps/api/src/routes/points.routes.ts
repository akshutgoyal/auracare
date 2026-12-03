import { Router } from "express";
import { prisma } from "@auracare/database";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/error.js";
import { ok } from "../lib/http.js";

export const pointsRouter: Router = Router();

pointsRouter.use(authenticate);

/**
 * AuraPoints rewards positive participation only. Sensitive disclosures,
 * journal activity and raw usage volume are never inputs to this system.
 */
pointsRouter.get(
  "/me",
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const [aggregate, badges, recent] = await Promise.all([
      prisma.auraPointsTransaction.aggregate({ where: { userId }, _sum: { amount: true } }),
      prisma.userBadge.findMany({
        where: { userId },
        include: { badge: true },
        orderBy: { awardedAt: "desc" },
      }),
      prisma.auraPointsTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

    const lifetimeEarned = await prisma.auraPointsTransaction.aggregate({
      where: { userId, amount: { gt: 0 } },
      _sum: { amount: true },
    });

    return ok(res, {
      balance: aggregate._sum.amount ?? 0,
      lifetimeEarned: lifetimeEarned._sum.amount ?? 0,
      badges: badges.map((b) => ({
        id: b.badge.id,
        slug: b.badge.slug,
        name: b.badge.name,
        description: b.badge.description,
        icon: b.badge.icon,
        reason: b.badge.reason,
        awardedAt: b.awardedAt.toISOString(),
      })),
      recent: recent.map((t) => ({
        id: t.id,
        amount: t.amount,
        reason: t.reason,
        note: t.note,
        createdAt: t.createdAt.toISOString(),
      })),
      policy: {
        note: "AuraPoints recognise kindness, constructive contributions and community appreciation. They are never awarded for personal disclosure, journaling or heavy usage.",
      },
    });
  }),
);

pointsRouter.get(
  "/badges",
  asyncHandler(async (_req, res) => {
    const badges = await prisma.badge.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });
    return ok(
      res,
      badges.map((b) => ({
        id: b.id,
        slug: b.slug,
        name: b.name,
        description: b.description,
        icon: b.icon,
        reason: b.reason,
        threshold: b.threshold,
      })),
    );
  }),
);

pointsRouter.get(
  "/leaderboard",
  asyncHandler(async (_req, res) => {
    // Aggregate totals only — no disclosure of what anyone wrote.
    const totals = await prisma.auraPointsTransaction.groupBy({
      by: ["userId"],
      _sum: { amount: true },
      orderBy: { _sum: { amount: "desc" } },
      take: 10,
    });
    const users = await prisma.userProfile.findMany({
      where: { userId: { in: totals.map((t) => t.userId) } },
      select: { userId: true, displayName: true, avatarUrl: true },
    });
    const byId = new Map(users.map((u) => [u.userId, u]));
    return ok(
      res,
      totals
        .filter((t) => byId.has(t.userId))
        .map((t) => ({
          userId: t.userId,
          displayName: byId.get(t.userId)!.displayName,
          avatarUrl: byId.get(t.userId)!.avatarUrl,
          points: t._sum.amount ?? 0,
        })),
    );
  }),
);
