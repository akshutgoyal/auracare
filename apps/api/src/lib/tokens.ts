import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import type { Role } from "@auracare/shared-types";

export interface AccessTokenPayload {
  sub: string;
  role: Role;
  type: "access";
}

export interface RefreshTokenClaims {
  sub: string;
  jti: string;
  familyId: string;
  type: "refresh";
}

export function signAccessToken(userId: string, role: Role): { token: string; expiresIn: number } {
  const token = jwt.sign({ sub: userId, role, type: "access" } satisfies AccessTokenPayload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TOKEN_TTL as SignOptions["expiresIn"],
    issuer: "auracare",
    audience: "auracare-clients",
  });
  const decoded = jwt.decode(token) as { exp?: number; iat?: number } | null;
  const expiresIn = decoded?.exp && decoded?.iat ? decoded.exp - decoded.iat : 900;
  return { token, expiresIn };
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: "auracare",
    audience: "auracare-clients",
  }) as AccessTokenPayload;
}

export function signRefreshToken(claims: Omit<RefreshTokenClaims, "type">): string {
  return jwt.sign({ ...claims, type: "refresh" } satisfies RefreshTokenClaims, env.JWT_REFRESH_SECRET, {
    expiresIn: `${env.REFRESH_TOKEN_TTL_DAYS}d` satisfies string as SignOptions["expiresIn"],
    issuer: "auracare",
    audience: "auracare-refresh",
  });
}

export function verifyRefreshToken(token: string): RefreshTokenClaims {
  return jwt.verify(token, env.JWT_REFRESH_SECRET, {
    issuer: "auracare",
    audience: "auracare-refresh",
  }) as RefreshTokenClaims;
}

export const REFRESH_COOKIE = "auracare_rt";

/**
 * Refresh cookie attributes.
 *
 * Two deployment shapes have to work:
 *
 * 1. Same site (website and API share a registrable domain, e.g.
 *    aura-care.xyz and aura-care.xyz/api). `lax` is correct and safest.
 * 2. Different sites (aura-care.onrender.com calling auracare-api.onrender.com).
 *    A `lax` cookie is simply not sent on that cross-site request, so refresh
 *    silently fails. Those deployments need `none` + `secure`.
 *
 * Configured rather than hardcoded because getting it wrong fails silently:
 * login appears to succeed and the next request 401s. See
 * docs/DEPLOYMENT.md §6.2.
 *
 * Note: `*.<platform>.com` hosts such as onrender.com are on the public suffix
 * list, so browsers reject a `domain` scoped to that apex. Leave COOKIE_DOMAIN
 * empty there and let the cookie bind to the API's own hostname.
 */
export function refreshCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: env.COOKIE_SAME_SITE,
    path: "/api/auth",
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    ...(env.NODE_ENV === "production" && env.COOKIE_DOMAIN
      ? { domain: env.COOKIE_DOMAIN }
      : {}),
  };
}
