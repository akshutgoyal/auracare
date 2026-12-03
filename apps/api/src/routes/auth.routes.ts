import { Router } from "express";
import { prisma } from "@auracare/database";
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  refreshSchema,
} from "@auracare/validation";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import { authenticate } from "../middleware/auth.js";
import { authLimiter, registerLimiter } from "../middleware/rateLimit.js";
import { ok, created, noContent } from "../lib/http.js";
import { unauthorized } from "../lib/errors.js";
import { REFRESH_COOKIE, refreshCookieOptions } from "../lib/tokens.js";
import { toPublicUser } from "../lib/serializers.js";
import {
  register,
  login,
  refreshSession,
  logout,
  requestPasswordReset,
  resetPassword,
  verifyEmail,
  resendVerification,
} from "../services/auth.service.js";

export const authRouter: Router = Router();

function setRefreshCookie(res: import("express").Response, token: string) {
  res.cookie(REFRESH_COOKIE, token, refreshCookieOptions());
}

function clearRefreshCookie(res: import("express").Response) {
  const opts = refreshCookieOptions();
  res.clearCookie(REFRESH_COOKIE, { ...opts, maxAge: undefined });
}

authRouter.post(
  "/register",
  registerLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const session = await register({
      ...req.body,
      ip: req.ip,
      userAgent: req.headers["user-agent"],
    });
    setRefreshCookie(res, session.tokens.refreshToken);
    return created(res, session);
  }),
);

authRouter.post(
  "/login",
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const session = await login({
      ...req.body,
      ip: req.ip,
      userAgent: req.headers["user-agent"],
    });
    setRefreshCookie(res, session.tokens.refreshToken);
    return ok(res, session);
  }),
);

authRouter.post(
  "/refresh",
  validate(refreshSchema),
  asyncHandler(async (req, res) => {
    const token = (req.cookies?.[REFRESH_COOKIE] as string | undefined) ?? req.body.refreshToken;
    if (!token) throw unauthorized("No active session.");
    const session = await refreshSession(token, {
      ip: req.ip,
      userAgent: req.headers["user-agent"],
    });
    setRefreshCookie(res, session.tokens.refreshToken);
    return ok(res, session);
  }),
);

authRouter.post(
  "/logout",
  asyncHandler(async (req, res) => {
    const token = (req.cookies?.[REFRESH_COOKIE] as string | undefined) ?? req.body?.refreshToken;
    await logout(token, req.user?.id);
    clearRefreshCookie(res);
    return noContent(res);
  }),
);

authRouter.get(
  "/me",
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.user!.id },
      include: { profile: true },
    });
    return ok(res, toPublicUser(user));
  }),
);

authRouter.post(
  "/forgot-password",
  authLimiter,
  validate(forgotPasswordSchema),
  asyncHandler(async (req, res) => {
    await requestPasswordReset(req.body.email);
    // Identical response whether or not the account exists
    return ok(res, { message: "If that email is registered, a reset link is on its way." });
  }),
);

authRouter.post(
  "/reset-password",
  authLimiter,
  validate(resetPasswordSchema),
  asyncHandler(async (req, res) => {
    await resetPassword(req.body.token, req.body.password);
    return ok(res, { message: "Your password has been updated. Please sign in." });
  }),
);

authRouter.post(
  "/verify-email",
  validate(verifyEmailSchema),
  asyncHandler(async (req, res) => {
    await verifyEmail(req.body.token);
    return ok(res, { message: "Email verified. Welcome to AuraCare." });
  }),
);

authRouter.post(
  "/resend-verification",
  authenticate,
  authLimiter,
  asyncHandler(async (req, res) => {
    await resendVerification(req.user!.id);
    return ok(res, { message: "Verification email sent." });
  }),
);
