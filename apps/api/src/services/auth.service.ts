import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { prisma } from "@auracare/database";
import type { AuthSession, Role } from "@auracare/shared-types";
import { env } from "../config/env.js";
import {
  accountRestricted,
  conflict,
  unauthorized,
  badRequest,
  accountSuspended,
  AppError,
} from "../lib/errors.js";
import { hashIdentifier, randomToken, sha256 } from "../lib/crypto.js";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../lib/tokens.js";
import { ageBandFromDob } from "../lib/age.js";
import { mailer } from "../lib/mailer.js";
import { toPublicUser } from "../lib/serializers.js";
import { recordAudit } from "../lib/auditLog.js";
import { logger } from "../lib/logger.js";

const BCRYPT_ROUNDS = 12;
const MAX_FAILED_LOGINS = 8;
const LOCK_MINUTES = 15;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
  dateOfBirth: string;
  acceptedTerms: boolean;
  acceptedPrivacy: boolean;
  guardianEmail?: string;
  isGuardianConsent?: boolean;
  ip?: string;
  userAgent?: string;
}

export async function register(input: RegisterInput): Promise<AuthSession> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw conflict("An account with this email already exists. Try signing in instead.");
  }

  const dob = new Date(input.dateOfBirth);
  const { ageBand, isMinor } = ageBandFromDob(dob);

  if (ageBand === "under_13") {
    throw badRequest("AuraCare does not currently offer accounts to children under 13.", [
      { field: "dateOfBirth", message: "You must be at least 13 to create an account." },
    ]);
  }

  const passwordHash = await hashPassword(input.password);
  const emailVerifyToken = randomToken(32);
  /*
   * The guardian gets their own single-use token.
   *
   * This previously reused `emailVerifyToken`, which meant whichever party
   * clicked first spent it and the second was rejected — and it handed the
   * member a credential capable of granting their own guardian's consent.
   */
  const guardianConsentToken = isMinor ? randomToken(32) : null;

  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      role: "user",
      emailVerifyToken: sha256(emailVerifyToken),
      emailVerifyExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
      profile: {
        create: {
          displayName: input.displayName,
          dateOfBirth: dob,
          ageBand,
          isMinor,
          guardianEmail: isMinor ? input.guardianEmail : null,
          /*
           * Always null at registration, regardless of `input.isGuardianConsent`.
           *
           * That flag came straight from the request body, so a minor could
           * assert their own guardian's consent and the server would record it
           * as given without the guardian ever being contacted. Consent is now
           * only ever written by the guardian opening the emailed link.
           */
          guardianConsentGivenAt: null,
          guardianConsentToken: guardianConsentToken ? sha256(guardianConsentToken) : null,
          guardianConsentExpires: guardianConsentToken
            ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
            : null,
        },
      },
      memberships: { create: { tier: "free", status: "active" } },
      notificationPref: { create: {} },
      consents: {
        createMany: {
          data: [
            { kind: "terms", granted: true, documentVersion: "2026-01", ipHash: hashIdentifier(input.ip) },
            { kind: "privacy", granted: true, documentVersion: "2026-01", ipHash: hashIdentifier(input.ip) },
            ...(isMinor
              ? [
                  {
                    // Pending, not granted. The guardian's own action flips
                    // this; see grantGuardianConsent().
                    kind: "guardian" as const,
                    granted: false,
                    documentVersion: "2026-01",
                    ipHash: hashIdentifier(input.ip),
                  },
                ]
              : []),
          ],
        },
      },
    },
    include: { profile: true },
  });

  /**
   * Both emails are best-effort, and independently so.
   *
   * The account is already committed at this point. Letting a delivery failure
   * propagate would return a 500 for a registration that actually succeeded,
   * and a retry would then be rejected as a duplicate email — the member would
   * have an account they cannot verify and no way to discover why.
   *
   * The two sends are separate try blocks on purpose. They were previously
   * nested, so a failure sending the member their own verification email also
   * skipped the guardian consent email entirely — the one message that unblocks
   * a minor's account. One provider hiccup then left both parties with nothing.
   */
  try {
    await mailer.sendEmailVerification(user.email, emailVerifyToken, input.displayName);
  } catch (err) {
    logger.error(
      { err, userId: user.id, configuredFrom: mailer.senderAddress() },
      "[auth] verification email failed; account created, member can request a resend",
    );
  }

  if (isMinor && input.guardianEmail && guardianConsentToken) {
    try {
      await mailer.sendGuardianConsent(
        input.guardianEmail,
        input.displayName,
        guardianConsentToken,
      );
    } catch (err) {
      /*
       * The guardian token is already stored, so `/auth/resend-guardian-consent`
       * recovers from this without the member losing their account.
       */
      logger.error(
        { err, userId: user.id, configuredFrom: mailer.senderAddress() },
        "[auth] guardian consent email failed at registration; member can request a resend",
      );
    }
  }

  await recordAudit({
    actorId: user.id,
    action: "auth.register",
    entityType: "User",
    entityId: user.id,
    metadata: { ageBand, isMinor },
    ipHash: hashIdentifier(input.ip),
  });

  return issueSession(user.id, user.role as Role, {
    ip: input.ip,
    userAgent: input.userAgent,
    user: toPublicUser(user),
  });
}

