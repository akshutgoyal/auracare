import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import type { Express } from "express";

/**
 * CORS allowlist behaviour.
 *
 * Regression cover for a production outage: the deployed origins were entered
 * with a trailing slash ("https://example.vercel.app/"), while browsers send the
 * `Origin` header without one. The exact string comparison therefore rejected
 * every browser request from the site, and because a rejection was surfaced
 * through the generic error handler it appeared as HTTP 500 "something went
 * wrong on our side" — pointing at the server rather than the configuration.
 *
 * The origins below deliberately include trailing slashes so the normalisation
 * in `corsOrigins` is exercised.
 */
describe("CORS", () => {
  let app: Express;

  beforeAll(async () => {
    process.env.WEB_ORIGIN = "https://auracare-roan.vercel.app/";
    process.env.ADMIN_ORIGIN = "https://auracare-admin-taupe.vercel.app/";
    const { createApp } = await import("../src/app.js");
    app = createApp();
  });

  const preflight = (origin: string) =>
    request(app)
      .options("/api/auth/login")
      .set("Origin", origin)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type");

  it("accepts the website origin despite a trailing slash in the config", async () => {
    const res = await preflight("https://auracare-roan.vercel.app");
    expect(res.status).toBe(204);
    expect(res.headers["access-control-allow-origin"]).toBe("https://auracare-roan.vercel.app");
  });

  it("accepts the admin origin despite a trailing slash in the config", async () => {
    const res = await preflight("https://auracare-admin-taupe.vercel.app");
    expect(res.status).toBe(204);
    expect(res.headers["access-control-allow-origin"]).toBe(
      "https://auracare-admin-taupe.vercel.app",
    );
  });

  it("allows credentials so the refresh cookie can be sent", async () => {
    const res = await preflight("https://auracare-roan.vercel.app");
    expect(res.headers["access-control-allow-credentials"]).toBe("true");
  });

  /**
   * A rejected origin must report 403. Reporting 500 made a configuration
   * mistake indistinguishable from an application crash in monitoring.
   */
  it("rejects an unknown origin with 403, not 500", async () => {
    const res = await preflight("https://evil.example.com");
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("ORIGIN_NOT_ALLOWED");
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
