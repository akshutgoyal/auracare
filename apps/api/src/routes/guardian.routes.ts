import { Router } from "express";
import { prisma } from "@auracare/database";
import { asyncHandler } from "../middleware/error.js";
import { ok } from "../lib/http.js";
import { badRequest } from "../lib/errors.js";
import { authLimiter } from "../middleware/rateLimit.js";
import { authenticate } from "../middleware/auth.js";
import { sha256 } from "../lib/crypto.js";
import { recordAudit } from "../lib/auditLog.js";

/**
 * Guardian visibility.
 *
 * A guardian holds a token that grants read-only access to their child's session
 * history — who the specialist was, when the session is, and whether it happened.
 *
 * What it deliberately does not do:
 *
 *  - It cannot read chat messages. That thread is between the member and the
 *    clinician, and the point of the disclosure in the composer is that it is
 *    visible to *safeguarding staff*, not to a parent. Handing a parent message
 *    content would make young people less likely to talk honestly, which is
 *    precisely the safety mechanism that matters here.
 *  - It cannot read journals. Those are encrypted and unreadable even by staff.
 *  - It grants no ability to act: a guardian can see, not cancel, message or book.
 *
 * The token is a bearer credential in a URL, so it is rate-limited and looked up
 * by hash only.
 */
export const guardianRouter: Router = Router();

/** Shape returned to the guardian. Metadata only. */
function serializeSession(a: {
  id: string;
  status: string;
  mode: string;
  feeInr: number | null;
  isFreeSession: boolean;
  startsAt: Date;
  specialistName: string;
  hasThread: boolean;
}) {
  return {
    id: a.id,
    status: a.status,
    mode: a.mode,
    feeInr: a.feeInr,
    isFreeSession: a.isFreeSession,
    startsAt: a.startsAt.toISOString(),
    specialistName: a.specialistName,
    /*
     * The existence of a conversation is disclosed; its content is not. A guardian
     * should know their child has a channel open with a clinician, and should not
     * be able to read it.
     */
    hasConversation: a.hasThread,
  };
}

async function loadProfileByToken(token: string) {
  if (!token) throw badRequest("This link is missing its access token.");

  const profile = await prisma.userProfile.findFirst({
    where: { guardianAccessToken: sha256(token) },
    select: {
      id: true,
      userId: true,
      displayName: true,
      ageBand: true,
      guardianEmail: true,
      guardianAccessExpires: true,
      guardianConsentGivenAt: true,
    },
  });

  if (!profile) {
    throw badRequest("This guardian link is invalid. Ask the member to send a new one.");
  }
  if (!profile.guardianAccessExpires || profile.guardianAccessExpires < new Date()) {
    throw badRequest("This guardian link has expired. Ask the member to send a new one.");
  }
  return profile;
}

/**
 * Overview for the guardian: who the member is, whether consent is recorded, and
 * their session history.
 */
guardianRouter.get(
  "/sessions",
  authLimiter,
  asyncHandler(async (req, res) => {
    const token = typeof req.query.token === "string" ? req.query.token : "";
    const profile = await loadProfileByToken(token);

    const appointments = await prisma.appointment.findMany({
      where: { userId: profile.userId },
      include: {
        specialist: { select: { displayName: true } },
        availability: { select: { startsAt: true } },
        thread: { select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    // Record the visit: a guardian viewing their child's sessions is worth being
    // able to account for, and it tells the member this link is in use.
    await prisma.userProfile.update({
      where: { id: profile.id },
      data: { guardianAccessLastSeenAt: new Date() },
    });
    await recordAudit({
      actorId: profile.userId,
      action: "guardian.sessions_viewed",
      entityType: "UserProfile",
      entityId: profile.id,
    });

    return ok(res, {
      memberName: profile.displayName,
      ageBand: profile.ageBand,
      consentRecorded: profile.guardianConsentGivenAt !== null,
      /*
       * Shown as a reminder of the boundary rather than buried in a policy page.
       * The guardian is told plainly what they cannot see.
       */
      disclosure:
        "You can see which sessions have been booked and whether they went ahead. You cannot read messages between your child and their specialist, and you cannot see their private journal.",
      sessions: appointments.map((a) =>
        serializeSession({
          id: a.id,
          status: a.status,
          mode: a.mode,
          feeInr: a.feeInr,
          isFreeSession: a.isFreeSession,
          startsAt: a.availability.startsAt,
          specialistName: a.specialist.displayName,
          hasThread: a.thread !== null,
        }),
      ),
    });
  }),
);

/**
 * Issue or refresh a guardian access link.
 *
 * Authenticated member action rather than something a guardian can trigger, so a
 * link can never be minted for somebody else's account.
 */
guardianRouter.post(
  "/access-link",
  authenticate,
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const profile = await prisma.userProfile.findUnique({
      where: { userId },
      select: { id: true, guardianEmail: true, isMinor: true },
    });

    if (!profile?.isMinor || !profile.guardianEmail) {
      throw badRequest(
        "Guardian access applies only to accounts for members under 18 with a guardian email on file.",
      );
    }

    // Sent by the mailer rather than returned in the response: the token is a
    // credential, and handing it to the member would let them view what their
    // guardian sees — harmless, but it would also mean the member holds the link.
    const { issueGuardianAccessLink } = await import("../services/auth.service.js");
    await issueGuardianAccessLink(profile.id);

    await recordAudit({
      actorId: userId,
      action: "guardian.access_link_issued",
      entityType: "UserProfile",
      entityId: profile.id,
    });

    return ok(res, {
      message: `A guardian access link has been sent to ${profile.guardianEmail}.`,
    });
  }),
);