interface LoginInput {
  email: string;
  password: string;
  ip?: string;
  userAgent?: string;
}

export async function login(input: LoginInput): Promise<AuthSession> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: { profile: true },
  });

  // Constant-ish work regardless of whether the account exists
  const dummyHash = "$2a$12$C6UzMDM.H6dfI/f/IKcEeO7c1z1Zf4Fv0N9Ew7dJ0o0uY0o0u0o0u";
  const passwordOk = await verifyPassword(input.password, user?.passwordHash ?? dummyHash);

  if (!user || !passwordOk) {
    if (user) {
      const failed = user.failedLoginCount + 1;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: failed,
          lockedUntil: failed >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCK_MINUTES * 60_000) : undefined,
        },
      });
    }
    throw unauthorized("Email or password is incorrect.");
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw unauthorized(`Too many failed attempts. Try again in ${LOCK_MINUTES} minutes.`);
  }
  if (user.deletedAt) {
    throw unauthorized("This account is no longer available.");
  }
  if (user.accountStatus === "suspended") {
    throw accountSuspended();
  }
  if (user.accountStatus === "deactivated") {
    throw unauthorized("This account has been deactivated.");
  }
  if (!user.profile) {
    throw unauthorized("This account is incomplete. Please contact support.");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date(), lastActiveAt: new Date() },
  });

  await recordAudit({
    actorId: user.id,
    action: "auth.login",
    entityType: "User",
    entityId: user.id,
    ipHash: hashIdentifier(input.ip),
  });

  return issueSession(user.id, user.role as Role, {
    ip: input.ip,
    userAgent: input.userAgent,
    user: toPublicUser(user),
  });
}

interface IssueOptions {
  ip?: string;
  userAgent?: string;
  user: AuthSession["user"];
  familyId?: string;
}

async function issueSession(userId: string, role: Role, options: IssueOptions): Promise<AuthSession> {
  const familyId = options.familyId ?? crypto.randomUUID();
  const { token: accessToken, expiresIn } = signAccessToken(userId, role);

  // Refresh token: JWT carries identity, but only the hash is persisted so a
  // database leak cannot be replayed as a session.
  const jti = crypto.randomUUID();
  const refreshToken = signRefreshToken({ sub: userId, jti, familyId });
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: sha256(refreshToken),
      familyId,
      expiresAt,
      userAgent: options.userAgent?.slice(0, 200) ?? null,
      ipHash: hashIdentifier(options.ip),
    },
  });

  return {
    user: options.user,
    tokens: { accessToken, refreshToken, expiresIn },
  };
}

/**
 * Rotate a refresh token. If a token that has already been rotated is presented
 * again, we treat it as theft and revoke the whole token family.
 */
