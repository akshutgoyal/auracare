import { Router } from "express";
import { prisma } from "@auracare/database";
import {
  specialistQuerySchema,
  specialistApplicationSchema,
  availabilitySchema,
  verifySpecialistSchema,
} from "@auracare/validation";
import { authenticate, optionalAuth, requireSpecialist } from "../middleware/auth.js";
import { validate, validateQuery } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, created, paginated } from "../lib/http.js";
import { badRequest, forbidden, notFound } from "../lib/errors.js";
import { recordAudit } from "../lib/auditLog.js";
import { env } from "../config/env.js";
import { seniorAdminOnly } from "./admin.helpers.js";

export const specialistsRouter: Router = Router();

/**
 * A linked account that has been deleted must remove the specialist from public
 * view.
 *
 * `Specialist.userId` is nullable and `onDelete: SetNull`, so a specialist row can
 * outlive its account. Anything that lists or books specialists therefore has to
 * check the account is still live, not just the row's own `status` — otherwise a
 * clinician who asked to be removed stays visibly bookable.
 *
 * A row with no linked account at all is a seeded demo profile and is kept:
 * `isDemo` already stops it from being booked.
 */
const liveAccount = {
  OR: [{ userId: null }, { user: { deletedAt: null } }],
};

/**
 * Whether any verified, non-demo specialist currently has an open future slot.
 *
 * This replaces a literal `false` that was returned by two endpoints. The booking
 * endpoint worked the whole time, so the flag was not describing reality — it just
 * left the website's button permanently disabled. Deriving it means there is no
 * separate switch to forget to flip.
 */
async function hasBookableSessions(): Promise<boolean> {
  const slot = await prisma.specialistAvailability.findFirst({
    where: {
      isBooked: false,
      startsAt: { gt: new Date() },
      specialist: { status: "verified", isDemo: false, ...liveAccount },
    },
    select: { id: true },
  });
  return slot !== null;
}

/**
 * The notice shown to members. "Open" and "coming soon" are genuinely different
 * states, and the page previously claimed the latter unconditionally.
 */
function bookingMessage(enabled: boolean, hasVerified: boolean): string {
  if (enabled) {
    return "Booking is open. Sessions are included with AuraPlus, and you can message your specialist before and after the session.";
  }
  if (hasVerified) {
    return "Our specialists are verified but have not published open times yet. Check back shortly.";
  }
  return "Specialist sessions are not open yet. Profiles shown here are demonstration examples until credential-verified professionals are onboarded.";
}

function publicSpecialist(s: {
  id: string;
  userId: string | null;
  displayName: string;
  headline: string;
  expertise: string[];
  languages: string[];
  yearsExperience: number | null;
  sessionFeeInr: number | null;
  status: string;
  isDemo: boolean;
  avatarUrl: string | null;
}) {
  return {
    id: s.id,
    userId: s.userId,
    displayName: s.displayName,
    headline: s.headline,
    expertise: s.expertise,
    languages: s.languages,
    yearsExperience: s.yearsExperience,
    sessionFeeInr: s.sessionFeeInr,
    status: s.status,
    isDemo: s.isDemo,
    avatarUrl: s.avatarUrl,
    nextAvailableAt: null as string | null,
  };
}

