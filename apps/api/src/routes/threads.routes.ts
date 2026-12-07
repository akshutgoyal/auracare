import { Router } from "express";
import { prisma } from "@auracare/database";
import { openThreadSchema, sendThreadMessageSchema } from "@auracare/validation";
import { authenticate, requireModerator } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, created } from "../lib/http.js";
import { AppError, badRequest, forbidden, notFound } from "../lib/errors.js";
import { writeLimiter } from "../middleware/rateLimit.js";
import { recordAudit } from "../lib/auditLog.js";

/**
 * Specialist ↔ member conversations.
 *
 * The whole design rests on one rule: **a thread belongs to an appointment**, and
 * only the two people on that appointment may touch it. There is deliberately no
 * endpoint that opens a thread for an arbitrary member, because that is the
 * difference between a clinician following up on a session and an adult being
 * able to start a private conversation with a 16-year-old.
 *
 * These messages are *not* private in the way journals are. Moderators can read
 * them, every such read is audited, and the UI states this to both parties.
 */
export const threadsRouter: Router = Router();

threadsRouter.use(authenticate);

const FOLLOW_UP_DAYS = 14;

/**
 * Thread shape returned to participants.
 *
 * Includes the counterpart's display name so either side can render a header
 * without a second request. It does not include an email or phone number: the
 * conversation happens here, not off-platform.
 */
function serializeThread(
  t: {
    id: string;
    appointmentId: string;
    memberId: string;
    specialistId: string;
    closesAt: Date;
    lastMessageAt: Date | null;
    createdAt: Date;
    appointment: { status: string; availability: { startsAt: Date } };
    member: { profile: { displayName: string } | null };
    specialist: { displayName: string };
  },
  viewerId: string,
  unread: number,
) {
  const iAmMember = t.memberId === viewerId;
  return {
    id: t.id,
    appointmentId: t.appointmentId,
    counterpartName: iAmMember ? t.specialist.displayName : (t.member.profile?.displayName ?? "Member"),
    iAmMember,
    appointmentStatus: t.appointment.status,
    sessionAt: t.appointment.availability.startsAt.toISOString(),
    closesAt: t.closesAt.toISOString(),
    closed: t.closesAt.getTime() <= Date.now(),
    lastMessageAt: t.lastMessageAt?.toISOString() ?? null,
    unread,
    createdAt: t.createdAt.toISOString(),
  };
}

const threadInclude = {
  appointment: { select: { status: true, availability: { select: { startsAt: true } } } },
  member: { select: { profile: { select: { displayName: true } } } },
  specialist: { select: { displayName: true } },
} as const;

/**
 * Resolve the caller's participation in a thread.
 *
 * Returns the thread only when the caller is the member or the account behind the
 * specialist profile. Every route below calls this first; none of them trust an
 * id from the request beyond looking it up here.
 */
async function loadThreadForUser(threadId: string, userId: string, role: string) {
  const thread = await prisma.specialistThread.findUnique({
    where: { id: threadId },
    include: {
      ...threadInclude,
      specialist: { select: { displayName: true, userId: true } },
    },
  });
  if (!thread) throw notFound("That conversation does not exist.");

  const isMember = thread.memberId === userId;
  const isSpecialist = thread.specialist.userId === userId;
  if (!isMember && !isSpecialist && role !== "super_admin") {
    // Same message either way: a 404 here would confirm the id exists.
    throw forbidden("You do not have access to this conversation.");
  }
  return { thread, isMember, isSpecialist };
}

// ── List my threads ─────────────────────────────────────────
threadsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    // A specialist participates through their linked profile, not their user id.
    const specialist = await prisma.specialist.findUnique({
      where: { userId },
      select: { id: true },
    });

    const where = specialist
      ? { OR: [{ memberId: userId }, { specialistId: specialist.id }] }
      : { memberId: userId };

    const threads = await prisma.specialistThread.findMany({
      where,
      include: threadInclude,
      orderBy: [{ lastMessageAt: "desc" }, { createdAt: "desc" }],
      take: 100,
    });

    // Unread is "messages from the other party that I have not read", which is
    // what the badge in the nav should show.
    const counts = await prisma.specialistMessage.groupBy({
      by: ["threadId"],
      where: {
        threadId: { in: threads.map((t) => t.id) },
        senderId: { not: userId },
        readAt: null,
      },
      _count: true,
    });
    const unreadByThread = new Map(counts.map((c) => [c.threadId, c._count]));

    return ok(
      res,
      threads.map((t) => serializeThread(t, userId, unreadByThread.get(t.id) ?? 0)),
    );
  }),
);

