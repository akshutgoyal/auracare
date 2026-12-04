import type { ErrorCode } from "@auracare/shared-types";

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode | string;
  readonly details?: unknown;
  readonly isOperational = true;

  constructor(statusCode: number, code: ErrorCode | string, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace?.(this, AppError);
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new AppError(400, "VALIDATION_ERROR", message, details);

export const unauthorized = (message = "You need to sign in to continue") =>
  new AppError(401, "UNAUTHORIZED", message);

export const forbidden = (message = "You do not have permission to do that") =>
  new AppError(403, "FORBIDDEN", message);

export const notFound = (message = "We couldn't find that") => new AppError(404, "NOT_FOUND", message);

export const conflict = (message: string, details?: unknown) =>
  new AppError(409, "CONFLICT", message, details);

export const tooManyRequests = (message = "Too many attempts. Please try again shortly.") =>
  new AppError(429, "RATE_LIMITED", message);

export const accountSuspended = () =>
  new AppError(403, "ACCOUNT_SUSPENDED", "This account has been suspended. Contact support for help.");

export const accountRestricted = (message = "This account is restricted from this action.") =>
  new AppError(403, "ACCOUNT_RESTRICTED", message);

export const ageRestricted = (message = "This content isn't available for your age group.") =>
  new AppError(403, "AGE_RESTRICTED", message);

export const consentRequired = (message = "Consent is required before continuing.") =>
  new AppError(403, "CONSENT_REQUIRED", message);

/** An optional integration is not configured on this deployment. */
export const notConfigured = (message = "This feature is not available on this server.") =>
  new AppError(503, "NOT_CONFIGURED", message);
