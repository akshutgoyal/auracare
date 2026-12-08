import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import request from "supertest";
import type { Express } from "express";

let app: Express;
let prisma: typeof import("@auracare/database").prisma;

const PASSWORD = "Str0ngPassword!";

async function resetDb() {
  await prisma.moderationCase.deleteMany();
  await prisma.report.deleteMany();
  await prisma.reaction.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.post.deleteMany();
  await prisma.communityModerator.deleteMany();
  await prisma.communityMembership.deleteMany();
  await prisma.community.deleteMany();
  await prisma.userBadge.deleteMany();
  await prisma.auraPointsTransaction.deleteMany();
  await prisma.badge.deleteMany();
  await prisma.wellbeingCheckIn.deleteMany();
  await prisma.journalEntry.deleteMany();
  await prisma.reflectionPrompt.deleteMany();
  await prisma.appointmentReminder.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.specialistAvailability.deleteMany();
  await prisma.specialistCredential.deleteMany();
  await prisma.specialist.deleteMany();
  await prisma.workshopRegistration.deleteMany();
  await prisma.workshop.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.notificationPreference.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.consentRecord.deleteMany();
  await prisma.userBlock.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.user.deleteMany();
}

function dobForAge(age: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - age);
  return d.toISOString().slice(0, 10);
}

async function registerUser(email: string, age = 22, displayName = "Test Member") {
  const res = await request(app).post("/api/auth/register").send({
    email,
    password: PASSWORD,
    displayName,
    dateOfBirth: dobForAge(age),
    acceptedTerms: true,
    acceptedPrivacy: true,
    ...(age < 18 ? { guardianEmail: `guardian.${email}`, isGuardianConsent: true } : {}),
  });
  return res;
}

