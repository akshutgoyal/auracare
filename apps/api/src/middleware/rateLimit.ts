import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import type { Request } from "express";

/**
 * Key rate limits by authenticated user when available, otherwise by IP.
 * ipKeyGenerator normalises IPv6 addresses to a /64 subnet so users cannot
 * bypass limits by rotating addresses within their allocation.
 */
const userOrIp = (req: Request) =>
  req.user?.id ? `user:${req.user.id}` : `ip:${ipKeyGenerator(req.ip ?? "unknown")}`;

const ipOnly = (req: Request) => ipKeyGenerator(req.ip ?? "unknown");

export const generalLimiter = rateLimit({
  windowMs: 60_000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: ipOnly,
  message: { success: false, error: { code: "RATE_LIMITED", message: "Too many requests. Please slow down." } },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  keyGenerator: ipOnly,
  message: {
    success: false,
    error: { code: "RATE_LIMITED", message: "Too many sign-in attempts. Please wait 15 minutes and try again." },
  },
});

export const registerLimiter = rateLimit({
  windowMs: 60 * 60_000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: ipOnly,
  message: {
    success: false,
    error: { code: "RATE_LIMITED", message: "Too many accounts created from this device. Please try again later." },
  },
});

export const writeLimiter = rateLimit({
  windowMs: 60_000,
  limit: 40,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: userOrIp,
  message: {
    success: false,
    error: { code: "RATE_LIMITED", message: "You're posting quickly. Please pause for a moment." },
  },
});

export const reportLimiter = rateLimit({
  windowMs: 60 * 60_000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: userOrIp,
  message: {
    success: false,
    error: { code: "RATE_LIMITED", message: "You've submitted several reports. Our team is reviewing them." },
  },
});
