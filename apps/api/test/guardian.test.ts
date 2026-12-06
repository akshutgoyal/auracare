import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Express } from "express";

/**
 * Guardian consent.
 *
 * Covers the full lifecycle and, more importantly, the two defects that made the
 * previous flow unsafe and unusable:
 *
 * 1. `isGuardianConsent` was accepted from the request body, so a minor could
 *    assert their own guardian's consent and have it recorded as given.
 * 2. The guardian link reused the member's email-verification token, which is
 *    single-use — whichever party clicked first spent it, so the guardian could
 *    be locked out by the member verifying their own email.
 */
let app: Express;
let prisma: typeof import("@auracare/database").prisma;

const PASSWORD = "Str0ngPassword!";
const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

/** An under-18 member with a guardian email and a live consent token. */
async function makeMinor(opts: { consentGiven?: boolean; expire?: boolean } = {}) {
  const token = randomBytes(32).toString("hex");
  const hash = await bcrypt.hash(PASSWORD, 4);
  const user = await prisma.user.create({
    data: {
      email: `minor-${randomBytes(4).toString("hex")}@example.com`,
      passwordHash: hash,
      role: "user",
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          displayName: "Teen Member",
          dateOfBirth: new Date("2010-05-20"),
          ageBand: "teen_13_15",
          isMinor: true,
          guardianEmail: "guardian@example.com",
          guardianConsentGivenAt: opts.consentGiven ? new Date() : null,
          guardianConsentToken: sha256(token),
          guardianConsentExpires: new Date(
            Date.now() + (opts.expire ? -60_000 : 7 * 24 * 60 * 60 * 1000),
          ),
        },
      },
      memberships: { create: { tier: "free", status: "active" } },
      notificationPref: { create: {} },
      consents: {
        createMany: {
          data: [
            { kind: "terms", granted: true, documentVersion: "2026-01" },
            { kind: "privacy", granted: true, documentVersion: "2026-01" },
            { kind: "guardian", granted: Boolean(opts.consentGiven), documentVersion: "2026-01" },
          ],
        },
      },
    },
    include: { profile: true },
  });
  return { user, token };
}

async function signIn(email: string) {
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email, password: PASSWORD })
    .expect(200);
  return res.body.data.tokens.accessToken as string;
}