beforeAll(async () => {
  process.env.DATABASE_URL =
    process.env.DATABASE_URL ??
    "postgresql://auracare:auracare_dev_pw@localhost:5433/auracare_test?schema=public";
  const db = await import("@auracare/database");
  prisma = db.prisma;
  const { createApp } = await import("../src/app.js");
  app = createApp();
  await resetDb();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Authentication", () => {
  it("registers a new adult account and returns a session", async () => {
    const res = await registerUser("adult1@test.dev", 24, "Adult One");
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe("adult1@test.dev");
    expect(res.body.data.user.ageBand).toBe("adult");
    expect(res.body.data.tokens.accessToken).toBeTruthy();
    // Password material must never be returned
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
  });

  it("assigns teen age bands and requires guardian email", async () => {
    const withoutGuardian = await request(app).post("/api/auth/register").send({
      email: "teen-noguardian@test.dev",
      password: PASSWORD,
      displayName: "Teen",
      dateOfBirth: dobForAge(15),
      acceptedTerms: true,
      acceptedPrivacy: true,
    });
    expect(withoutGuardian.status).toBe(400);

    const res = await registerUser("teen15@test.dev", 15, "Teen Fifteen");
    expect(res.status).toBe(201);
    expect(res.body.data.user.ageBand).toBe("teen_13_15");
  });

  it("refuses registration for children under 13", async () => {
    const res = await request(app).post("/api/auth/register").send({
      email: "child@test.dev",
      password: PASSWORD,
      displayName: "Child",
      dateOfBirth: dobForAge(11),
      acceptedTerms: true,
      acceptedPrivacy: true,
      guardianEmail: "guardian@test.dev",
    });
    expect(res.status).toBe(400);
  });

  it("rejects duplicate emails and weak passwords", async () => {
    const dup = await registerUser("adult1@test.dev", 24);
    expect(dup.status).toBe(409);

    const weak = await request(app).post("/api/auth/register").send({
      email: "weak@test.dev",
      password: "short",
      displayName: "Weak",
      dateOfBirth: dobForAge(22),
      acceptedTerms: true,
      acceptedPrivacy: true,
    });
    expect(weak.status).toBe(400);
  });

  it("answers forgot-password identically when delivery fails", async () => {
    /*
     * Regression for an account-enumeration leak.
     *
     * The reset endpoint promises the same response whether or not an address is
     * registered. When the mailer threw, a real account produced a 500 while an
     * unknown one produced the generic 200 — a working oracle for discovering who
     * has an account. Delivery failures are now logged and swallowed.
     */
    const mailerModule = await import("../src/lib/mailer.js");
    const original = mailerModule.mailer.sendPasswordReset.bind(mailerModule.mailer);
    const spy = vi
      .spyOn(mailerModule.mailer, "sendPasswordReset")
      .mockRejectedValue(new Error("provider rejected the recipient"));

    const realAccount = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "adult1@test.dev" });
    const unknownAccount = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "nobody@test.dev" });

    expect(realAccount.status).toBe(200);
    expect(unknownAccount.status).toBe(200);
    expect(realAccount.body.data.message).toBe(unknownAccount.body.data.message);

    spy.mockRestore();
    expect(original).toBeTruthy();
  });

  it("still registers when both verification emails fail", async () => {
    /*
     * Register commits the account before sending mail, so a provider outage
     * must not turn a successful signup into a 500 — a retry would then be
     * rejected as a duplicate email and the member would be stuck.
     */
    const mailerModule = await import("../src/lib/mailer.js");
    const verifySpy = vi
      .spyOn(mailerModule.mailer, "sendEmailVerification")
      .mockRejectedValue(new Error("provider down"));
    const consentSpy = vi
      .spyOn(mailerModule.mailer, "sendGuardianConsent")
      .mockRejectedValue(new Error("provider down"));

    // Age 14, so a guardian email is required and the consent path runs.
    const res = await registerUser("mailfail-teen@test.dev", 14);

    // The account exists and the caller is signed in despite no mail going out.
    expect(res.status).toBe(201);
    expect(res.body.data.user.guardianPending).toBe(true);

    verifySpy.mockRestore();
    consentSpy.mockRestore();
  });

  it("sends the guardian email even when the member's own email fails", async () => {
    /*
     * These two sends used to share one try block, so a failure on the member's
     * verification email skipped the guardian consent email too — leaving a minor
     * blocked with nobody able to approve them.
     */
    const mailerModule = await import("../src/lib/mailer.js");
    const verifySpy = vi
      .spyOn(mailerModule.mailer, "sendEmailVerification")
      .mockRejectedValue(new Error("member address rejected"));
    const consentSpy = vi
      .spyOn(mailerModule.mailer, "sendGuardianConsent")
      .mockResolvedValue(undefined);

    const res = await registerUser("guardianstill-teen@test.dev", 15);

    expect(res.status).toBe(201);
    expect(consentSpy).toHaveBeenCalled();

    verifySpy.mockRestore();
    consentSpy.mockRestore();
  });

  it("reports resend-verification delivery failure as 502, not 500", async () => {
    /*
     * Authenticated, so naming the cause cannot enumerate accounts. A 500 here
     * reads as a broken request rather than an outage, and gives the member no
     * reason to retry.
     */
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "adult1@test.dev", password: PASSWORD });
    const token = login.body.data.tokens.accessToken;

    const mailerModule = await import("../src/lib/mailer.js");
    const spy = vi
      .spyOn(mailerModule.mailer, "sendEmailVerification")
      .mockRejectedValue(new Error("provider rejected the recipient"));

    const res = await request(app)
      .post("/api/auth/resend-verification")
      .set("Authorization", `Bearer ${token}`)
      .send({});

    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe("EMAIL_DELIVERY_FAILED");

    spy.mockRestore();
  });

  it("logs in, rejects wrong passwords, and never leaks account existence", async () => {
    const ok = await request(app)
      .post("/api/auth/login")
      .send({ email: "adult1@test.dev", password: PASSWORD });
    expect(ok.status).toBe(200);

    const bad = await request(app)
      .post("/api/auth/login")
      .send({ email: "adult1@test.dev", password: "WrongPassword1" });
    expect(bad.status).toBe(401);

    const unknown = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@test.dev", password: "WrongPassword1" });
    expect(unknown.status).toBe(401);
    // Identical message for both cases
    expect(unknown.body.error.message).toBe(bad.body.error.message);
  });

  it("rotates refresh tokens and detects reuse", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "adult1@test.dev", password: PASSWORD });
    const original = login.body.data.tokens.refreshToken;

    const first = await request(app).post("/api/auth/refresh").send({ refreshToken: original });
    expect(first.status).toBe(200);
    expect(first.body.data.tokens.refreshToken).not.toBe(original);

    // Replaying the rotated token is treated as theft → family revoked
    const replay = await request(app).post("/api/auth/refresh").send({ refreshToken: original });
    expect(replay.status).toBe(401);

    const afterReplay = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: first.body.data.tokens.refreshToken });
    expect(afterReplay.status).toBe(401);
  });

  it("supports a full password reset cycle and invalidates old sessions", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "adult1@test.dev", password: PASSWORD });
    const oldRefresh = login.body.data.tokens.refreshToken;

    const forgot = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "adult1@test.dev" });
    expect(forgot.status).toBe(200);

    // Read the token the mailer logged (dev mailer logs to stderr/stdout)
    const record = await prisma.passwordResetToken.findFirst({
      where: { user: { email: "adult1@test.dev" } },
      orderBy: { createdAt: "desc" },
    });
    expect(record).toBeTruthy();

    // The stored value is a hash, so exercise the service with a known token
    const { requestPasswordReset } = await import("../src/services/auth.service.js");
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "adult1@test.dev" } });
    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });

    // Recreate a known token through the service and capture via spy-free path:
    // insert a token whose hash we control
    const crypto = await import("node:crypto");
    const knownToken = crypto.randomBytes(32).toString("base64url");
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: crypto.createHash("sha256").update(knownToken).digest("hex"),
        expiresAt: new Date(Date.now() + 3600_000),
      },
    });

    const reset = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: knownToken, password: "N3wStr0ngPassword!" });
    expect(reset.status).toBe(200);

    const newLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "adult1@test.dev", password: "N3wStr0ngPassword!" });
    expect(newLogin.status).toBe(200);

    // Old refresh token family was revoked by the password change
    const stale = await request(app).post("/api/auth/refresh").send({ refreshToken: oldRefresh });
    expect(stale.status).toBe(401);

    // Restore the shared test password for later suites
    const u = await prisma.user.findUniqueOrThrow({ where: { email: "adult1@test.dev" } });
    const bcrypt = await import("bcryptjs");
    await prisma.user.update({
      where: { id: u.id },
      data: { passwordHash: await bcrypt.hash(PASSWORD, 10) },
    });
    void requestPasswordReset;
  });

  it("rejects unauthenticated access to protected routes", async () => {
    const res = await request(app).get("/api/users/me/profile");
    expect(res.status).toBe(401);
  });

  it("rejects tokens signed with a different secret", async () => {
    const jwt = await import("jsonwebtoken");
    const forged = jwt.default.sign(
      { sub: "00000000-0000-0000-0000-000000000000", role: "super_admin", type: "access" },
      "a-different-secret-value-that-is-32-chars",
      { issuer: "auracare", audience: "auracare-clients" },
    );
    const res = await request(app).get("/api/users/me/profile").set("Authorization", `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });
});

export { app, prisma, registerUser, resetDb, PASSWORD, dobForAge };
