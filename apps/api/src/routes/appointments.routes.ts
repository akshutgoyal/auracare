import { Router } from "express";
import { prisma } from "@auracare/database";
import { createBookingSchema, meetingLinkSchema } from "@auracare/validation";
import { authenticate, requireActive, requireSpecialist } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, created, paginated } from "../lib/http.js";
import { badRequest, conflict, forbidden, notFound } from "../lib/errors.js";
import { recordAudit } from "../lib/auditLog.js";
import { env } from "../config/env.js";

export const appointmentsRouter: Router = Router();

appointmentsRouter.use(authenticate);

/**
 * How long a member and specialist may keep talking after a session.
 *
 * Fourteen days is long enough to ask a follow-up question and short enough that
 * a chatbot-style open channel to a minor never exists. Mirrored in
 * `threads.routes.ts`, which is the only other place a thread is created.
 */
export const FOLLOW_UP_DAYS = 14;

function serialize(a: {
  id: string;
  specialistId: string;
  userId: string;
  availabilityId: string;
  status: string;
  mode: string;
  feeInr: number | null;
  paymentStatus: string;
  isFreeSession: boolean;
  notes: string | null;
  meetingUrl: string | null;
  createdAt: Date;
  specialist: { displayName: string; isDemo: boolean };
  user: { profile: { displayName: string } | null };
  availability: { startsAt: Date; endsAt: Date };
  thread?: { id: string } | null;
}) {
  return {
    id: a.id,
    specialistId: a.specialistId,
    specialistName: a.specialist.displayName,
    userId: a.userId,
    userName: a.user.profile?.displayName ?? "Member",
    availabilityId: a.availabilityId,
    startsAt: a.availability.startsAt.toISOString(),
    endsAt: a.availability.endsAt.toISOString(),
    status: a.status,
    mode: a.mode,
    feeInr: a.feeInr,
    paymentStatus: a.paymentStatus,
    isFreeSession: a.isFreeSession,
    notes: a.notes,
    /**
     * Only exposed once the specialist has published it. Both parties need this
     * to actually attend; it is not sensitive, unlike contact details.
     */
    meetingUrl: a.meetingUrl,
    /** Lets the UI link straight to the conversation for this booking. */
    threadId: a.thread?.id ?? null,
    isDemonstration: a.specialist.isDemo,
    createdAt: a.createdAt.toISOString(),
  };
}