beforeAll(async () => {
  process.env.DATABASE_URL =
    process.env.DATABASE_URL ??
    "postgresql://auracare:auracare_dev_pw@localhost:5433/auracare_test?schema=public";
  const db = await import("@auracare/database");
  prisma = db.prisma;
  const { createApp } = await import("../src/app.js");
  app = createApp();

  await prisma.auditLog.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.consentRecord.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("guardian consent link", () => {
  it("reports a pending request without granting it", async () => {
    const { token, user } = await makeMinor();

    const res = await request(app)
      .get("/api/auth/guardian-consent")
      .query({ token })
      .expect(200);

    expect(res.body.data.status).toBe("pending");
    expect(res.body.data.displayName).toBe("Teen Member");

    // Opening the link must not itself record consent.
    const after = await prisma.userProfile.findUnique({
      where: { userId: user.id },
    });
    expect(after?.guardianConsentGivenAt).toBeNull();
  });

  it("never discloses the member's email, date of birth or age band", async () => {
    const { token } = await makeMinor();
    const res = await request(app).get("/api/auth/guardian-consent").query({ token });

    const body = JSON.stringify(res.body);
    expect(body).not.toContain("minor-");
    expect(body).not.toContain("2010");
    expect(body).not.toContain("teen_13_15");
  });

  it("records consent and is single use", async () => {
    const { token, user } = await makeMinor();

    const first = await request(app)
      .post("/api/auth/guardian-consent")
      .send({ token })
      .expect(200);
    expect(first.body.data.displayName).toBe("Teen Member");

    const profile = await prisma.userProfile.findUnique({ where: { userId: user.id } });
    expect(profile?.guardianConsentGivenAt).not.toBeNull();
    // Token cleared so the link cannot be replayed.
    expect(profile?.guardianConsentToken).toBeNull();

    const consent = await prisma.consentRecord.findFirst({
      where: { userId: user.id, kind: "guardian" },
    });
    expect(consent?.granted).toBe(true);

    // The same link afterwards reports granted rather than granting again.
    const second = await request(app)
      .get("/api/auth/guardian-consent")
      .query({ token })
      .expect(400);
    expect(second.body.error).toBeDefined();
  });

  it("rejects an expired token", async () => {
    const { token } = await makeMinor({ expire: true });

    const status = await request(app)
      .get("/api/auth/guardian-consent")
      .query({ token })
      .expect(200);
    expect(status.body.data.status).toBe("expired");

    await request(app).post("/api/auth/guardian-consent").send({ token }).expect(400);
  });

  it("rejects an unknown token", async () => {
    await request(app)
      .get("/api/auth/guardian-consent")
      .query({ token: "not-a-real-token" })
      .expect(400);
    await request(app)
      .post("/api/auth/guardian-consent")
      .send({ token: "not-a-real-token" })
      .expect(400);
  });
});

describe("guardian consent enforcement", () => {
  it("blocks posting until the guardian consents, then allows it", async () => {
    const { token, user } = await makeMinor();
    const access = await signIn(user.email);

    // A minor without consent cannot create content.
    const blocked = await request(app)
      .post("/api/posts")
      .set("Authorization", `Bearer ${access}`)
      .send({ communityId: "00000000-0000-0000-0000-000000000000", title: "x", body: "y" })
      .set("X-Client", "auracare-mobile");
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).not.toBe("NOT_FOUND");
    expect(String(blocked.body.error.message)).toMatch(/guardian/i);

    await request(app).post("/api/auth/guardian-consent").send({ token }).expect(200);

    // Same request now passes the consent gate (it may still fail validation,
    // but no longer with the guardian message).
    const after = await request(app)
      .post("/api/posts")
      .set("Authorization", `Bearer ${access}`)
      .send({ communityId: "00000000-0000-0000-0000-000000000000", title: "x", body: "y" })
      .set("X-Client", "auracare-mobile");
    expect(String(after.body?.error?.message ?? "")).not.toMatch(/guardian/i);
  });

  it("does not restrict an adult who has no guardian", async () => {
    const hash = await bcrypt.hash(PASSWORD, 4);
    const adult = await prisma.user.create({
      data: {
        email: `adult-${randomBytes(4).toString("hex")}@example.com`,
        passwordHash: hash,
        role: "user",
        emailVerifiedAt: new Date(),
        profile: {
          create: {
            displayName: "Adult",
            dateOfBirth: new Date("1990-01-01"),
            ageBand: "adult",
            isMinor: false,
          },
        },
        memberships: { create: { tier: "free", status: "active" } },
        notificationPref: { create: {} },
      },
    });
    const access = await signIn(adult.email);
    const res = await request(app)
      .post("/api/posts")
      .set("Authorization", `Bearer ${access}`)
      .send({ communityId: "00000000-0000-0000-0000-000000000000", title: "x", body: "y" })
      .set("X-Client", "auracare-mobile");
    expect(String(res.body?.error?.message ?? "")).not.toMatch(/guardian/i);
  });
});

describe("registration cannot self-assert guardian consent", () => {
  it("ignores isGuardianConsent supplied by the client", async () => {
    const email = `selfconsent-${randomBytes(4).toString("hex")}@example.com`;
    await request(app)
      .post("/api/auth/register")
      .send({
        email,
        password: PASSWORD,
        displayName: "Sneaky Teen",
        dateOfBirth: "2010-05-20",
        acceptedTerms: true,
        acceptedPrivacy: true,
        guardianEmail: "guardian@example.com",
        // The old flow trusted this. It must have no effect.
        isGuardianConsent: true,
      })
      .expect(201);

    const user = await prisma.user.findUnique({
      where: { email },
      include: { profile: true },
    });
    expect(user?.profile?.guardianConsentGivenAt).toBeNull();
    expect(user?.profile?.guardianConsentToken).not.toBeNull();

    const consent = await prisma.consentRecord.findFirst({
      where: { userId: user!.id, kind: "guardian" },
    });
    expect(consent?.granted).toBe(false);
  });
});