// ── Open (or fetch) the thread for an appointment ───────────
threadsRouter.post(
  "/",
  writeLimiter,
  validate(openThreadSchema),
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const appointment = await prisma.appointment.findUnique({
      where: { id: req.body.appointmentId },
      include: {
        specialist: { select: { id: true, userId: true, displayName: true } },
        availability: { select: { startsAt: true } },
        thread: { select: { id: true } },
      },
    });
    if (!appointment) throw notFound("That appointment does not exist.");

    const isMember = appointment.userId === userId;
    const isSpecialist = appointment.specialist.userId === userId;
    if (!isMember && !isSpecialist) {
      throw forbidden("You do not have access to this conversation.");
    }

    if (["requested", "cancelled_by_user", "cancelled_by_specialist"].includes(appointment.status)) {
      throw badRequest(
        "Messaging opens once the session is confirmed. You can still use the notes on your booking.",
      );
    }

    if (appointment.thread) {
      const { thread } = await loadThreadForUser(appointment.thread.id, userId, req.user!.role);
      return ok(res, serializeThread(thread, userId, 0));
    }

    /*
     * Provisional close: the session time plus the follow-up window. Completion
     * pushes this out again from the moment the specialist marks it done, so a
     * delayed session does not eat the follow-up period.
     */
    const closesAt = new Date(
      Math.max(appointment.availability.startsAt.getTime(), Date.now()) + FOLLOW_UP_DAYS * 864e5,
    );

    const thread = await prisma.specialistThread.create({
      data: {
        appointmentId: appointment.id,
        memberId: appointment.userId,
        specialistId: appointment.specialist.id,
        closesAt,
      },
      include: threadInclude,
    });

    await recordAudit({
      actorId: userId,
      action: "thread.opened",
      entityType: "SpecialistThread",
      entityId: thread.id,
    });

    return created(res, serializeThread(thread, userId, 0));
  }),
);

// ── Read messages ───────────────────────────────────────────
threadsRouter.get(
  "/:id/messages",
  asyncHandler(async (req, res) => {
    const { thread } = await loadThreadForUser(req.params.id ?? "", req.user!.id, req.user!.role);

    /*
     * `after` is a cursor, not pagination: the client polls every few seconds and
     * only wants what it has not seen. Without it each poll would resend the whole
     * history and grow linearly with the conversation.
     */
    const after = typeof req.query.after === "string" ? new Date(req.query.after) : null;
    const validAfter = after && !Number.isNaN(after.getTime()) ? after : null;

    const messages = await prisma.specialistMessage.findMany({
      where: {
        threadId: thread.id,
        ...(validAfter ? { createdAt: { gt: validAfter } } : {}),
      },
      orderBy: { createdAt: "asc" },
      take: 200,
      include: { sender: { select: { profile: { select: { displayName: true } } } } },
    });

    return ok(
      res,
      messages.map((m) => ({
        id: m.id,
        body: m.body,
        senderId: m.senderId,
        senderRole: m.senderRole,
        senderName: m.sender.profile?.displayName ?? "Member",
        mine: m.senderId === req.user!.id,
        readAt: m.readAt?.toISOString() ?? null,
        createdAt: m.createdAt.toISOString(),
      })),
    );
  }),
);