export async function refreshSession(
  refreshToken: string,
  meta: { ip?: string; userAgent?: string },
): Promise<AuthSession> {
  let claims;
  try {
    claims = verifyRefreshToken(refreshToken);
  } catch {
    throw unauthorized("Your session has expired. Please sign in again.");
  }

  const tokenHash = sha256(refreshToken);
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });

  if (!stored) {
    // Token is structurally valid but unknown — possible forged or purged token
    await prisma.refreshToken.updateMany({
      where: { familyId: claims.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw unauthorized("Your session is no longer valid. Please sign in again.");
  }

  if (stored.revokedAt || stored.replacedByHash) {
    // Reuse of a rotated token → revoke the entire family
    logger.warn({ userId: stored.userId, familyId: stored.familyId }, "Refresh token reuse detected");
    await prisma.refreshToken.updateMany({
      where: { familyId: stored.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await recordAudit({
      actorId: stored.userId,
      action: "auth.refresh_reuse_detected",
      entityType: "RefreshToken",
      entityId: stored.id,
      metadata: { familyId: stored.familyId },
      ipHash: hashIdentifier(meta.ip),
    });
    throw unauthorized("For your security, this session has been ended. Please sign in again.");
  }

  if (stored.expiresAt < new Date()) {
    throw unauthorized("Your session has expired. Please sign in again.");
  }

  const user = await prisma.user.findUnique({
    where: { id: stored.userId },
    include: { profile: true },
  });
  if (!user || user.deletedAt || user.accountStatus === "suspended" || !user.profile) {
    throw unauthorized("This account is no longer available.");
  }
  if (user.accountStatus === "restricted") {
    // Restriction limits actions, not read access — issue the session.
  }

  const session = await issueSession(user.id, user.role as Role, {
    ip: meta.ip,
    userAgent: meta.userAgent,
    user: toPublicUser(user),
    familyId: stored.familyId,
  });

  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date(), replacedByHash: sha256(session.tokens.refreshToken) },
  });

  return session;
}

export async function logout(refreshToken: string | undefined, userId?: string) {
  if (refreshToken) {
    const tokenHash = sha256(refreshToken);
    const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (stored) {
      await prisma.refreshToken.updateMany({
        where: { familyId: stored.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
  }
  if (userId) {
    await recordAudit({ actorId: userId, action: "auth.logout", entityType: "User", entityId: userId });
  }
}

export async function logoutAllDevices(userId: string) {
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await recordAudit({ actorId: userId, action: "auth.logout_all", entityType: "User", entityId: userId });
}

export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email }, include: { profile: true } });
  // Always behave identically so the endpoint cannot enumerate accounts
  if (!user || user.deletedAt) return;

  const token = randomToken(32);
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });

  try {
    await mailer.sendPasswordReset(user.email, token, user.profile?.displayName ?? "there");
  } catch (error) {
    /*
     * A failed send must not change the response.
     *
     * This endpoint deliberately answers identically whether or not the account
     * exists, so an attacker cannot use it to discover who has an AuraCare
     * account. Letting a delivery failure surface as 500 or 502 breaks that
     * guarantee outright: an unknown address returns the generic success and a
     * real one returns an error, which is a working account oracle on a platform
     * that holds mental-health accounts for minors.
     *
     * The token is already persisted, so the link is valid if the message does
     * eventually arrive. The failure is logged for operators and swallowed for
     * the caller.
     */
    logger.error(
      { err: error, configuredFrom: mailer.senderAddress() },
      "[auth] password reset email failed to send",
    );
  }
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const tokenHash = sha256(token);
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw badRequest("This reset link is invalid or has expired. Request a new one.");
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash, failedLoginCount: 0, lockedUntil: null },
    }),
    prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    // Password change ends every existing session
    prisma.refreshToken.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  await recordAudit({
    actorId: record.userId,
    action: "auth.password_reset",
    entityType: "User",
    entityId: record.userId,
  });
}

export async function verifyEmail(token: string): Promise<void> {
  const tokenHash = sha256(token);
  const user = await prisma.user.findFirst({
    where: { emailVerifyToken: tokenHash },
    select: { id: true, emailVerifyExpires: true },
  });

  if (!user || !user.emailVerifyExpires || user.emailVerifyExpires < new Date()) {
    throw badRequest("This verification link is invalid or has expired.");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerifiedAt: new Date(), emailVerifyToken: null, emailVerifyExpires: null },
  });
  await recordAudit({ actorId: user.id, action: "auth.email_verified", entityType: "User", entityId: user.id });
}

