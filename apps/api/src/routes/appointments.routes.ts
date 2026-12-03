import { Router } from "express";
import { prisma } from "@auracare/database";
import { createBookingSchema } from "@auracare/validation";
import { authenticate, requireActive, requireSpecialist } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, created, paginated } from "../lib/http.js";
import { badRequest, conflict, forbidden, notFound } from "../lib/errors.js";
import { recordAudit } from "../lib/auditLog.js";

export const appointmentsRouter: Router = Router();

appointmentsRouter.use(authenticate);

function serialize(a: {
  id: string;
  specialistId: string;
  userId: string;
  availabilityId: string;
  status: string;
  mode: string;
  feeInr: number | null;
  paymentStatus: string;
  notes: string | null;
  createdAt: Date;
  specialist: { displayName: string; isDemo: boolean };
  user: { profile: { displayName: string } | null };
  availability: { startsAt: Date; endsAt: Date };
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
    notes: a.notes,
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

    const specialist = await prisma.specialist.findUnique({ where: { id: specialistId } });
    if (!specialist) throw notFound("That specialist could not be found.");

    // Core safety gate: demonstration profiles are never bookable.
    if (specialist.isDemo || specialist.status !== "verified") {
      throw forbidden(
        "This specialist profile is for demonstration only. Real bookings unlock after professionals complete credential verification.",
      );
    }

    const membership = await prisma.membership.findUnique({ where: { userId: req.user!.id } });
    if (!membership || membership.tier !== "plus") {
      throw forbidden("Specialist booking access is an AuraPlus feature.");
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
          feeInr: specialist.sessionFeeInr,
          paymentStatus: "pending",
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
    const updated = await prisma.appointment.update({
      where: { id: appointment.id },
      data: { status: "completed" },
      include: {
        specialist: { select: { displayName: true, isDemo: true } },
        user: { include: { profile: true } },
        availability: true,
      },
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
