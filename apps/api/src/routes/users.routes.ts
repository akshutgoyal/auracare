import { Router } from "express";
import { prisma } from "@auracare/database";
import { updateProfileSchema, consentSchema, deleteAccountSchema, blockUserSchema } from "@auracare/validation";
import { validate } from "../middleware/validate.js";
import { authenticate, requireActive } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, noContent } from "../lib/http.js";
import { notFound, badRequest, unauthorized } from "../lib/errors.js";
import { recordAudit } from "../lib/auditLog.js";
import { verifyPassword, logoutAllDevices } from "../services/auth.service.js";
import { hashIdentifier } from "../lib/crypto.js";
import { deleteAvatar } from "../lib/media.js";

export const usersRouter: Router = Router();

usersRouter.use(authenticate);

usersRouter.get(
  "/me/profile",
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.user!.id },
      include: { profile: true, memberships: true },
    });
    const points = await prisma.auraPointsTransaction.aggregate({
      where: { userId: user.id },
      _sum: { amount: true },
    });
    return ok(res, {
      userId: user.id,
      displayName: user.profile!.displayName,
      bio: user.profile!.bio,
      avatarUrl: user.profile!.avatarUrl,
      ageBand: user.profile!.ageBand,
      pronouns: user.profile!.pronouns,
      interests: user.profile!.interests,
      pointsBalance: points._sum.amount ?? 0,
      membershipTier: user.memberships[0]?.tier ?? "free",
      createdAt: user.createdAt.toISOString(),
    });
  }),
);

usersRouter.patch(
  "/me/profile",
  requireActive,
  validate(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const profile = await prisma.userProfile.update({
      where: { userId: req.user!.id },
      data: {
        ...(req.body.displayName !== undefined && { displayName: req.body.displayName }),
        ...(req.body.bio !== undefined && { bio: req.body.bio }),
        ...(req.body.pronouns !== undefined && { pronouns: req.body.pronouns }),
        ...(req.body.interests !== undefined && { interests: req.body.interests }),
      },
    });
    await recordAudit({
      actorId: req.user!.id,
      action: "user.profile_updated",
      entityType: "UserProfile",
      entityId: profile.id,
      metadata: { fields: Object.keys(req.body) },
    });
    return ok(res, {
      userId: profile.userId,
      displayName: profile.displayName,
      bio: profile.bio,
      avatarUrl: profile.avatarUrl,
      ageBand: profile.ageBand,
      pronouns: profile.pronouns,
      interests: profile.interests,
    });
  }),
);

usersRouter.get(
  "/me/consents",
  asyncHandler(async (req, res) => {
    const consents = await prisma.consentRecord.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: "desc" },
    });
    return ok(
      res,
      consents.map((c) => ({
        id: c.id,
        kind: c.kind,
        granted: c.granted,
        documentVersion: c.documentVersion,
        createdAt: c.createdAt.toISOString(),
      })),
    );
  }),
);

usersRouter.post(
  "/me/consents",
  validate(consentSchema),
  asyncHandler(async (req, res) => {
    const consent = await prisma.consentRecord.create({
      data: {
        userId: req.user!.id,
        kind: req.body.kind,
        granted: req.body.granted,
        documentVersion: req.body.documentVersion,
        ipHash: hashIdentifier(req.ip),
      },
    });
    return ok(res, { id: consent.id, kind: consent.kind, granted: consent.granted });
  }),
);

usersRouter.get(
  "/me/notification-preferences",
  asyncHandler(async (req, res) => {
    const prefs = await prisma.notificationPreference.upsert({
      where: { userId: req.user!.id },
      update: {},
      create: { userId: req.user!.id },
    });
    return ok(res, prefs);
  }),
);

usersRouter.patch(
  "/me/notification-preferences",
  asyncHandler(async (req, res) => {
    const allowed = [
      "communityAnnouncements",
      "workshopAnnouncements",
      "appointmentReminders",
      "membershipUpdates",
      "platformUpdates",
    ] as const;
    const data: Record<string, boolean> = {};
    for (const key of allowed) {
      if (typeof req.body?.[key] === "boolean") data[key] = req.body[key];
    }
    const prefs = await prisma.notificationPreference.upsert({
      where: { userId: req.user!.id },
      update: data,
      create: { userId: req.user!.id, ...data },
    });
    return ok(res, prefs);
  }),
);

