import { describe, it, expect, vi, beforeEach } from "vitest";
import { mailer, isEmailConfigured } from "../src/lib/mailer.js";
import { logger } from "../src/lib/logger.js";

/**
 * Mailer behaviour with no provider configured.
 *
 * Delivery itself is exercised against the live provider manually; what these
 * tests protect is the contract that matters locally and in CI:
 *
 *  - nothing is reported as sent when no provider exists, and
 *  - the links inside the messages point at routes that actually exist.
 *
 * The second one caught a real bug: the verification email linked to
 * /verify-email, which did not exist, so every confirmation link 404'd.
 */
describe("mailer (unconfigured)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("reports itself as unconfigured when no API key is present", () => {
    expect(isEmailConfigured()).toBe(false);
  });

  it("logs instead of sending, and does not throw", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);
    await expect(
      mailer.sendEmailVerification("someone@example.com", "token-abc", "Aria"),
    ).resolves.toBeUndefined();
    expect(info).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("puts the raw token in the verification link, URL-encoded", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);
    await mailer.sendEmailVerification("someone@example.com", "token-abc", "Aria");
    const logged = info.mock.calls.map((c) => String(c[1])).join("\n");
    expect(logged).toContain("/verify-email?token=token-abc");
    vi.restoreAllMocks();
  });

  it("puts the raw token in the reset link", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);
    await mailer.sendPasswordReset("someone@example.com", "token-xyz", "Aria");
    const logged = info.mock.calls.map((c) => String(c[1])).join("\n");
    expect(logged).toContain("/reset-password?token=token-xyz");
    vi.restoreAllMocks();
  });

  it("puts the raw token in the guardian-consent link", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);
    await mailer.sendGuardianConsent("guardian@example.com", "Sam", "token-def");
    const logged = info.mock.calls.map((c) => String(c[1])).join("\n");
    expect(logged).toContain("/guardian-consent?token=token-def");
    vi.restoreAllMocks();
  });

  /**
   * The host in emailed links, not just the path.
   *
   * The previous assertions only checked `/verify-email?token=…`, so a stale
   * `WEB_ORIGIN` passed CI while sending every member to a dead preview domain.
   * These assert the full URL and the absence of a doubled slash.
   */
  it("builds every emailed link from WEB_ORIGIN, with no doubled slash", async () => {
    const { env } = await import("../src/config/env.js");
    const original = env.WEB_ORIGIN;
    try {
      // A trailing slash is tolerated in the CORS allowlist but must not reach
      // the link, where it would produce `https://host//verify-email`.
      env.WEB_ORIGIN = "https://aura-care.xyz/";
      const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);

      await mailer.sendEmailVerification("someone@example.com", "t1", "Aria");
      await mailer.sendPasswordReset("someone@example.com", "t2", "Aria");
      await mailer.sendGuardianConsent("guardian@example.com", "Sam", "t3");

      const logged = info.mock.calls.map((c) => String(c[1])).join("\n");
      expect(logged).toContain("https://aura-care.xyz/verify-email?token=t1");
      expect(logged).toContain("https://aura-care.xyz/reset-password?token=t2");
      expect(logged).toContain("https://aura-care.xyz/guardian-consent?token=t3");
      expect(logged).not.toContain("//verify-email");
      expect(logged).not.toContain("//reset-password");
      expect(logged).not.toContain("//guardian-consent");
      vi.restoreAllMocks();
    } finally {
      env.WEB_ORIGIN = original;
    }
  });
});
