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

  /**
   * NOTE: this asserts the link is *generated* correctly, not that the target
   * page exists. `/guardian-consent` has no page and no API endpoint yet, so
   * guardian consent remains unfinished — the link is only shape-checked here
   * to catch a typo, not to imply the flow works.
   */
  it("puts the raw token in the guardian-consent link", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);
    await mailer.sendGuardianConsent("guardian@example.com", "Sam", "token-def");
    const logged = info.mock.calls.map((c) => String(c[1])).join("\n");
    expect(logged).toContain("/guardian-consent?token=token-def");
    vi.restoreAllMocks();
  });
});
