import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@auracare/database";
import { ZodError } from "zod";
import { AppError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";
import { isProd } from "../config/env.js";

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({
    success: false,
    error: { code: "NOT_FOUND", message: "That endpoint does not exist." },
  });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error({ err, path: req.path }, err.message);
    }
    return res.status(err.statusCode).json({
      success: false,
      error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) },
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Please check the highlighted fields",
        details: err.issues.map((i) => ({ field: i.path.join(".") || "form", message: i.message })),
      },
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const target = Array.isArray(err.meta?.target) ? (err.meta?.target as string[]).join(", ") : "value";
      return res.status(409).json({
        success: false,
        error: { code: "CONFLICT", message: `That ${target} is already in use.` },
      });
    }
    if (err.code === "P2025") {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "We couldn't find that record." },
      });
    }
  }

  /**
   * A rejected CORS origin arrives here as a plain Error thrown by the `cors`
   * middleware. Reporting it as a 500 was actively misleading: the client sees
   * "something went wrong on our side" and assumes the server is broken, when
   * the cause is a configuration mismatch in the origin allowlist. 403 names
   * the real problem, and stays vague enough not to confirm what is allowed.
   */
  if (err instanceof Error && err.message === "Not allowed by CORS") {
    logger.warn({ path: req.path, method: req.method, origin: req.headers.origin }, "Blocked by CORS");
    return res.status(403).json({
      success: false,
      error: { code: "ORIGIN_NOT_ALLOWED", message: "This origin is not allowed to access the API." },
    });
  }

  logger.error({ err, path: req.path, method: req.method }, "Unhandled error");
  return res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message: "Something went wrong on our side. Please try again.",
      ...(isProd ? {} : { details: err instanceof Error ? err.message : String(err) }),
    },
  });
}

/** Wrap async handlers so rejected promises reach the error handler. */
export function asyncHandler<T extends Request = Request>(
  fn: (req: T, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: T, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