usersRouter.get(
  "/me/blocks",
  asyncHandler(async (req, res) => {
    const blocks = await prisma.userBlock.findMany({
      where: { blockerId: req.user!.id },
      include: { blocked: { include: { profile: true } } },
    });
    return ok(
      res,
      blocks.map((b) => ({
        userId: b.blockedId,
        displayName: b.blocked.profile?.displayName ?? "Member",
        blockedAt: b.createdAt.toISOString(),
      })),
    );
  }),
);

usersRouter.delete(
  "/me/blocks/:userId",
  asyncHandler(async (req, res) => {
    await prisma.userBlock.deleteMany({
      where: { blockerId: req.user!.id, blockedId: req.params.userId },
    });
    return noContent(res);
  }),
);

/**
 * Account deletion. Data is soft-deleted immediately (removing access and
 * content visibility) and hard-purged by the retention job. We keep a minimal
 * tombstone to honour moderation and legal obligations.
 */
usersRouter.delete(
  "/me",
  validate(deleteAccountSchema),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw unauthorized();
    const okPassword = await verifyPassword(req.body.password, user.passwordHash);
    if (!okPassword) {
      throw badRequest("Password is incorrect.", [{ field: "password", message: "Incorrect password" }]);
    }

    /*
     * A specialist's public listing is a separate row joined to the account by a
     * nullable `userId` that is `onDelete: SetNull`. Soft-deleting the user
     * therefore leaves the Specialist row untouched and still `verified`, so the
     * departed clinician keeps appearing in the directory as bookable — an
     * outward-facing profile for someone who asked to be removed. Their open
     * slots are withdrawn in the same transaction so no new booking can land.
     */
    const specialistProfile = await prisma.specialist.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });

    const now = new Date();

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          deletedAt: now,
          deletionRequestedAt: now,
          accountStatus: "deactivated",
          email: `deleted+${user.id}@auracare.invalid`,
          emailVerifyToken: null,
          emailVerifyExpires: null,
        },
      }),
      // A pending guardian link must die with the account, or a guardian could
      // approve an account that no longer exists.
      prisma.userProfile.updateMany({
        where: { userId: user.id },
        data: { guardianConsentToken: null, guardianConsentExpires: null },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      }),
      prisma.journalEntry.updateMany({
        where: { userId: user.id, deletedAt: null },
        data: { deletedAt: now },
      }),
      // Withdraw the specialist from public view and stop taking new sessions.
      ...(specialistProfile
        ? [
            prisma.specialist.update({
              where: { id: specialistProfile.id },
              data: { status: "suspended", suspendedAt: now },
            }),
            prisma.specialistAvailability.deleteMany({
              where: { specialistId: specialistProfile.id, isBooked: false },
            }),
          ]
        : []),
    ]);

    // The avatar lives in external object storage and is not covered by the
    // soft delete above, so it has to be destroyed explicitly. Leaving it would
    // keep a former member's photograph publicly reachable after deletion.
    await deleteAvatar(user.id);

    /*
     * Sessions that were already confirmed cannot silently vanish: the member
     * has arranged their week around one. They are cancelled so both sides see a
     * clear outcome, and the freed slot is released for rebooking.
     */
    if (specialistProfile) {
      const affected = await prisma.appointment.findMany({
        where: {
          specialistId: specialistProfile.id,
          status: { in: ["requested", "confirmed"] },
        },
        select: { id: true, userId: true, availabilityId: true },
      });

      if (affected.length > 0) {
        await prisma.$transaction([
          prisma.appointment.updateMany({
            where: { id: { in: affected.map((a) => a.id) } },
            data: { status: "cancelled_by_specialist" },
          }),
          prisma.specialistAvailability.updateMany({
            where: { id: { in: affected.map((a) => a.availabilityId) } },
            data: { isBooked: false },
          }),
          prisma.notification.createMany({
            data: affected.map((a) => ({
              userId: a.userId,
              type: "appointment_reminder" as const,
              title: "Your session was cancelled",
              body: "This specialist has closed their account, so your session will not take place. No charge was made — you can book with another specialist.",
            })),
          }),
        ]);
      }
    }

    await recordAudit({
      actorId: user.id,
      action: "user.deletion_requested",
      entityType: "User",
      entityId: user.id,
      metadata: { reason: req.body.reason ?? null, specialistProfile: Boolean(specialistProfile) },
      ipHash: hashIdentifier(req.ip),
    });

    return ok(res, {
      message: specialistProfile
        ? "Your account and specialist listing have been scheduled for deletion. Any upcoming sessions have been cancelled and the members affected have been notified."
        : "Your account has been scheduled for deletion. Your journals will be permanently erased within 30 days.",
    });
  }),
);

