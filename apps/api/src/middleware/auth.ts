import type { NextFunction, Request, Response } from "express";
import { prisma } from "@auracare/database";
import type { AccountStatus, AgeBand, Role } from "@auracare/shared-types";
import { forbidden, unauthorized, accountSuspended } from "../lib/errors.js";
import { verifyAccessToken } from "../lib/tokens.js";

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  accountStatus: AccountStatus;
  emailVerified: boolean;
  ageBand: AgeBand;
  isMinor: boolean;
  displayName: string;
  avatarUrl: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7).trim();
  return null;
}

/**
 * Authenticate a request. Loads fresh user state from the database so that
 * suspensions, role changes and deletions take effect immediately rather than
 * waiting for token expiry.
 */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractBearer(req);
    if (!token) return next(unauthorized());

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      return next(unauthorized("Your session has expired. Please sign in again."));
    }

    if (payload.type !== "access") return next(unauthorized());

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: { profile: true },
    });

    if (!user || user.deletedAt) return next(unauthorized("This account is no longer available."));
    if (user.accountStatus === "suspended") return next(accountSuspended());
    if (!user.profile) return next(unauthorized("Profile is incomplete."));

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role as Role,
      accountStatus: user.accountStatus as AccountStatus,
      emailVerified: Boolean(user.emailVerifiedAt),
      ageBand: user.profile.ageBand as AgeBand,
      isMinor: user.profile.isMinor,
      displayName: user.profile.displayName,
      avatarUrl: user.profile.avatarUrl,
    };
    return next();
  } catch (error) {
    return next(error);
  }
}

/** Optional auth: attaches user when present, but never blocks. */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = extractBearer(req);
  if (!token) return next();
  try {
    const payload = verifyAccessToken(token);
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, include: { profile: true } });
    if (user && !user.deletedAt && user.accountStatus !== "suspended" && user.profile) {
      req.user = {
        id: user.id,
        email: user.email,
        role: user.role as Role,
        accountStatus: user.accountStatus as AccountStatus,
        emailVerified: Boolean(user.emailVerifiedAt),
        ageBand: user.profile.ageBand as AgeBand,
        isMinor: user.profile.isMinor,
        displayName: user.profile.displayName,
        avatarUrl: user.profile.avatarUrl,
      };
    }
  } catch {
    // Ignore invalid tokens for optional routes
  }
  return next();
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    return next();
  };
}

export const requireAdmin = requireRole("super_admin");
export const requireModerator = requireRole("moderator", "super_admin");
export const requireSpecialist = requireRole("specialist", "super_admin");

/** Restricted or suspended accounts cannot create content. */
export function requireActive(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(unauthorized());
  if (req.user.accountStatus !== "active") {
    return next(forbidden("Your account is currently restricted from posting. You can still report content."));
  }
  return next();
}

export function requireVerifiedEmail(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(unauthorized());
  if (!req.user.emailVerified) {
    return next(forbidden("Please verify your email address to continue."));
  }
  return next();
}