export async function resendVerification(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { profile: true } });
  if (!user) throw unauthorized();
  if (user.emailVerifiedAt) throw conflict("Your email is already verified.");
  if (user.accountStatus === "restricted") throw accountRestricted();

  const token = randomToken(32);
  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerifyToken: sha256(token), emailVerifyExpires: new Date(Date.now() + 24 * 60 * 60 * 1000) },
  });

  /*
   * A delivery failure is a 502, not a 500.
   *
   * The token is already stored, so the request partly succeeded; the member
   * needs to know the email did not go out and to try again, rather than see a
   * generic server error that reads like the whole request was malformed.
   *
   * Unlike forgot-password this endpoint is authenticated, so naming the cause
   * cannot enumerate accounts — the caller already knows their own address.
   */
  try {
    await mailer.sendEmailVerification(user.email, token, user.profile?.displayName ?? "there");
  } catch (err) {
    logger.error(
      { err, userId, configuredFrom: mailer.senderAddress() },
      "[auth] resend verification email failed",
    );
    throw new AppError(
      502,
      "EMAIL_DELIVERY_FAILED",
      "We could not send the verification email just now. Please try again in a moment.",
    );
  }
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw unauthorized();
  const ok = await verifyPassword(currentPassword, user.passwordHash);
  if (!ok) throw badRequest("Your current password is incorrect.", [{ field: "currentPassword", message: "Incorrect password" }]);
  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  await logoutAllDevices(userId);
}

/**
 * Details shown to a guardian before they decide.
 *
 * Deliberately minimal: the guardian is a third party who has not authenticated,
 * so this exposes only the member's display name and the fact that consent is
 * pending. No email address, date of birth or age band is returned — enough to
 * recognise the request, not enough to identify the child further.
 */
export async function describeGuardianConsent(
  token: string,
): Promise<{ displayName: string; status: "pending" | "granted" | "expired" }> {
  const tokenHash = sha256(token);
  const profile = await prisma.userProfile.findFirst({
    where: { guardianConsentToken: tokenHash },
    select: {
      displayName: true,
      guardianConsentGivenAt: true,
      guardianConsentExpires: true,
    },
  });

  if (!profile) {
    throw badRequest("This consent link is invalid. Ask the member to send a new one.");
  }
  if (profile.guardianConsentGivenAt) {
    return { displayName: profile.displayName, status: "granted" };
  }
  if (!profile.guardianConsentExpires || profile.guardianConsentExpires < new Date()) {
    return { displayName: profile.displayName, status: "expired" };
  }
  return { displayName: profile.displayName, status: "pending" };
}

/**
 * Records guardian consent.
 *
 * This is the only place `guardianConsentGivenAt` is ever written, so the value
 * always corresponds to a guardian opening an emailed link. Registration used to
 * copy a client-supplied flag here, which let a minor assert their own consent.
 *
 * The token is cleared on success, making the link single-use: a guardian cannot
 * later revoke by revisiting, and a leaked link cannot be replayed.
 */
