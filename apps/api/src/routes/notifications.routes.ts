import { Router } from "express";
import { prisma } from "@auracare/database";
import { notificationBroadcastSchema } from "@auracare/validation";
import { authenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, created, paginated, noContent } from "../lib/http.js";
import { notFound } from "../lib/errors.js";
import { seniorAdminOnly } from "./admin.helpers.js";
import { recordAudit } from "../lib/auditLog.js";

export const notificationsRouter: Router = Router();

notificationsRouter.use(authenticate);

notificationsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 20));

    const [total, rows] = await Promise.all([
      prisma.notification.count({ where: { userId: req.user!.id } }),
      prisma.notification.findMany({
        where: { userId: req.user!.id },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return ok(
      res,
      paginated(
        rows.map((n) => ({
          id: n.id,
          type: n.type,
          title: n.title,
          body: n.body,
          isRead: n.isRead,
          createdAt: n.createdAt.toISOString(),
        })),
        total,
        page,
        pageSize,
      ),
    );
  }),
);

notificationsRouter.post(
  "/:id/read",
  asyncHandler(async (req, res) => {
    const notification = await prisma.notification.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });
    if (!notification) throw notFound();
    await prisma.notification.update({
      where: { id: notification.id },
      data: { isRead: true, readAt: new Date() },
    });
    return ok(res, { read: true });
  }),
);

notificationsRouter.post(
  "/read-all",
  asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({
      where: { userId: req.user!.id, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return ok(res, { read: true });
  }),
);

notificationsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await prisma.notification.deleteMany({
      where: { id: req.params.id, userId: req.user!.id },
    });
    return noContent(res);
  }),
);

/**
 * Admin broadcast. Respects each member's notification preferences so no one
 * receives categories they have opted out of.
 */
notificationsRouter.post(
  "/broadcast",
  seniorAdminOnly,
  validate(notificationBroadcastSchema),
  asyncHandler(async (req, res) => {
    const { type, title, body, audience } = req.body as {
      type: "community_announcement" | "workshop_announcement" | "platform_update" | "membership";
      title: string;
      body: string;
      audience: "all" | "plus" | "free" | "moderators" | "specialists";
    };

    let userIds: string[] = [];

    if (audience === "moderators") {
      const users = await prisma.user.findMany({
        where: { role: { in: ["moderator", "super_admin"] }, deletedAt: null },
        select: { id: true },
      });
      userIds = users.map((u) => u.id);
    } else if (audience === "specialists") {
      const users = await prisma.user.findMany({
        where: { role: "specialist", deletedAt: null },
        select: { id: true },
      });
      userIds = users.map((u) => u.id);
    } else {
      const memberships = await prisma.membership.findMany({
        where: audience === "plus" ? { tier: "plus" } : audience === "free" ? { tier: "free" } : {},
        select: { userId: true },
      });
      userIds = memberships.map((m) => m.userId);
    }

    // Preference filtering
    const prefField =
      type === "community_announcement"
        ? "communityAnnouncements"
        : type === "workshop_announcement"
          ? "workshopAnnouncements"
          : type === "membership"
            ? "membershipUpdates"
            : "platformUpdates";

    const eligible = await prisma.user.findMany({
      where: {
        id: { in: userIds },
        deletedAt: null,
        OR: [{ notificationPref: { is: null } }, { notificationPref: { is: { [prefField]: true } } }],
      },
      select: { id: true },
    });

    if (eligible.length > 0) {
      await prisma.notification.createMany({
        data: eligible.map((u) => ({ userId: u.id, type, title, body })),
      });
    }

    await recordAudit({
      actorId: req.user!.id,
      action: "notification.broadcast",
      entityType: "Notification",
      metadata: { type, audience, delivered: eligible.length },
    });

    return created(res, { delivered: eligible.length, audience });
  }),
);
