import { Router } from "express";
import { prisma } from "@auracare/database";
import { workshopSchema } from "@auracare/validation";
import { authenticate, requireActive } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, created, noContent } from "../lib/http.js";
import { badRequest, conflict, forbidden, notFound } from "../lib/errors.js";
import { recordAudit } from "../lib/auditLog.js";
import { seniorAdminOnly } from "./admin.helpers.js";

export const workshopsRouter: Router = Router();

workshopsRouter.use(authenticate);

async function isPlus(userId: string): Promise<boolean> {
  const m = await prisma.membership.findUnique({ where: { userId } });
  return m?.tier === "plus" && m.status === "active";
}

workshopsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const workshops = await prisma.workshop.findMany({
      where: { startsAt: { gte: new Date() } },
      include: { _count: { select: { registrations: true } }, registrations: { where: { userId: req.user!.id } } },
      orderBy: { startsAt: "asc" },
    });
    return ok(
      res,
      workshops.map((w) => ({
        id: w.id,
        title: w.title,
        description: w.description,
        hostName: w.hostName,
        startsAt: w.startsAt.toISOString(),
        endsAt: w.endsAt.toISOString(),
        capacity: w.capacity,
        attendeeCount: w._count.registrations,
        plusOnly: w.plusOnly,
        isRegistered: w.registrations.length > 0,
      })),
    );
  }),
);

workshopsRouter.post(
  "/:id/register",
  requireActive,
  asyncHandler(async (req, res) => {
    const workshop = await prisma.workshop.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { registrations: true } } },
    });
    if (!workshop) throw notFound();
    if (workshop.startsAt < new Date()) throw badRequest("This workshop has already started.");
    if (workshop.plusOnly && !(await isPlus(req.user!.id))) {
      throw forbidden("This workshop is part of AuraPlus.");
    }
    if (workshop._count.registrations >= workshop.capacity) {
      throw conflict("This workshop is full.");
    }
    await prisma.workshopRegistration.upsert({
      where: { workshopId_userId: { workshopId: workshop.id, userId: req.user!.id } },
      update: {},
      create: { workshopId: workshop.id, userId: req.user!.id },
    });
    await prisma.notification.create({
      data: {
        userId: req.user!.id,
        type: "workshop_announcement",
        title: "Workshop registration confirmed",
        body: `You're registered for "${workshop.title}".`,
      },
    });
    return created(res, { registered: true });
  }),
);

workshopsRouter.delete(
  "/:id/register",
  asyncHandler(async (req, res) => {
    await prisma.workshopRegistration.deleteMany({
      where: { workshopId: req.params.id, userId: req.user!.id },
    });
    return ok(res, { registered: false });
  }),
);

// Admin management
workshopsRouter.get(
  "/admin/all",
  seniorAdminOnly,
  asyncHandler(async (_req, res) => {
    const workshops = await prisma.workshop.findMany({
      include: { _count: { select: { registrations: true } } },
      orderBy: { startsAt: "desc" },
    });
    return ok(
      res,
      workshops.map((w) => ({
        id: w.id,
        title: w.title,
        description: w.description,
        hostName: w.hostName,
        startsAt: w.startsAt.toISOString(),
        endsAt: w.endsAt.toISOString(),
        capacity: w.capacity,
        attendeeCount: w._count.registrations,
        plusOnly: w.plusOnly,
        isPast: w.startsAt < new Date(),
      })),
    );
  }),
);

workshopsRouter.post(
  "/",
  seniorAdminOnly,
  validate(workshopSchema),
  asyncHandler(async (req, res) => {
    if (new Date(req.body.endsAt) <= new Date(req.body.startsAt)) {
      throw badRequest("The workshop must end after it starts.");
    }
    const workshop = await prisma.workshop.create({
      data: {
        title: req.body.title,
        description: req.body.description,
        hostName: req.body.hostName,
        startsAt: new Date(req.body.startsAt),
        endsAt: new Date(req.body.endsAt),
        capacity: req.body.capacity,
        plusOnly: req.body.plusOnly,
      },
    });
    await recordAudit({
      actorId: req.user!.id,
      action: "workshop.created",
      entityType: "Workshop",
      entityId: workshop.id,
    });
    return created(res, workshop);
  }),
);

workshopsRouter.patch(
  "/:id",
  seniorAdminOnly,
  validate(workshopSchema.partial()),
  asyncHandler(async (req, res) => {
    const data: Record<string, unknown> = { ...req.body };
    if (req.body.startsAt) data.startsAt = new Date(req.body.startsAt);
    if (req.body.endsAt) data.endsAt = new Date(req.body.endsAt);

    const workshop = await prisma.workshop.update({ where: { id: req.params.id }, data });
    await recordAudit({
      actorId: req.user!.id,
      action: "workshop.updated",
      entityType: "Workshop",
      entityId: workshop.id,
    });
    return ok(res, workshop);
  }),
);

workshopsRouter.delete(
  "/:id",
  seniorAdminOnly,
  asyncHandler(async (req, res) => {
    const workshop = await prisma.workshop.delete({ where: { id: req.params.id } });
    await recordAudit({
      actorId: req.user!.id,
      action: "workshop.deleted",
      entityType: "Workshop",
      entityId: workshop.id,
    });
    return noContent(res);
  }),
);
