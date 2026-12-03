import { Router } from "express";
import { prisma } from "@auracare/database";
import {
  userSearchQuerySchema,
  updateUserStatusSchema,
  assignRoleSchema,
  membershipUpdateSchema,
} from "@auracare/validation";
import { authenticate, requireModerator } from "../middleware/auth.js";
import { validate, validateQuery } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, paginated } from "../lib/http.js";
import { badRequest, forbidden, notFound } from "../lib/errors.js";
import { seniorAdminOnly } from "./admin.helpers.js";
import { recordAudit } from "../lib/auditLog.js";
import { hashIdentifier } from "../lib/crypto.js";

export const adminRouter: Router = Router();

adminRouter.use(authenticate);

// ── Overview: computed from the database, never invented ────
adminRouter.get(
  "/stats",
  requireModerator,
  asyncHandler(async (_req, res) => {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 864e5);

    const [
      totalUsers,
      activeUsers,
      newUsers,
      minorUsers,
      totalCommunities,
      totalPosts,
      pendingReports,
      verifiedSpecialists,
      totalAppointments,
      upcomingAppointments,
      activePlus,
      settings,
      revenueAgg,
    ] = await Promise.all([
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.user.count({ where: { deletedAt: null, lastActiveAt: { gte: thirtyDaysAgo } } }),
      prisma.user.count({ where: { deletedAt: null, createdAt: { gte: thirtyDaysAgo } } }),
      prisma.userProfile.count({ where: { isMinor: true } }),
      prisma.community.count({ where: { isArchived: false } }),
      prisma.post.count({ where: { isRemoved: false } }),
      prisma.report.count({ where: { status: { in: ["pending", "under_review", "escalated"] } } }),
      prisma.specialist.count({ where: { status: "verified", isDemo: false } }),
      prisma.appointment.count(),
      prisma.appointment.count({ where: { status: { in: ["requested", "confirmed"] } } }),
      prisma.membership.count({ where: { tier: "plus", status: "active" } }),
      prisma.platformSetting.findUnique({ where: { key: "platform" } }),
      prisma.payment.aggregate({ where: { status: "paid" }, _sum: { amountInr: true } }),
    ]);

    const platformSetting = settings?.value as { isDemonstrationData?: boolean } | null;

    return ok(res, {
      totalUsers,
      activeUsersLast30d: activeUsers,
      newUsersLast30d: newUsers,
      minorUsers,
      totalCommunities,
      totalPosts,
      pendingReports,
      verifiedSpecialists,
      totalAppointments,
      upcomingAppointments,
      activePlusSubscriptions: activePlus,
      // Revenue is null when no payment provider has recorded any payment.
      revenueInr: revenueAgg._sum.amountInr ?? null,
      paymentsConnected: false,
      isDemonstrationData: platformSetting?.isDemonstrationData ?? false,
      generatedAt: new Date().toISOString(),
    });
  }),
);

adminRouter.get(
  "/analytics",
  requireModerator,
  asyncHandler(async (_req, res) => {
    const days = 30;
    const since = new Date(Date.now() - days * 864e5);

    const users = await prisma.user.findMany({
      where: { createdAt: { gte: since }, deletedAt: null },
      select: { createdAt: true },
    });
    const growthMap = new Map<string, number>();
    for (let i = 0; i < days; i++) {
      const d = new Date(Date.now() - (days - 1 - i) * 864e5).toISOString().slice(0, 10);
      growthMap.set(d, 0);
    }
    for (const u of users) {
      const key = u.createdAt.toISOString().slice(0, 10);
      if (growthMap.has(key)) growthMap.set(key, (growthMap.get(key) ?? 0) + 1);
    }

    const tiers = await prisma.membership.groupBy({ by: ["tier"], _count: { _all: true } });
    const communities = await prisma.community.findMany({
      where: { isArchived: false },
      include: { _count: { select: { posts: { where: { isRemoved: false } } } } },
    });
    const commentCounts = await prisma.comment.groupBy({
      by: ["postId"],
      where: { isRemoved: false },
      _count: { _all: true },
    });
    const postComm = await prisma.post.findMany({ select: { id: true, communityId: true } });
    const postToCommunity = new Map(postComm.map((p) => [p.id, p.communityId]));
    const commentsByCommunity = new Map<string, number>();
    for (const c of commentCounts) {
      const communityId = postToCommunity.get(c.postId);
      if (!communityId) continue;
      commentsByCommunity.set(communityId, (commentsByCommunity.get(communityId) ?? 0) + c._count._all);
    }

    const reportStatus = await prisma.report.groupBy({ by: ["status"], _count: { _all: true } });

    return ok(res, {
      userGrowth: [...growthMap.entries()].map(([date, value]) => ({ date, value })),
      memberships: tiers.map((t) => ({ tier: t.tier, count: t._count._all })),
      communityActivity: communities.map((c) => ({
        community: c.name,
        posts: c._count.posts,
        comments: commentsByCommunity.get(c.id) ?? 0,
      })),
      moderation: reportStatus.map((r) => ({ status: r.status, count: r._count._all })),
    });
  }),
);

