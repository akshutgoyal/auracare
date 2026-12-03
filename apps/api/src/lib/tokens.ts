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

export function refreshCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/api/auth",
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    domain: env.NODE_ENV === "production" ? env.COOKIE_DOMAIN : undefined,
  };
}
