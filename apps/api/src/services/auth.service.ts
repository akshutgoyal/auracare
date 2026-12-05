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
          guardianConsentGivenAt: isMinor && input.isGuardianConsent ? new Date() : null,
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
                    kind: "guardian" as const,
                    granted: Boolean(input.isGuardianConsent),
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
   * Email is best-effort here on purpose.
   *
   * The account is already committed at this point. Letting a delivery failure
   * propagate would return a 500 for a registration that actually succeeded,
   * and a retry would then be rejected as a duplicate email — the member would
   * have an account they cannot verify and no way to discover why.
   *
   * The account is unusable until verified, and `/auth/resend-verification`
   * exists to recover from exactly this, so the correct behaviour is to log
   * loudly and complete the registration.
   */
  try {
    await mailer.sendEmailVerification(user.email, emailVerifyToken, input.displayName);
    if (isMinor && input.guardianEmail) {
      await mailer.sendGuardianConsent(input.guardianEmail, input.displayName, emailVerifyToken);
    }
  } catch (err) {
    logger.error(
      { err, userId: user.id },
      "[auth] verification email failed; account created, member can request a resend",
    );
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
  await mailer.sendPasswordReset(user.email, token, user.profile?.displayName ?? "there");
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
    where: { id: userId },
    data: { emailVerifyToken: sha256(token), emailVerifyExpires: new Date(Date.now() + 24 * 60 * 60 * 1000) },
  });
  await mailer.sendEmailVerification(user.email, token, user.profile?.displayName ?? "there");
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
