import { Router } from "express";
import { prisma } from "@auracare/database";
import { createReportSchema } from "@auracare/validation";
import type { ReportCategory } from "@auracare/shared-types";
import { authenticate, requireActive } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, created } from "../lib/http.js";
import { badRequest, conflict } from "../lib/errors.js";
import { recordAudit } from "../lib/auditLog.js";
import { canAccessCommunity } from "../lib/age.js";
import { reportLimiter } from "../middleware/rateLimit.js";

export const reportsRouter: Router = Router();

reportsRouter.use(authenticate);

reportsRouter.post(
  "/",
  reportLimiter,
  requireActive,
  validate(createReportSchema),
  asyncHandler(async (req, res) => {
    const { targetType, targetId, category, reason } = req.body as {
      targetType: "post" | "comment" | "user";
      targetId: string;
      category: ReportCategory;
      reason: string;
    };

    if (targetType === "user" && targetId === req.user!.id) {
      throw badRequest("You cannot report yourself.");
    }

    if (targetType === "post") {
      const post = await prisma.post.findUnique({
        where: { id: targetId },
        include: { community: { select: { ageBands: true } } },
      });
      // Age gate first: a minor must not be able to confirm that adult post
      // IDs exist, nor report content they are not permitted to see.
      if (!post || !canAccessCommunity(req.user!.ageBand, post.community.ageBands)) {
        throw badRequest("That post is no longer available.");
      }
      if (post.isRemoved) throw badRequest("That post is no longer available.");
      if (post.authorId === req.user!.id) throw badRequest("You cannot report your own post.");
    }
    if (targetType === "comment") {
      const comment = await prisma.comment.findUnique({
        where: { id: targetId },
        include: { post: { include: { community: { select: { ageBands: true } } } } },
      });
      if (!comment || !canAccessCommunity(req.user!.ageBand, comment.post.community.ageBands)) {
        throw badRequest("That comment is no longer available.");
      }
      if (comment.isRemoved) throw badRequest("That comment is no longer available.");
      if (comment.authorId === req.user!.id) throw badRequest("You cannot report your own comment.");
    }
    if (targetType === "user") {
      const target = await prisma.user.findFirst({ where: { id: targetId, deletedAt: null } });
      if (!target) throw badRequest("That member is no longer available.");
    }

    // Prevent duplicate open reports on the same target by the same reporter
    const duplicate = await prisma.report.findFirst({
      where: {
        reporterId: req.user!.id,
        status: { in: ["pending", "under_review"] },
        OR: [
          ...(targetType === "post" ? [{ postId: targetId }] : []),
          ...(targetType === "comment" ? [{ commentId: targetId }] : []),
          ...(targetType === "user" ? [{ reportedUserId: targetId }] : []),
        ],
      },
    });
    if (duplicate) {
      throw conflict("You've already reported this. Our team is reviewing it.");
    }

    const report = await prisma.report.create({
      data: {
        reporterId: req.user!.id,
        targetType,
        postId: targetType === "post" ? targetId : targetType === "comment" ? (await prisma.comment.findUniqueOrThrow({ where: { id: targetId } })).postId : null,
        commentId: targetType === "comment" ? targetId : null,
        reportedUserId: targetType === "user" ? targetId : null,
        category,
        reason,
        // Safeguarding reports skip the queue and are flagged for immediate review
        status: category === "self_harm_concern" ? "escalated" : "pending",
      },
    });

    await recordAudit({
      actorId: req.user!.id,
      action: "report.create",
      entityType: "Report",
      entityId: report.id,
      metadata: { targetType, category, escalated: category === "self_harm_concern" },
    });

    // Safeguarding alerts go to the moderation channel, never to the reporter
    if (category === "self_harm_concern") {
      const moderators = await prisma.user.findMany({
        where: { role: { in: ["moderator", "super_admin"] }, deletedAt: null },
        select: { id: true },
      });
      if (moderators.length > 0) {
        await prisma.notification.createMany({
          data: moderators.map((m) => ({
            userId: m.id,
            type: "moderation" as const,
            title: "Safeguarding report needs review",
            body: "A self-harm concern was reported and escalated. Please review promptly.",
          })),
        });
      }
    }

    return created(res, {
      id: report.id,
      status: report.status,
      message:
        "Thank you for reporting this. Our moderation team will review it. If someone is in immediate danger, please contact local emergency services.",
    });
  }),
);

reportsRouter.get(
  "/mine",
  asyncHandler(async (req, res) => {
    const reports = await prisma.report.findMany({
      where: { reporterId: req.user!.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return ok(
      res,
      reports.map((r) => ({
        id: r.id,
        category: r.category,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
        resolvedAt: r.resolvedAt?.toISOString() ?? null,
      })),
    );
  }),
);