usersRouter.get(
  "/me/dashboard",
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const [membershipList, communityCount, posts, notifications, appointmentCount, points, nextAppointment] =
      await Promise.all([
        prisma.communityMembership.findMany({
          where: { userId },
          include: { community: true },
          take: 6,
          orderBy: { joinedAt: "desc" },
        }),
        prisma.communityMembership.count({ where: { userId } }),
        prisma.post.findMany({
          where: { authorId: userId, isRemoved: false },
          orderBy: { createdAt: "desc" },
          take: 5,
          select: { id: true, title: true, createdAt: true, communityId: true },
        }),
        prisma.notification.count({ where: { userId, isRead: false } }),
        prisma.appointment.count({
          where: { userId, status: { in: ["requested", "confirmed"] } },
        }),
        prisma.auraPointsTransaction.aggregate({ where: { userId }, _sum: { amount: true } }),
        prisma.appointment.findFirst({
          where: { userId, status: { in: ["requested", "confirmed"] } },
          include: { specialist: true },
          orderBy: { createdAt: "asc" },
        }),
      ]);

    const membership = await prisma.membership.findUnique({ where: { userId } });
    const recentCheckIn = await prisma.wellbeingCheckIn.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });

    return ok(res, {
      welcome: {
        displayName: req.user!.displayName,
        memberSince: req.user!.email ? undefined : undefined,
      },
      circles: membershipList.map((m) => ({
        id: m.community.id,
        name: m.community.name,
        slug: m.community.slug,
        category: m.community.category,
      })),
      circlesJoined: communityCount,
      auraCheck: {
        lastCheckInAt: recentCheckIn?.createdAt.toISOString() ?? null,
        lastMood: recentCheckIn?.moodScore ?? null,
        checkedInToday: recentCheckIn
          ? recentCheckIn.checkDate === new Date().toISOString().slice(0, 10)
          : false,
      },
      auraPoints: points._sum.amount ?? 0,
      membership: {
        tier: membership?.tier ?? "free",
        status: membership?.status ?? "active",
        currentPeriodEnd: membership?.currentPeriodEnd?.toISOString() ?? null,
        pricingLabel: "Pricing to be announced",
      },
      appointments: {
        upcomingCount: appointmentCount,
        next: nextAppointment
          ? {
              id: nextAppointment.id,
              specialistName: nextAppointment.specialist.displayName,
              status: nextAppointment.status,
            }
          : null,
      },
      recentPosts: posts.map((p) => ({
        id: p.id,
        title: p.title,
        createdAt: p.createdAt.toISOString(),
      })),
      unreadNotifications: notifications,
    });
  }),
);

usersRouter.get(
  "/:id/public",
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findFirst({
      where: { id: req.params.id, deletedAt: null },
      include: { profile: true },
    });
    if (!user || !user.profile) throw notFound("That member could not be found.");
    // Deliberately minimal public projection
    return ok(res, {
      id: user.id,
      displayName: user.profile.displayName,
      bio: user.profile.bio,
      avatarUrl: user.profile.avatarUrl,
      ageBand: user.profile.ageBand,
      memberSince: user.createdAt.toISOString(),
    });
  }),
);
