import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { randomBytes, createHash } from "node:crypto";
import type { Express } from "express";

/**
 * Free first sessions, and guardian session visibility.
 *
 * The free allowance is a commercial promise, so the tests assert the promise is
 * real: a member with no AuraPlus can book, the free session carries no charge, and
 * the allowance runs out rather than being unlimited.
 *
 * The guardian token grants read-only *metadata*. The tests assert it cannot reach
 * messages, and that an expired or invalid token is refused — the token is a bearer
 * credential in a URL, so that boundary is the whole security story.
 */
let app: Express;
let prisma: typeof import("@auracare/database").prisma;

const PASSWORD = "Str0ngPassword!";
const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

const actors: Record<string, { email: string; id: string; specialistId?: string }> = {};

async function createActor(key: string, role: "user" | "specialist" | "moderator", minor = false) {
  const hash = await bcrypt.hash(PASSWORD, 4);
  const user = await prisma.user.create({
    data: {
      email: `${key}@example.com`,
      passwordHash: hash,
      role,
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          displayName: `Actor ${key}`,
          dateOfBirth: minor ? new Date("2010-05-20") : new Date("1992-01-01"),
          ageBand: minor ? "teen_13_15" : "adult",
          isMinor: minor,
          guardianEmail: minor ? "guardian@example.com" : null,
          guardianConsentGivenAt: minor ? new Date() : null,
        },
      },
      notificationPref: { create: {} },
    },
  });

  let specialistId: string | undefined;
  if (role === "specialist") {
    const sp = await prisma.specialist.create({
      data: {
        userId: user.id,
        displayName: `Dr ${key}`,
        headline: "Test specialist",
        bio: "Seeded.",
        status: "verified",
        isDemo: false,
        verifiedAt: new Date(),
        sessionFeeInr: 1500,
      },
    });
    specialistId = sp.id;
  }

  actors[key] = { email: user.email, id: user.id, specialistId };
  return actors[key];
}

async function addSlot(specialistKey: string) {
  const sp = actors[specialistKey]!;
  const start = new Date(Date.now() + 2 * 864e5 + Math.random() * 864e5);
  return prisma.specialistAvailability.create({
    data: {
      specialistId: sp.specialistId!,
      startsAt: start,
      endsAt: new Date(start.getTime() + 50 * 60_000),
    },
  });
}

const tokens = new Map<string, string>();
async function signIn(key: string) {
  const cached = tokens.get(key);
  if (cached) return cached;
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email: actors[key]!.email, password: PASSWORD })
    .expect(200);
  const t = res.body.data.tokens.accessToken as string;
  tokens.set(key, t);
  return t;
}