// Public directory: demonstration profiles are visible but clearly labelled.
specialistsRouter.get(
  "/",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const query = validateQuery(specialistQuerySchema, req.query);
    /*
     * `liveAccount` is itself an `OR`, so it cannot be spread alongside the search
     * `OR` below — the later key would win and silently drop the other filter.
     * They are joined with `AND` so both always apply.
     */
    const where = {
      status: { in: ["demo", "verified"] as ("demo" | "verified")[] },
      AND: [
        liveAccount,
        ...(query.expertise ? [{ expertise: { has: query.expertise } }] : []),
        ...(query.q
          ? [
              {
                OR: [
                  { displayName: { contains: query.q, mode: "insensitive" as const } },
                  { headline: { contains: query.q, mode: "insensitive" as const } },
                ],
              },
            ]
          : []),
      ],
    };

    const [total, rows, enabled, verifiedCount] = await Promise.all([
      prisma.specialist.count({ where }),
      prisma.specialist.findMany({
        where,
        orderBy: [{ isDemo: "asc" }, { displayName: "asc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      hasBookableSessions(),
      prisma.specialist.count({ where: { status: "verified", isDemo: false, ...liveAccount } }),
    ]);

    const now = new Date();
    const withAvailability = await Promise.all(
      rows.map(async (s) => {
        const next = await prisma.specialistAvailability.findFirst({
          where: { specialistId: s.id, isBooked: false, startsAt: { gt: now } },
          orderBy: { startsAt: "asc" },
        });
        return { ...publicSpecialist(s), nextAvailableAt: next?.startsAt.toISOString() ?? null };
      }),
    );

    return ok(res, {
      ...paginated(withAvailability, total, query.page, query.pageSize),
      bookingNotice: bookingMessage(enabled, verifiedCount > 0),
      bookingsEnabled: enabled,
    });
  }),
);

// ── Specialist self-service ─────────────────────────────────
specialistsRouter.get(
  "/me/profile",
  authenticate,
  requireSpecialist,
  asyncHandler(async (req, res) => {
    const specialist = await prisma.specialist.findUnique({
      where: { userId: req.user!.id },
      include: { credentials: true, availability: { orderBy: { startsAt: "asc" } } },
    });
    if (!specialist) throw notFound("No specialist profile is linked to this account.");
    return ok(res, {
      id: specialist.id,
      displayName: specialist.displayName,
      headline: specialist.headline,
      bio: specialist.bio,
      expertise: specialist.expertise,
      languages: specialist.languages,
      yearsExperience: specialist.yearsExperience,
      sessionFeeInr: specialist.sessionFeeInr,
      status: specialist.status,
      isDemo: specialist.isDemo,
      credentials: specialist.credentials.map((c) => ({
        id: c.id,
        title: c.title,
        institution: c.institution,
        year: c.year,
        verificationStatus: c.verificationStatus,
      })),
      availability: specialist.availability.map((a) => ({
        id: a.id,
        startsAt: a.startsAt.toISOString(),
        endsAt: a.endsAt.toISOString(),
        isBooked: a.isBooked,
        mode: a.mode,
      })),
    });
  }),
);

specialistsRouter.patch(
  "/me/profile",
  authenticate,
  requireSpecialist,
  validate(specialistApplicationSchema.partial()),
  asyncHandler(async (req, res) => {
    const specialist = await prisma.specialist.findUnique({ where: { userId: req.user!.id } });
    if (!specialist) throw notFound("No specialist profile is linked to this account.");
    const updated = await prisma.specialist.update({
      where: { id: specialist.id },
      data: {
        ...(req.body.headline !== undefined && { headline: req.body.headline }),
        ...(req.body.bio !== undefined && { bio: req.body.bio }),
        ...(req.body.expertise !== undefined && { expertise: req.body.expertise }),
        ...(req.body.languages !== undefined && { languages: req.body.languages }),
        ...(req.body.yearsExperience !== undefined && { yearsExperience: req.body.yearsExperience }),
        ...(req.body.sessionFeeInr !== undefined && { sessionFeeInr: req.body.sessionFeeInr }),
      },
    });
    await recordAudit({
      actorId: req.user!.id,
      action: "specialist.profile_updated",
      entityType: "Specialist",
      entityId: updated.id,
    });
    return ok(res, { updated: true, id: updated.id });
  }),
);

specialistsRouter.post(
  "/me/availability",
  authenticate,
  requireSpecialist,
  validate(availabilitySchema),
  asyncHandler(async (req, res) => {
    const specialist = await prisma.specialist.findUnique({ where: { userId: req.user!.id } });
    if (!specialist) throw notFound("No specialist profile is linked to this account.");

    const startsAt = new Date(req.body.startsAt);
    const endsAt = new Date(req.body.endsAt);
    if (endsAt <= startsAt) throw badRequest("The end time must be after the start time.");
    if (startsAt < new Date()) throw badRequest("Availability must be in the future.");

    const overlap = await prisma.specialistAvailability.findFirst({
      where: {
        specialistId: specialist.id,
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
    });
    if (overlap) throw badRequest("That slot overlaps with existing availability.");

    const slot = await prisma.specialistAvailability.create({
      data: {
        specialistId: specialist.id,
        startsAt,
        endsAt,
        mode: req.body.mode,
      },
    });
    return created(res, {
      id: slot.id,
      startsAt: slot.startsAt.toISOString(),
      endsAt: slot.endsAt.toISOString(),
      mode: slot.mode,
      isBooked: slot.isBooked,
    });
  }),
);

specialistsRouter.delete(
  "/me/availability/:id",
  authenticate,
  requireSpecialist,
  asyncHandler(async (req, res) => {
    const specialist = await prisma.specialist.findUnique({ where: { userId: req.user!.id } });
    if (!specialist) throw notFound("No specialist profile is linked to this account.");
    const slot = await prisma.specialistAvailability.findFirst({
      where: { id: req.params.id, specialistId: specialist.id },
    });
    if (!slot) throw notFound();
    if (slot.isBooked) throw badRequest("This slot has a confirmed booking and cannot be removed.");
    await prisma.specialistAvailability.delete({ where: { id: slot.id } });
    return ok(res, { deleted: true });
  }),
);

// ── Admin: applications & verification ──────────────────────
specialistsRouter.get(
  "/admin/applications",
  seniorAdminOnly,
  asyncHandler(async (_req, res) => {
    const applications = await prisma.specialist.findMany({
      where: { status: { in: ["pending_review", "demo", "verified", "rejected", "suspended"] } },
      include: {
        credentials: true,
        user: { include: { profile: true } },
        _count: { select: { appointments: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return ok(
      res,
      applications.map((s) => ({
        id: s.id,
        displayName: s.displayName,
        headline: s.headline,
        status: s.status,
        isDemo: s.isDemo,
        email: s.user?.email ?? null,
        yearsExperience: s.yearsExperience,
        sessionFeeInr: s.sessionFeeInr,
        expertise: s.expertise,
        appointments: s._count.appointments,
        credentials: s.credentials.map((c) => ({
          id: c.id,
          title: c.title,
          institution: c.institution,
          year: c.year,
          verificationStatus: c.verificationStatus,
        })),
        createdAt: s.createdAt.toISOString(),
      })),
    );
  }),
);

specialistsRouter.post(
  "/admin/:id/verify",
  seniorAdminOnly,
  validate(verifySpecialistSchema),
  asyncHandler(async (req, res) => {
    const specialist = await prisma.specialist.findUnique({ where: { id: req.params.id } });
    if (!specialist) throw notFound();
    if (specialist.isDemo) {
      throw forbidden(
        "Demonstration profiles cannot be verified. Create a real specialist record with submitted credentials first.",
      );
    }
    const { decision, notes } = req.body as { decision: "approved" | "rejected"; notes?: string };
    const updated = await prisma.specialist.update({
      where: { id: specialist.id },
      data:
        decision === "approved"
          ? { status: "verified", verifiedAt: new Date() }
          : { status: "rejected" },
    });
    await recordAudit({
      actorId: req.user!.id,
      action: `specialist.${decision}`,
      entityType: "Specialist",
      entityId: updated.id,
      metadata: { notes: notes ?? null },
    });
    return ok(res, { id: updated.id, status: updated.status });
  }),
);

specialistsRouter.post(
  "/admin/:id/suspend",
  seniorAdminOnly,
  asyncHandler(async (req, res) => {
    const updated = await prisma.specialist.update({
      where: { id: req.params.id },
      data: { status: "suspended", suspendedAt: new Date() },
    });
    await recordAudit({
      actorId: req.user!.id,
      action: "specialist.suspend",
      entityType: "Specialist",
      entityId: updated.id,
    });
    return ok(res, { id: updated.id, status: updated.status });
  }),
);

specialistsRouter.get(
  "/:id",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const specialist = await prisma.specialist.findUnique({
      where: { id: req.params.id },
      include: {
        credentials: true,
        user: { select: { deletedAt: true } },
        availability: { orderBy: { startsAt: "asc" }, where: { startsAt: { gt: new Date() } } },
      },
    });
    if (!specialist) throw notFound("That specialist profile could not be found.");
    if (!["demo", "verified"].includes(specialist.status) && req.user?.role !== "super_admin") {
      throw notFound("That specialist profile is not available.");
    }
    /*
     * Even with `status: verified`, a profile whose linked account has been deleted
     * must not be bookable. Soft delete never touches this row, so without this
     * check a departed specialist's page keeps rendering and accepting sessions.
     */
    if (specialist.user?.deletedAt && req.user?.role !== "super_admin") {
      throw notFound("That specialist profile is not available.");
    }

    // The availability list below is already filtered to future slots, but that
    // includes ones already booked by someone else.
    const openSlots = specialist.availability.filter((a) => !a.isBooked).length;

    return ok(res, {
      ...publicSpecialist(specialist),
      bio: specialist.bio,
      qualifications: specialist.credentials.map((c) => ({
        id: c.id,
        title: c.title,
        institution: c.institution,
        year: c.year,
        verificationStatus: c.verificationStatus as "pending" | "verified" | "rejected",
      })),
      availability: specialist.availability.map((a) => ({
        id: a.id,
        startsAt: a.startsAt.toISOString(),
        endsAt: a.endsAt.toISOString(),
        isBooked: a.isBooked,
        mode: a.mode,
      })),
      /*
       * Per-specialist, not global: this profile is bookable only if it is a real
       * verified specialist with an open slot. Demo profiles stay unbookable even
       * while other verified specialists are taking bookings.
       */
      /*
       * The member's remaining free allowance, so the profile can show the real
       * price before the member commits. Null for anonymous visitors, who have no
       * allowance yet.
       */
      freeSessionsRemaining: req.user
        ? Math.max(
            0,
            env.FREE_SESSIONS_PER_MEMBER -
              (await prisma.appointment.count({
                where: {
                  userId: req.user.id,
                  isFreeSession: true,
                  status: { notIn: ["cancelled_by_user", "cancelled_by_specialist"] },
                },
              })),
          )
        : null,
      bookingNotice: specialist.isDemo
        ? "This is a demonstration profile. It cannot be booked."
        : specialist.status !== "verified"
          ? "This specialist's credentials are still being reviewed, so booking is not open yet."
          : openSlots > 0
            ? "Booking is open. Sessions are included with AuraPlus."
            : "This specialist has no open times published right now.",
      bookingsEnabled:
        !specialist.isDemo && specialist.status === "verified" && openSlots > 0,
    });
  }),
);