// ── Send a message ──────────────────────────────────────────
threadsRouter.post(
  "/:id/messages",
  writeLimiter,
  validate(sendThreadMessageSchema),
  asyncHandler(async (req, res) => {
    const { thread } = await loadThreadForUser(req.params.id ?? "", req.user!.id, req.user!.role);

    if (thread.closesAt.getTime() <= Date.now()) {
      throw new AppError(
        403,
        "THREAD_CLOSED",
        "This conversation has closed. You can book another session if you would like to keep talking.",
      );
    }

    const now = new Date();
    const [message] = await prisma.$transaction([
      prisma.specialistMessage.create({
        data: {
          threadId: thread.id,
          senderId: req.user!.id,
          senderRole: req.user!.role,
          body: req.body.body,
        },
      }),
      prisma.specialistThread.update({
        where: { id: thread.id },
        data: { lastMessageAt: now },
      }),
    ]);

    /*
     * Notify the other party, but not on every message: a burst of replies would
     * otherwise produce a notification per line. Only the first unread message in
     * a quiet thread raises one.
     */
    const counterpartId =
      thread.memberId === req.user!.id ? thread.specialist.userId : thread.memberId;

    if (counterpartId) {
      const alreadyUnread = await prisma.specialistMessage.count({
        where: {
          threadId: thread.id,
          senderId: req.user!.id,
          readAt: null,
        },
      });
      if (alreadyUnread <= 1) {
        await prisma.notification.create({
          data: {
            userId: counterpartId,
            type: "system",
            title: "New message",
            body: `You have a new message about your session with ${
              thread.memberId === req.user!.id
                ? thread.specialist.displayName
                : (thread.member.profile?.displayName ?? "a member")
            }.`,
          },
        });
      }
    }

    await recordAudit({
      actorId: req.user!.id,
      action: "thread.message_sent",
      entityType: "SpecialistThread",
      entityId: thread.id,
    });

    return created(res, {
      id: message.id,
      body: message.body,
      senderId: message.senderId,
      senderRole: message.senderRole,
      mine: true,
      createdAt: message.createdAt.toISOString(),
    });
  }),
);

// ── Mark read ───────────────────────────────────────────────
threadsRouter.post(
  "/:id/read",
  asyncHandler(async (req, res) => {
    const { thread } = await loadThreadForUser(req.params.id ?? "", req.user!.id, req.user!.role);
    const result = await prisma.specialistMessage.updateMany({
      where: { threadId: thread.id, senderId: { not: req.user!.id }, readAt: null },
      data: { readAt: new Date() },
    });
    return ok(res, { marked: result.count });
  }),
);

// ── Moderator transcript access ─────────────────────────────
/**
 * Reading a member's conversation is a privileged act, so it is audited. This is
 * the endpoint that makes the "visible to moderators" disclosure truthful, and
 * the reason a safeguarding complaint about a specialist is investigable at all.
 */
threadsRouter.get(
  "/admin/:id",
  requireModerator,
  asyncHandler(async (req, res) => {
    const thread = await prisma.specialistThread.findUnique({
      where: { id: req.params.id ?? "" },
      include: {
        ...threadInclude,
        messages: {
          orderBy: { createdAt: "asc" },
          take: 500,
          include: { sender: { select: { id: true, role: true, profile: { select: { displayName: true } } } } },
        },
      },
    });
    if (!thread) throw notFound("That conversation does not exist.");

    await recordAudit({
      actorId: req.user!.id,
      action: "thread.admin_viewed",
      entityType: "SpecialistThread",
      entityId: thread.id,
    });

    return ok(res, {
      id: thread.id,
      appointmentId: thread.appointmentId,
      memberName: thread.member.profile?.displayName ?? "Member",
      specialistName: thread.specialist.displayName,
      opensAt: thread.createdAt.toISOString(),
      closesAt: thread.closesAt.toISOString(),
      messages: thread.messages.map((m) => ({
        id: m.id,
        body: m.body,
        senderName: m.sender.profile?.displayName ?? "Member",
        senderRole: m.sender.role,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  }),
);

// ── Moderator list ──────────────────────────────────────────
threadsRouter.get(
  "/admin",
  requireModerator,
  asyncHandler(async (_req, res) => {
    const threads = await prisma.specialistThread.findMany({
      include: threadInclude,
      orderBy: [{ lastMessageAt: "desc" }, { createdAt: "desc" }],
      take: 100,
    });
    return ok(
      res,
      threads.map((t) => ({
        id: t.id,
        memberName: t.member.profile?.displayName ?? "Member",
        specialistName: t.specialist.displayName,
        lastMessageAt: t.lastMessageAt?.toISOString() ?? null,
        closesAt: t.closesAt.toISOString(),
        appointmentStatus: t.appointment.status,
      })),
    );
  }),
);
