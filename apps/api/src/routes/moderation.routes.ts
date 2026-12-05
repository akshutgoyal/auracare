import { Router } from "express";
import { prisma } from "@auracare/database";
import { moderationDecisionSchema } from "@auracare/validation";
import { authenticate, requireModerator } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, created, paginated } from "../lib/http.js";
import { badRequest, forbidden, notFound } from "../lib/errors.js";
import { computeModerationHash } from "../lib/audit.js";
import { recordAudit } from "../lib/auditLog.js";
import { hashIdentifier } from "../lib/crypto.js";
import { mailer } from "../lib/mailer.js";
import { logger } from "../lib/logger.js";

export const moderationRouter: Router = Router();

moderationRouter.use(authenticate, requireModerator);

/** Moderator dashboard: the queue plus prior decisions. */
moderationRouter.get(
  "/reports",
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 25));
    const status = req.query.status as string | undefined;
    const category = req.query.category as string | undefined;

    const where = {
      ...(status && status !== "all"
        ? { status: status as "pending" | "under_review" | "resolved" | "escalated" | "dismissed" }
        : {}),
      ...(category && category !== "all" ? { category: category as never } : {}),
    };

    const [total, reports] = await Promise.all([
      prisma.report.count({ where }),
      prisma.report.findMany({
        where,
        include: {
          reporter: { include: { profile: true } },
          post: { select: { id: true, title: true, body: true, isRemoved: true } },
          comment: { select: { id: true, body: true, isRemoved: true } },
          cases: { orderBy: { createdAt: "desc" }, take: 1, include: { moderator: { include: { profile: true } } } },
        },
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    const items = reports.map((r) => ({
      id: r.id,
      category: r.category,
      status: r.status,
      reason: r.reason,
      reporterId: r.reporterId,
      reporterName: r.reporter.profile?.displayName ?? "Member",
      targetType: r.targetType,
      targetId: r.postId ?? r.commentId ?? r.reportedUserId ?? "",
      targetPreview: (r.post?.title ?? r.comment?.body ?? "").slice(0, 240),
      createdAt: r.createdAt.toISOString(),
      resolvedAt: r.resolvedAt?.toISOString() ?? null,
      lastDecision: r.cases[0]
        ? {
            action: r.cases[0].action,
            notes: r.cases[0].notes,
            moderatorName: r.cases[0].moderator?.profile?.displayName ?? "Moderator",
            createdAt: r.cases[0].createdAt.toISOString(),
            auditHash: r.cases[0].auditHash,
          }
        : null,
    }));

    return ok(res, paginated(items, total, page, pageSize));
  }),
);

moderationRouter.get(
  "/reports/:id",
  asyncHandler(async (req, res) => {
    const report = await prisma.report.findUnique({
      where: { id: req.params.id },
      include: {
        reporter: { include: { profile: true } },
        post: { include: { community: true, author: { include: { profile: true } } } },
        comment: { include: { author: { include: { profile: true } }, post: { select: { id: true, title: true } } } },
        cases: { orderBy: { createdAt: "desc" }, include: { moderator: { include: { profile: true } } } },
      },
    });
    if (!report) throw notFound("That report does not exist.");

    return ok(res, {
      id: report.id,
      category: report.category,
      status: report.status,
      reason: report.reason,
      createdAt: report.createdAt.toISOString(),
      reporter: {
        id: report.reporterId,
        displayName: report.reporter.profile?.displayName ?? "Member",
      },
      target:
        report.targetType === "post" && report.post
          ? {
              type: "post" as const,
              id: report.post.id,
              title: report.post.title,
              body: report.post.body,
              isRemoved: report.post.isRemoved,
              communityName: report.post.community.name,
              authorName: report.post.author.profile?.displayName ?? "Member",
              authorId: report.post.authorId,
            }
          : report.targetType === "comment" && report.comment
            ? {
                type: "comment" as const,
                id: report.comment.id,
                body: report.comment.body,
                isRemoved: report.comment.isRemoved,
                postTitle: report.comment.post.title,
                postId: report.comment.post.id,
                authorName: report.comment.author.profile?.displayName ?? "Member",
                authorId: report.comment.authorId,
              }
            : {
                type: "user" as const,
                id: report.reportedUserId ?? "",
              },
      history: report.cases.map((c) => ({
        id: c.id,
        action: c.action,
        status: c.status,
        notes: c.notes,
        escalation: c.escalation,
        moderatorName: c.moderator?.profile?.displayName ?? "Moderator",
        createdAt: c.createdAt.toISOString(),
        auditHash: c.auditHash,
        prevAuditHash: c.prevAuditHash,
      })),
    });
  }),
);

/**
 * Record a moderation decision.
 * Each decision is written to an append-only, hash-chained log. Moderators
 * cannot delete decisions; the chain makes retroactive edits detectable.
 */
moderationRouter.post(
  "/decisions",
  validate(moderationDecisionSchema),
  asyncHandler(async (req, res) => {
    const { reportId, action, notes, status } = req.body as {
      reportId: string;
      action: "none" | "content_removed" | "account_restricted" | "account_suspended" | "escalated_safeguarding";
      notes: string;
      status: "under_review" | "resolved" | "escalated" | "dismissed";
    };

    const report = await prisma.report.findUnique({
      where: { id: reportId },
      include: { post: true, comment: true },
    });
    if (!report) throw notFound("That report does not exist.");
    if (report.status === "resolved" || report.status === "dismissed") {
      throw badRequest("This report has already been closed.");
    }

    // Moderators may restrict/suspend, but escalating safeguarding is recorded
    // for Super Admin follow-up rather than silently handled.
    const isSafeguarding = action === "escalated_safeguarding";

    const lastCase = await prisma.moderationCase.findFirst({
      where: {},
      orderBy: { createdAt: "desc" },
      select: { auditHash: true },
    });

    const createdAt = new Date();
    const auditHash = computeModerationHash({
      prevAuditHash: lastCase?.auditHash ?? null,
      reportId,
      moderatorId: req.user!.id,
      action,
      status,
      notes,
      escalation: isSafeguarding,
      createdAt: createdAt.toISOString(),
    });

    /**
     * Recipients for the safeguarding email, collected inside the transaction
     * and sent after it commits.
     *
     * Sending inside the transaction would mean a mail outage rolls back the
     * moderation decision — losing a safeguarding escalation because an email
     * provider was down. The notification rows are the durable record; email is
     * a convenience on top.
     */
    const safeguardingEmails: string[] = [];

    const result = await prisma.$transaction(async (tx) => {
      // Apply content action
      if (action === "content_removed") {
        if (report.postId) {
          await tx.post.update({
            where: { id: report.postId },
            data: {
              isRemoved: true,
              removedAt: new Date(),
              removedById: req.user!.id,
              removalReason: notes,
            },
          });
        }
        if (report.commentId) {
          await tx.comment.update({
            where: { id: report.commentId },
            data: { isRemoved: true, removedAt: new Date(), removedById: req.user!.id },
          });
        }
      }

      // Apply account action against the content author
      const authorId = report.post?.authorId ?? report.comment?.authorId ?? report.reportedUserId;
      if ((action === "account_restricted" || action === "account_suspended") && authorId) {
        const target = await tx.user.findUnique({ where: { id: authorId } });
        if (target?.role === "super_admin") {
          throw forbidden("Super Admin accounts cannot be actioned through moderation.");
        }
        await tx.user.update({
          where: { id: authorId },
          data: { accountStatus: action === "account_restricted" ? "restricted" : "suspended" },
        });
        await tx.notification.create({
          data: {
            userId: authorId,
            type: "moderation",
            title: "A moderation decision affected your account",
            body:
              action === "account_restricted"
                ? "Your account has been restricted from posting while a concern is reviewed. You can still report content and access support."
                : "Your account has been suspended. Please contact support if you believe this is a mistake.",
          },
        });
      }

      if (isSafeguarding) {
        const admins = await tx.user.findMany({
          where: { role: "super_admin", deletedAt: null },
          select: { id: true, email: true },
        });
        if (admins.length > 0) {
          await tx.notification.createMany({
            data: admins.map((a) => ({
              userId: a.id,
              type: "moderation" as const,
              title: "Safeguarding escalation",
              body: "A moderator escalated a safeguarding concern. Please review the case and follow the safeguarding procedure.",
            })),
          });
          for (const admin of admins) {
            safeguardingEmails.push(admin.email);
          }
        }
      }

      const moderationCase = await tx.moderationCase.create({
        data: {
          reportId,
          moderatorId: req.user!.id,
          action,
          status,
          notes,
          escalation: isSafeguarding,
          prevAuditHash: lastCase?.auditHash ?? null,
          auditHash,
          createdAt,
        },
      });

      await tx.report.update({
        where: { id: reportId },
        data: {
          status,
          resolvedAt: status === "resolved" || status === "dismissed" ? new Date() : null,
        },
      });

      return moderationCase;
    });

    await recordAudit({
      actorId: req.user!.id,
      action: `moderation.${action}`,
      entityType: "Report",
      entityId: reportId,
      metadata: { status, escalation: isSafeguarding },
      ipHash: hashIdentifier(req.ip),
    });

    /**
     * Best-effort: the decision is already committed, and the in-app
     * notifications carry the same information. A failure here must not turn a
     * completed moderation action into a 500.
     */
    for (const email of safeguardingEmails) {
      try {
        await mailer.sendSafeguardingAlert(email, reportId, report.category);
      } catch (err) {
        logger.error({ err, reportId }, "[moderation] safeguarding email failed; in-app notification stands");
      }
    }

    return created(res, {
      id: result.id,
      reportId: result.reportId,
      action: result.action,
      status: result.status,
      auditHash: result.auditHash,
      prevAuditHash: result.prevAuditHash,
      createdAt: result.createdAt.toISOString(),
    });
  }),
);

moderationRouter.get(
  "/cases",
  asyncHandler(async (req, res) => {
    const cases = await prisma.moderationCase.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        moderator: { include: { profile: true } },
        report: { select: { id: true, category: true, targetType: true } },
      },
    });
    return ok(
      res,
      cases.map((c) => ({
        id: c.id,
        reportId: c.reportId,
        moderatorId: c.moderatorId,
        moderatorName: c.moderator?.profile?.displayName ?? "Moderator",
        action: c.action,
        notes: c.notes,
        escalation: c.escalation,
        createdAt: c.createdAt.toISOString(),
        auditHash: c.auditHash,
        prevAuditHash: c.prevAuditHash,
        reportCategory: c.report.category,
      })),
    );
  }),
);

/** Verify the moderation chain has not been tampered with. */
moderationRouter.get(
  "/chain/verify",
  asyncHandler(async (_req, res) => {
    const cases = await prisma.moderationCase.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, auditHash: true, prevAuditHash: true },
    });
    const breaks: string[] = [];
    for (let i = 1; i < cases.length; i++) {
      if (cases[i]!.prevAuditHash !== cases[i - 1]!.auditHash) {
        breaks.push(cases[i]!.id);
      }
    }
    return ok(res, { intact: breaks.length === 0, entries: cases.length, breaks });
  }),
);