export async function grantGuardianConsent(
  token: string,
  ip?: string,
): Promise<{ displayName: string }> {
  const tokenHash = sha256(token);
  const profile = await prisma.userProfile.findFirst({
    where: { guardianConsentToken: tokenHash },
    select: {
      id: true,
      userId: true,
      displayName: true,
      guardianConsentGivenAt: true,
      guardianConsentExpires: true,
    },
  });

  if (!profile) {
    throw badRequest("This consent link is invalid. Ask the member to send a new one.");
  }
  if (profile.guardianConsentGivenAt) {
    return { displayName: profile.displayName };
  }
  if (!profile.guardianConsentExpires || profile.guardianConsentExpires < new Date()) {
    throw badRequest("This consent link has expired. Ask the member to send a new one.");
  }

  const now = new Date();
  await prisma.$transaction([
    prisma.userProfile.update({
      where: { id: profile.id },
      data: {
        guardianConsentGivenAt: now,
        guardianConsentToken: null,
        guardianConsentExpires: null,
      },
    }),
    /*
     * Flip the pending consent record rather than inserting a second row: the
     * registration-time row is the record that consent was requested, and this
     * updates its outcome. Audit history is separate and append-only.
     */
    prisma.consentRecord.updateMany({
      where: { userId: profile.userId, kind: "guardian" },
      data: { granted: true, ipHash: hashIdentifier(ip) },
    }),
  ]);

  await recordAudit({
    actorId: profile.userId,
    action: "auth.guardian_consent_granted",
    entityType: "UserProfile",
    entityId: profile.id,
    metadata: { via: "guardian-link" },
    ipHash: hashIdentifier(ip),
  });

  return { displayName: profile.displayName };
}

/**
 * Re-issues a guardian consent email for the signed-in member.
 *
 * Needed because the token expires and the email may be lost or filtered. Without
 * this, a minor whose guardian never received the link would be locked out of
 * posting permanently with no way to recover.
 */
export async function resendGuardianConsent(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  if (!user || !user.profile) throw unauthorized();
  if (!user.profile.isMinor) return;
  if (user.profile.guardianConsentGivenAt) throw conflict("Guardian consent has already been recorded.");
  if (!user.profile.guardianEmail) {
    throw badRequest("There is no guardian email on this account.");
  }

  const token = randomToken(32);
  await prisma.userProfile.update({
    where: { id: user.profile.id },
    data: {
      guardianConsentToken: sha256(token),
      guardianConsentExpires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  /*
   * A delivery failure must not surface as a 500 here.
   *
   * The token is already stored, so the request has partially succeeded; the
   * caller needs to know the email did not go out rather than receive a generic
   * server error. Providers also reject some recipient domains outright (Resend
   * refuses example.com), which is a caller-fixable condition, not a crash.
   */
  try {
    await mailer.sendGuardianConsent(
      user.profile.guardianEmail,
      user.profile.displayName,
      token,
    );
  } catch (err) {
    logger.error(
      { err, userId },
      "[auth] guardian consent email failed to send on resend",
    );
    throw new AppError(
      502,
      "EMAIL_DELIVERY_FAILED",
      "We couldn't send the consent email. Please check the guardian address, or contact us.",
    );
  }
}

/**
 * Issue a guardian's read-only session-visibility link.
 *
 * Kept separate from `resendGuardianConsent` because the two credentials do
 * different things and have different lifetimes: consent is single-use and proves
 * approval, while this link is recurring and only lets a guardian see whether
 * sessions happened. Reusing one token for both would mean a guardian had to
 * re-consent every time they wanted to check a schedule.
 *
 * The token is stored hashed and returned to nobody — it goes out by email only.
 */
export async function issueGuardianAccessLink(profileId: string): Promise<void> {
  const profile = await prisma.userProfile.findUnique({
    where: { id: profileId },
    select: { id: true, displayName: true, guardianEmail: true, isMinor: true },
  });
  if (!profile) throw badRequest("No profile found for this account.");
  if (!profile.isMinor || !profile.guardianEmail) {
    throw badRequest("Guardian access applies only to members under 18.");
  }

  const token = randomToken(32);
  await prisma.userProfile.update({
    where: { id: profile.id },
    data: {
      guardianAccessToken: sha256(token),
      guardianAccessExpires: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    },
  });

  /*
   * A delivery failure must not become a 500.
   *
   * The token is already stored, so the request partly succeeded; the caller needs
   * to know the email did not go out. Providers also reject some recipient domains
   * outright (Resend refuses example.com), which is a caller-fixable condition.
   */
  try {
    await mailer.sendGuardianAccess(profile.guardianEmail, profile.displayName, token);
  } catch (err) {
    logger.error({ err, profileId }, "[guardian] access link email failed to send");
    throw new AppError(
      502,
      "EMAIL_DELIVERY_FAILED",
      "We couldn't email the guardian link. Check the guardian address on your account, or contact us.",
    );
  }
}