// ── User management ─────────────────────────────────────────
adminRouter.get(
  "/users",
  requireModerator,
  asyncHandler(async (req, res) => {
    const query = validateQuery(userSearchQuerySchema, req.query);
    const where = {
      deletedAt: null,
      ...(query.role ? { role: query.role } : {}),
      ...(query.status ? { accountStatus: query.status } : {}),
      ...(query.tier ? { memberships: { some: { tier: query.tier } } } : {}),
      ...(query.q
        ? {
            OR: [
              { email: { contains: query.q, mode: "insensitive" as const } },
              { profile: { displayName: { contains: query.q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    };

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        include: { profile: true, memberships: true },
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);

    // Moderators see identity + status but never private journal data.
    return ok(
      res,
      paginated(
        users.map((u) => ({
          id: u.id,
          email: u.email,
          displayName: u.profile?.displayName ?? "—",
          role: u.role,
          accountStatus: u.accountStatus,
          ageBand: u.profile?.ageBand ?? "adult",
          isMinor: u.profile?.isMinor ?? false,
          emailVerified: Boolean(u.emailVerifiedAt),
          membershipTier: u.memberships[0]?.tier ?? "free",
          createdAt: u.createdAt.toISOString(),
          lastActiveAt: u.lastActiveAt?.toISOString() ?? null,
          deletionRequestedAt: u.deletionRequestedAt?.toISOString() ?? null,
        })),
        total,
        query.page,
        query.pageSize,
      ),
    );
  }),
);

adminRouter.patch(
  "/users/:id/status",
  requireModerator,
  validate(updateUserStatusSchema),
  asyncHandler(async (req, res) => {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) throw notFound();
    if (target.role === "super_admin") {
      throw forbidden("Super Admin accounts cannot be modified through this endpoint.");
    }
    // Moderators may restrict (not delete) and cannot grant new roles.
    if (req.user!.role === "moderator" && req.body.status === "deactivated") {
      throw forbidden("Only a Super Admin can deactivate accounts.");
    }
    const updated = await prisma.user.update({
      where: { id: target.id },
      data: { accountStatus: req.body.status },
    });
    await recordAudit({
      actorId: req.user!.id,
      action: "admin.user_status_changed",
      entityType: "User",
      entityId: target.id,
      metadata: { from: target.accountStatus, to: req.body.status, reason: req.body.reason },
      ipHash: hashIdentifier(req.ip),
    });
    return ok(res, { id: updated.id, accountStatus: updated.accountStatus });
  }),
);

adminRouter.post(
  "/users/:id/role",
  seniorAdminOnly,
  validate(assignRoleSchema),
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user!.id) {
      throw badRequest("You cannot change your own role.");
    }
    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data: { role: req.body.role },
    });
    await recordAudit({
      actorId: req.user!.id,
      action: "admin.role_assigned",
      entityType: "User",
      entityId: updated.id,
      metadata: { role: req.body.role },
    });
    return ok(res, { id: updated.id, role: updated.role });
  }),
);

adminRouter.get(
  "/deletion-requests",
  seniorAdminOnly,
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      where: { deletionRequestedAt: { not: null } },
      include: { profile: true },
      orderBy: { deletionRequestedAt: "desc" },
    });
    return ok(
      res,
      users.map((u) => ({
        id: u.id,
        email: u.email,
        displayName: u.profile?.displayName ?? "—",
        deletionRequestedAt: u.deletionRequestedAt?.toISOString() ?? null,
        deletedAt: u.deletedAt?.toISOString() ?? null,
      })),
    );
  }),
);

