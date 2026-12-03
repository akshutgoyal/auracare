import type { NextFunction, Request, RequestHandler, Response } from "express";
import { authenticate } from "../middleware/auth.js";
import { forbidden, unauthorized } from "../lib/errors.js";

/**
 * Financial, platform-settings and content data is Super Admin only.
 * Moderators must never receive these endpoints.
 *
 * Exported as a middleware chain so every consumer is guaranteed to be
 * authenticated first — a role check without authentication is a bypass.
 */
const guard = (req: Request, _res: Response, next: NextFunction) => {
  if (!req.user) return next(unauthorized());
  if (req.user.role !== "super_admin") {
    return next(forbidden("This area is restricted to Super Admins."));
  }
  return next();
};

export const seniorAdminOnly: RequestHandler[] = [authenticate, guard];