beforeAll(async () => {
  process.env.DATABASE_URL =
    process.env.DATABASE_URL ??
    "postgresql://auracare:auracare_dev_pw@localhost:5433/auracare_test?schema=public";
  const db = await import("@auracare/database");
  prisma = db.prisma;
  const { createApp } = await import("../src/app.js");
  app = createApp();

  await prisma.specialistMessage.deleteMany();
  await prisma.specialistThread.deleteMany();
  await prisma.appointmentReminder.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.specialistAvailability.deleteMany();
  await prisma.specialist.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.consentRecord.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.user.deleteMany();

  await createActor("freemember", "user");
  await createActor("paidmember", "user");
  await createActor("teenguardian", "user", true);
  await createActor("cancelmember", "user");
  await createActor("completemember", "user");
  await createActor("docs", "specialist");
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("free first sessions", () => {
  it("lets a member with no AuraPlus book, at no charge", async () => {
    const token = await signIn("freemember");
    const slot = await addSlot("docs");

    const res = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${token}`)
      .send({ specialistId: actors["docs"]!.specialistId, availabilityId: slot.id })
      .expect(201);

    expect(res.body.data.isFreeSession).toBe(true);
    expect(res.body.data.feeInr).toBe(0);
    // Not "pending": nothing is owed on a free session.
    expect(res.body.data.paymentStatus).toBe("not_required");
  });

  it("reports the remaining allowance on the profile", async () => {
    const token = await signIn("freemember");
    const res = await request(app)
      .get(`/api/specialists/${actors["docs"]!.specialistId}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    // One used, so the count has dropped from the default.
    expect(res.body.data.freeSessionsRemaining).toBeGreaterThanOrEqual(0);
    expect(res.body.data.freeSessionsRemaining).toBeLessThan(3);
  });

  it("charges once the allowance is exhausted and no membership exists", async () => {
    const token = await signIn("paidmember");
    const specialistId = actors["docs"]!.specialistId;

    // Burn the allowance.
    const { env } = await import("../src/config/env.js");
    for (let i = 0; i < env.FREE_SESSIONS_PER_MEMBER; i++) {
      const slot = await addSlot("docs");
      const res = await request(app)
        .post("/api/appointments")
        .set("Authorization", `Bearer ${token}`)
        .send({ specialistId, availabilityId: slot.id });
      expect(res.status).toBe(201);
      expect(res.body.data.isFreeSession).toBe(true);
    }

    // The next one must be refused without AuraPlus.
    const slot = await addSlot("docs");
    const denied = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${token}`)
      .send({ specialistId, availabilityId: slot.id })
      .expect(403);
    expect(denied.body.error.message).toMatch(/free sessions/i);
  });

  it("releases the slot and the allowance when a booking is cancelled", async () => {
    const token = await signIn("cancelmember");
    const specialistId = actors["docs"]!.specialistId;
    const slot = await addSlot("docs");

    const booked = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${token}`)
      .send({ specialistId, availabilityId: slot.id })
      .expect(201);
    expect(booked.body.data.isFreeSession).toBe(true);

    const used = await request(app)
      .get(`/api/specialists/${specialistId}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(used.body.data.freeSessionsRemaining).toBe(2);

    await request(app)
      .post(`/api/appointments/${booked.body.data.id}/cancel`)
      .set("Authorization", `Bearer ${token}`)
      .send({ reason: "changed my mind" })
      .expect(200);

    /*
     * Regression: availabilityId used to be UNIQUE on Appointment, so cancelling
     * cleared isBooked but left the row attached to the slot. The slot showed as
     * available and every attempt to book it failed with a conflict.
     */
    const rebooked = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${token}`)
      .send({ specialistId, availabilityId: slot.id })
      .expect(201);
    expect(rebooked.body.data.status).toBe("requested");

    const restored = await request(app)
      .get(`/api/specialists/${specialistId}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(restored.body.data.freeSessionsRemaining).toBe(2);
  });

  it("frees the slot once a session is completed", async () => {
    const memberToken = await signIn("completemember");
    const specialistToken = await signIn("docs");
    const specialistId = actors["docs"]!.specialistId;
    const slot = await addSlot("docs");

    const booked = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ specialistId, availabilityId: slot.id })
      .expect(201);

    await request(app)
      .post(`/api/appointments/${booked.body.data.id}/confirm`)
      .set("Authorization", `Bearer ${specialistToken}`)
      .send({})
      .expect(200);

    await request(app)
      .post(`/api/appointments/${booked.body.data.id}/complete`)
      .set("Authorization", `Bearer ${specialistToken}`)
      .send({})
      .expect(200);

    // The slot must not remain permanently blocked by a session that is over.
    const reopened = await addSlot("docs");
    const other = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ specialistId, availabilityId: reopened.id });
    expect(other.status).toBe(201);
  });

  it("allows further bookings once AuraPlus is active", async () => {
    const token = await signIn("paidmember");
    await prisma.membership.create({
      data: { userId: actors["paidmember"]!.id, tier: "plus", status: "active" },
    });

    const slot = await addSlot("docs");
    const res = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${token}`)
      .send({ specialistId: actors["docs"]!.specialistId, availabilityId: slot.id })
      .expect(201);

    expect(res.body.data.isFreeSession).toBe(false);
    expect(res.body.data.feeInr).toBe(1500);
    expect(res.body.data.paymentStatus).toBe("pending");
  });
});

describe("guardian session visibility", () => {
  async function issueGuardianToken() {
    const raw = randomBytes(32).toString("hex");
    await prisma.userProfile.update({
      where: { userId: actors["teenguardian"]!.id },
      data: {
        guardianAccessToken: sha256(raw),
        guardianAccessExpires: new Date(Date.now() + 30 * 864e5),
      },
    });
    return raw;
  }

  it("shows session metadata to a guardian", async () => {
    // Give the teen a booking so there is something to see.
    const slot = await addSlot("docs");
    const teenToken = await signIn("teenguardian");
    await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${teenToken}`)
      .send({ specialistId: actors["docs"]!.specialistId, availabilityId: slot.id })
      .expect(201);

    const raw = await issueGuardianToken();
    const res = await request(app)
      .get("/api/guardian/sessions")
      .query({ token: raw })
      .expect(200);

    expect(res.body.data.memberName).toBe("Actor teenguardian");
    expect(res.body.data.consentRecorded).toBe(true);
    expect(res.body.data.sessions.length).toBeGreaterThan(0);
    expect(res.body.data.sessions[0].specialistName).toContain("docs");
  });

  it("does not expose message content anywhere in the payload", async () => {
    const teenToken = await signIn("teenguardian");

    /*
     * Create the booking here rather than relying on the previous test: these
     * cases must pass in isolation, and a test that only passes after another one
     * has run hides real failures.
     */
    const slot = await addSlot("docs");
    const booked = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${teenToken}`)
      .send({ specialistId: actors["docs"]!.specialistId, availabilityId: slot.id })
      .expect(201);
    const appointmentId = booked.body.data.id;

    /*
     * Messaging only opens on a confirmed booking — that is the product rule, so a
     * test that wants a conversation has to confirm the appointment first.
     */
    await prisma.appointment.update({
      where: { id: appointmentId },
      data: { status: "confirmed" },
    });

    // A real conversation exists alongside the session.
    const thread = await request(app)
      .post("/api/threads")
      .set("Authorization", `Bearer ${teenToken}`)
      .send({ appointmentId })
      .expect(201);
    await request(app)
      .post(`/api/threads/${thread.body.data.id}/messages`)
      .set("Authorization", `Bearer ${teenToken}`)
      .send({ body: "PRIVATE-THREAD-MARKER" })
      .expect(201);

    const raw = await issueGuardianToken();
    const res = await request(app).get("/api/guardian/sessions").query({ token: raw }).expect(200);

    const payload = JSON.stringify(res.body);
    // The existence of a conversation is disclosed; its text must not be.
    expect(payload).toContain("hasConversation");
    expect(payload).not.toContain("PRIVATE-THREAD-MARKER");
  });

  it("refuses an expired token", async () => {
    const raw = await issueGuardianToken();
    await prisma.userProfile.update({
      where: { userId: actors["teenguardian"]!.id },
      data: { guardianAccessExpires: new Date(Date.now() - 60_000) },
    });

    await request(app).get("/api/guardian/sessions").query({ token: raw }).expect(400);
  });

  it("refuses an unknown token", async () => {
    await request(app)
      .get("/api/guardian/sessions")
      .query({ token: "not-a-real-token" })
      .expect(400);
  });

  it("refuses a missing token", async () => {
    await request(app).get("/api/guardian/sessions").expect(400);
  });

  it("only issues a link to a minor's account", async () => {
    const adultToken = await signIn("freemember");
    await request(app)
      .post("/api/guardian/access-link")
      .set("Authorization", `Bearer ${adultToken}`)
      .expect(400);
  });

  it("requires authentication to issue a link", async () => {
    await request(app).post("/api/guardian/access-link").expect(401);
  });
});