adminRouter.get(
  "/audit-logs",
  seniorAdminOnly,
  asyncHandler(async (_req, res) => {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { actor: { include: { profile: true } } },
    });
    return ok(
      res,
      logs.map((l) => ({
        id: l.id,
        actorName: l.actor?.profile?.displayName ?? (l.actorId ? "System" : "Anonymous"),
        action: l.action,
        entityType: l.entityType,
        entityId: l.entityId,
        metadata: l.metadata,
        createdAt: l.createdAt.toISOString(),
        hash: l.hash,
        prevHash: l.prevHash,
      })),
    );
  }),
);

// ── Membership admin ────────────────────────────────────────
adminRouter.get(
  "/memberships",
  seniorAdminOnly,
  asyncHandler(async (_req, res) => {
    const memberships = await prisma.membership.findMany({
      include: { user: { include: { profile: true } }, payments: true },
      orderBy: { updatedAt: "desc" },
      take: 200,
    });
    const totals = await prisma.payment.aggregate({ where: { status: "paid" }, _sum: { amountInr: true } });
    return ok(res, {
      memberships: memberships.map((m) => ({
        userId: m.userId,
        displayName: m.user.profile?.displayName ?? m.user.email,
        email: m.user.email,
        tier: m.tier,
        status: m.status,
        currentPeriodEnd: m.currentPeriodEnd?.toISOString() ?? null,
        cancelAtPeriodEnd: m.cancelAtPeriodEnd,
        startedAt: m.startedAt.toISOString(),
        paymentCount: m.payments.length,
      })),
      summary: {
        plus: memberships.filter((m) => m.tier === "plus").length,
        free: memberships.filter((m) => m.tier === "free").length,
        active: memberships.filter((m) => m.status === "active").length,
        canceling: memberships.filter((m) => m.cancelAtPeriodEnd).length,
        revenueInr: totals._sum.amountInr ?? null,
        pricingLabel: "Pricing to be announced",
        paymentsConnected: false,
      },
    });
  }),
);

adminRouter.patch(
  "/memberships/:userId",
  seniorAdminOnly,
  validate(membershipUpdateSchema.partial()),
  asyncHandler(async (req, res) => {
    const { tier, status, currentPeriodEnd } = req.body as {
      tier?: "free" | "plus";
      status?: "trialing" | "active" | "past_due" | "canceled" | "expired";
      currentPeriodEnd?: string;
    };
    const membership = await prisma.membership.update({
      where: { userId: req.params.userId },
      data: {
        ...(tier && { tier }),
        ...(status && { status }),
        ...(currentPeriodEnd !== undefined && {
          currentPeriodEnd: currentPeriodEnd ? new Date(currentPeriodEnd) : null,
        }),
      },
    });
    await recordAudit({
      actorId: req.user!.id,
      action: "admin.membership_updated",
      entityType: "Membership",
      entityId: membership.id,
      metadata: { tier: membership.tier, status: membership.status },
    });
    return ok(res, { userId: membership.userId, tier: membership.tier, status: membership.status });
  }),
);

// ── Community management helpers ────────────────────────────
adminRouter.get(
  "/communities",
  requireModerator,
  asyncHandler(async (_req, res) => {
    const communities = await prisma.community.findMany({
      include: {
        _count: { select: { memberships: true, posts: true, moderators: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return ok(
      res,
      communities.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        category: c.category,
        ageBands: c.ageBands,
        isArchived: c.isArchived,
        memberCount: c._count.memberships,
        postCount: c._count.posts,
        moderatorCount: c._count.moderators,
        guidelines: c.guidelines,
        createdAt: c.createdAt.toISOString(),
      })),
    );
  }),
);

adminRouter.get(
  "/audit-verify",
  seniorAdminOnly,
  asyncHandler(async (_req, res) => {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, hash: true, prevHash: true, createdAt: true },
    });
    const breaks: string[] = [];
    for (let i = 1; i < logs.length; i++) {
      if (logs[i]!.prevHash !== logs[i - 1]!.hash) breaks.push(logs[i]!.id);
    }
    return ok(res, { intact: breaks.length === 0, entries: logs.length, breaks });
  }),
);