appointmentsRouter.get(
  "/me",
  asyncHandler(async (req, res) => {
    const status = req.query.status as string | undefined;
    const where = {
      userId: req.user!.id,
      ...(status && status !== "all" ? { status: status as never } : {}),
    };
    const appointments = await prisma.appointment.findMany({
      where,
      include: {
        specialist: { select: { displayName: true, isDemo: true } },
        user: { include: { profile: true } },
        availability: true,
        thread: { select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return ok(res, appointments.map(serialize));
  }),
);

appointmentsRouter.get(
  "/specialist/me",
  requireSpecialist,
  asyncHandler(async (req, res) => {
    const specialist = await prisma.specialist.findUnique({ where: { userId: req.user!.id } });
    if (!specialist) throw notFound("No specialist profile is linked to this account.");
    const status = req.query.status as string | undefined;
    // Specialists see only their own appointments, never the wider platform.
    const appointments = await prisma.appointment.findMany({
      where: {
        specialistId: specialist.id,
        ...(status && status !== "all" ? { status: status as never } : {}),
      },
      include: {
        specialist: { select: { displayName: true, isDemo: true } },
        user: { include: { profile: true } },
        availability: true,
        thread: { select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return ok(res, appointments.map(serialize));
  }),
);

appointmentsRouter.post(
  "/",
  requireActive,
  validate(createBookingSchema),
  asyncHandler(async (req, res) => {
    const { specialistId, availabilityId, notes } = req.body as {
      specialistId: string;
      availabilityId: string;
      notes?: string;
    };

    const specialist = await prisma.specialist.findUnique({
      where: { id: specialistId },
      include: { user: { select: { deletedAt: true } } },
    });
    if (!specialist) throw notFound("That specialist could not be found.");

    // Core safety gate: demonstration profiles are never bookable.
    if (specialist.isDemo || specialist.status !== "verified") {
      throw forbidden(
        "This specialist profile is for demonstration only. Real bookings unlock after professionals complete credential verification.",
      );
    }

    /*
     * A closed account outranks `status`. Deletion sets the listing to suspended,
     * but this is checked independently so a profile suspended by any other route
     * that left the account deleted cannot still take a booking.
     */
    if (specialist.user?.deletedAt) {
      throw forbidden("This specialist is no longer accepting sessions.");
    }

    /*
     * Free allowance first.
     *
     * The first few sessions are free to attract members, and that promise would be
     * empty if they also had to buy AuraPlus to claim it. The allowance is counted
     * from bookings that actually consumed a free slot, not from a mutable counter,
     * so cancelling and rebooking cannot inflate it.
     */
    const freeUsed = await prisma.appointment.count({
      where: {
        userId: req.user!.id,
        isFreeSession: true,
        status: { notIn: ["cancelled_by_user", "cancelled_by_specialist"] },
      },
    });
    const allowanceLeft = Math.max(0, env.FREE_SESSIONS_PER_MEMBER - freeUsed);
    const isFreeSession = allowanceLeft > 0;

    if (!isFreeSession) {
      const membership = await prisma.membership.findUnique({ where: { userId: req.user!.id } });
      if (!membership || membership.tier !== "plus") {
        throw forbidden(
          `You have used your ${env.FREE_SESSIONS_PER_MEMBER} free sessions. AuraPlus is required to book further sessions.`,
        );
      }
    }

    const slot = await prisma.specialistAvailability.findUnique({ where: { id: availabilityId } });
    if (!slot || slot.specialistId !== specialistId) throw notFound("That time slot is not available.");
    if (slot.isBooked) throw conflict("Someone just booked that slot. Please choose another time.");
    if (slot.startsAt < new Date()) throw badRequest("That time has already passed.");

    const appointment = await prisma.$transaction(async (tx) => {
      // Conditional update prevents double-booking under concurrency
      const claimed = await tx.specialistAvailability.updateMany({
        where: { id: slot.id, isBooked: false },
        data: { isBooked: true },
      });
      if (claimed.count === 0) throw conflict("Someone just booked that slot. Please choose another time.");

      const created = await tx.appointment.create({
        data: {
          specialistId,
          userId: req.user!.id,
          availabilityId: slot.id,
          status: "requested",
          mode: slot.mode,
          // A free session carries no fee, so it is not left sitting as "pending"
          // payment forever — that state means something is owed.
          feeInr: isFreeSession ? 0 : specialist.sessionFeeInr,
          paymentStatus: isFreeSession ? "not_required" : "pending",
          isFreeSession,
          freeSessionIndex: isFreeSession ? freeUsed + 1 : null,
          notes,
        },
        include: {
          specialist: { select: { displayName: true, isDemo: true } },
          user: { include: { profile: true } },
          availability: true,
        },
      });

      await tx.appointmentReminder.create({
        data: {
          appointmentId: created.id,
          userId: req.user!.id,
          remindAt: new Date(slot.startsAt.getTime() - 24 * 60 * 60 * 1000),
        },
      });

      await tx.notification.create({
        data: {
          userId: req.user!.id,
          type: "appointment_reminder",
          title: "Booking request sent",
          body: `Your request with ${specialist.displayName} is awaiting confirmation.`,
        },
      });

      return created;
    });

    await recordAudit({
      actorId: req.user!.id,
      action: "appointment.requested",
      entityType: "Appointment",
      entityId: appointment.id,
      metadata: { specialistId },
    });

    return created(res, serialize(appointment));
  }),
);

appointmentsRouter.post(
  "/:id/cancel",
  asyncHandler(async (req, res) => {
    const appointment = await prisma.appointment.findUnique({
      where: { id: req.params.id },
      include: { specialist: true },
    });
    if (!appointment) throw notFound();
    // Only the member, the owning specialist, or an admin may act
    const isMember = appointment.userId === req.user!.id;
    const isOwnerSpecialist = appointment.specialist.userId === req.user!.id;
    if (!isMember && !isOwnerSpecialist && req.user!.role !== "super_admin") {
      throw forbidden();
    }
    if (["completed", "cancelled_by_user", "cancelled_by_specialist"].includes(appointment.status)) {
      throw badRequest("This appointment can no longer be cancelled.");
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.specialistAvailability.update({
        where: { id: appointment.availabilityId },
        data: { isBooked: false },
      });
      return tx.appointment.update({
        where: { id: appointment.id },
        data: {
          status: isOwnerSpecialist ? "cancelled_by_specialist" : "cancelled_by_user",
          cancelledAt: new Date(),
          cancellationReason: (req.body?.reason as string | undefined) ?? null,
          paymentStatus: appointment.paymentStatus === "paid" ? "refunded" : appointment.paymentStatus,
        },
        include: {
          specialist: { select: { displayName: true, isDemo: true } },
          user: { include: { profile: true } },
          availability: true,
        },
      });
    });

    const counterParty = isMember ? appointment.specialist.userId : appointment.userId;
    if (counterParty) {
      await prisma.notification.create({
        data: {
          userId: counterParty,
          type: "appointment_reminder",
          title: "Appointment cancelled",
          body: `An appointment with ${isMember ? req.user!.displayName : appointment.specialist.displayName} was cancelled.`,
        },
      });
    }

    await recordAudit({
      actorId: req.user!.id,
      action: "appointment.cancelled",
      entityType: "Appointment",
      entityId: appointment.id,
    });

    return ok(res, serialize(updated));
  }),
);

appointmentsRouter.post(
  "/:id/confirm",
  requireSpecialist,
  asyncHandler(async (req, res) => {
    const appointment = await prisma.appointment.findUnique({
      where: { id: req.params.id },
      include: { specialist: true },
    });
    if (!appointment) throw notFound();
    if (appointment.specialist.userId !== req.user!.id && req.user!.role !== "super_admin") {
      throw forbidden("You can only manage your own appointments.");
    }
    if (appointment.status !== "requested") throw badRequest("Only requested appointments can be confirmed.");

    const updated = await prisma.appointment.update({
      where: { id: appointment.id },
      data: { status: "confirmed" },
      include: {
        specialist: { select: { displayName: true, isDemo: true } },
        user: { include: { profile: true } },
        availability: true,
        thread: { select: { id: true } },
      },
    });

    await prisma.notification.create({
      data: {
        userId: appointment.userId,
        type: "appointment_reminder",
        title: "Appointment confirmed",
        body: `Your session with ${appointment.specialist.displayName} is confirmed.`,
      },
    });

    await recordAudit({
      actorId: req.user!.id,
      action: "appointment.confirmed",
      entityType: "Appointment",
      entityId: appointment.id,
    });

    return ok(res, serialize(updated));
  }),
);

appointmentsRouter.post(
  "/:id/complete",
  requireSpecialist,
  asyncHandler(async (req, res) => {
    const appointment = await prisma.appointment.findUnique({
      where: { id: req.params.id },
      include: { specialist: true },
    });
    if (!appointment) throw notFound();
    if (appointment.specialist.userId !== req.user!.id && req.user!.role !== "super_admin") {
      throw forbidden("You can only manage your own appointments.");
    }
    const updated = await prisma.$transaction(async (tx) => {
      /*
       * A completed session releases its slot: the time has passed, and leaving
       * isBooked true would keep it listed as unbookable forever. The appointment
       * row keeps pointing at the slot for history now that the relation is
       * one-to-many.
       */
      await tx.specialistAvailability.update({
        where: { id: appointment.availabilityId },
        data: { isBooked: false },
      });
      return tx.appointment.update({
        where: { id: appointment.id },
        data: { status: "completed" },
        include: {
          specialist: { select: { displayName: true, isDemo: true } },
          user: { include: { profile: true } },
          availability: true,
          thread: { select: { id: true } },
        },
      });
    });
    /**
     * Completion starts the follow-up window rather than ending access.
     *
     * A thread is created with a provisional close date based on the slot; the
     * question people actually have ("what did you mean by…") usually arrives
     * after the session. Pushing `closesAt` out from the completion moment gives
     * a bounded follow-up period instead of either cutting them off mid-thought
     * or leaving the channel open indefinitely.
     */
    await prisma.specialistThread.updateMany({
      where: { appointmentId: appointment.id },
      data: { closesAt: new Date(Date.now() + FOLLOW_UP_DAYS * 864e5) },
    });
    await recordAudit({
      actorId: req.user!.id,
      action: "appointment.completed",
      entityType: "Appointment",
      entityId: appointment.id,
    });
    return ok(res, serialize(updated));
  }),
);

/**
 * Publish the link for a confirmed session.
 *
 * Restricted to the owning specialist (or a super admin) for the same reason
 * confirm/complete are: an appointment id alone must never be enough to steer a
 * member somewhere. The member is notified because otherwise the link exists
 * silently and they have no reason to go looking for it.
 */
appointmentsRouter.patch(
  "/:id/meeting-link",
  requireSpecialist,
  validate(meetingLinkSchema),
  asyncHandler(async (req, res) => {
    const appointment = await prisma.appointment.findUnique({
      where: { id: req.params.id },
      include: { specialist: true },
    });
    if (!appointment) throw notFound();
    if (appointment.specialist.userId !== req.user!.id && req.user!.role !== "super_admin") {
      throw forbidden("You can only manage your own appointments.");
    }
    if (["cancelled_by_user", "cancelled_by_specialist"].includes(appointment.status)) {
      throw badRequest("This appointment was cancelled.");
    }

    const updated = await prisma.appointment.update({
      where: { id: appointment.id },
      data: { meetingUrl: req.body.meetingUrl, meetingUrlSetAt: new Date() },
      include: {
        specialist: { select: { displayName: true, isDemo: true } },
        user: { include: { profile: true } },
        availability: true,
        thread: { select: { id: true } },
      },
    });

    await prisma.notification.create({
      data: {
        userId: appointment.userId,
        type: "appointment_reminder",
        title: "Your session link is ready",
        body: `${appointment.specialist.displayName} added a link for your session. Open your appointments to join.`,
      },
    });

    await recordAudit({
      actorId: req.user!.id,
      action: "appointment.meeting_link_set",
      entityType: "Appointment",
      entityId: appointment.id,
    });

    return ok(res, serialize(updated));
  }),
);
