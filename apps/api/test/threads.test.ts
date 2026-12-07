import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import type { Express } from "express";

/**
 * Specialist ↔ member chat and meeting links.
 *
 * The point of these tests is not that messaging works — it is that a third party
 * cannot read or write someone else's conversation. That is the whole safeguard:
 * a thread exists only because an appointment exists, and only the two people on
 * that appointment can touch it.
 */
let app: Express;
let prisma: typeof import("@auracare/database").prisma;

const PASSWORD = "Str0ngPassword!";

/**
 * These tests need several distinct participants (a member, their specialist, an
 * unrelated member, an unrelated specialist, a moderator). Creating a fresh user
 * per case would sign in more than the auth limiter permits — 20 logins per 15
 * minutes — so the accounts are created once and reused, and each case gets its
 * own appointment instead.
 */
interface Actor {
  email: string;
  userId: string;
  specialistId?: string;
}

const actors: Record<string, Actor> = {};

async function createActor(
  key: string,
  role: "user" | "specialist" | "moderator",
  displayName: string,
) {
  const hash = await bcrypt.hash(PASSWORD, 4);
  const user = await prisma.user.create({
    data: {
      email: `${key}@example.com`,
      passwordHash: hash,
      role,
      emailVerifiedAt: new Date(),
      profile: {
        create: { displayName, dateOfBirth: new Date("1992-01-01"), ageBand: "adult" },
      },
      memberships: { create: { tier: "plus", status: "active" } },
      notificationPref: { create: {} },
    },
  });

  let specialistId: string | undefined;
  if (role === "specialist") {
    const sp = await prisma.specialist.create({
      data: {
        userId: user.id,
        displayName: `Dr ${displayName}`,
        headline: "Testing specialist",
        bio: "Seeded for tests.",
        status: "verified",
        isDemo: false,
        verifiedAt: new Date(),
      },
    });
    specialistId = sp.id;
  }

  actors[key] = { email: user.email, userId: user.id, specialistId };
  return actors[key];
}

/** An appointment in a given state between two pooled actors. */
async function seedAppointment(
  memberKey = "member",
  specialistKey = "specialist",
  status: "requested" | "confirmed" = "confirmed",
) {
  const member = actors[memberKey]!;
  const specialist = actors[specialistKey]!;

  const startsAt = new Date(Date.now() + 3 * 864e5 + Math.floor(Math.random() * 864e5));
  const availability = await prisma.specialistAvailability.create({
    data: {
      specialistId: specialist.specialistId!,
      startsAt,
      endsAt: new Date(startsAt.getTime() + 50 * 60_000),
      isBooked: true,
    },
  });

  const appointment = await prisma.appointment.create({
    data: {
      specialistId: specialist.specialistId!,
      userId: member.userId,
      availabilityId: availability.id,
      status,
      feeInr: 1500,
      paymentStatus: "pending",
    },
  });

  return { member, specialistUser: specialist, appointment };
}

/**
 * An actor deliberately outside the conversation under test. The pool holds one
 * spare member and one spare specialist for exactly this purpose.
 */
async function makeThirdParty(role: "user" | "moderator") {
  const key = role === "user" ? "member2" : "moderator";
  return signIn(actors[key]!.email);
}

/** A second, unrelated specialist — must not reach the first one's thread. */
async function makeOtherSpecialist() {
  return signIn(actors["other-specialist"]!.email);
}

const tokenCache = new Map<string, string>();

/**
 * Sign in once per user.
 *
 * The auth limiter permits 20 logins per 15 minutes per IP, so re-authenticating
 * for every case would exhaust it and fail with a 429 unrelated to the behaviour
 * under test.
 */
async function signIn(email: string) {
  const cached = tokenCache.get(email);
  if (cached) return cached;
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email, password: PASSWORD })
    .expect(200);
  const token = res.body.data.tokens.accessToken as string;
  tokenCache.set(email, token);
  return token;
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

  // Pool created once: see the note above on the auth rate limiter.
  await createActor("member", "user", "Pool Member");
  await createActor("member2", "user", "Second Member");
  await createActor("specialist", "specialist", "Pool Specialist");
  await createActor("other-specialist", "specialist", "Unrelated Specialist");
  await createActor("moderator", "moderator", "Pool Moderator");
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("opening a thread", () => {
  it("creates a thread for a confirmed appointment", async () => {
    const { member, appointment } = await seedAppointment("member", "specialist", "confirmed");
    const token = await signIn(member.email);

    const res = await request(app)
      .post("/api/threads")
      .set("Authorization", `Bearer ${token}`)
      .send({ appointmentId: appointment.id })
      .expect(201);

    expect(res.body.data.appointmentId).toBe(appointment.id);
    expect(res.body.data.iAmMember).toBe(true);
    expect(res.body.data.closed).toBe(false);
  });

  it("refuses a thread before the booking is confirmed", async () => {
    const { member, appointment } = await seedAppointment("member", "specialist", "requested");
    const token = await signIn(member.email);

    await request(app)
      .post("/api/threads")
      .set("Authorization", `Bearer ${token}`)
      .send({ appointmentId: appointment.id })
      .expect(400);
  });

  it("returns the same thread when reopened rather than duplicating", async () => {
    const { member, appointment } = await seedAppointment("member", "specialist", "confirmed");
    const token = await signIn(member.email);

    const first = await request(app)
      .post("/api/threads")
      .set("Authorization", `Bearer ${token}`)
      .send({ appointmentId: appointment.id })
      .expect(201);

    const second = await request(app)
      .post("/api/threads")
      .set("Authorization", `Bearer ${token}`)
      .send({ appointmentId: appointment.id })
      .expect(200);

    expect(second.body.data.id).toBe(first.body.data.id);
  });
});

describe("access control", () => {
  it("blocks an unrelated member from reading the thread", async () => {
    const { member, appointment } = await seedAppointment("member", "specialist", "confirmed");
    const token = await signIn(member.email);
    const opened = await request(app)
      .post("/api/threads")
      .set("Authorization", `Bearer ${token}`)
      .send({ appointmentId: appointment.id })
      .expect(201);

    const outsider = await makeThirdParty("user");
    await request(app)
      .get(`/api/threads/${opened.body.data.id}/messages`)
      .set("Authorization", `Bearer ${outsider}`)
      .expect(403);
  });

  it("blocks an unrelated member from posting into the thread", async () => {
    const { member, appointment } = await seedAppointment("member", "specialist", "confirmed");
    const token = await signIn(member.email);
    const opened = await request(app)
      .post("/api/threads")
      .set("Authorization", `Bearer ${token}`)
      .send({ appointmentId: appointment.id })
      .expect(201);

    const outsider = await makeThirdParty("user");
    await request(app)
      .post(`/api/threads/${opened.body.data.id}/messages`)
      .set("Authorization", `Bearer ${outsider}`)
      .send({ body: "I should not be here" })
      .expect(403);
  });

  it("blocks a different specialist from the thread", async () => {
    const { member, appointment } = await seedAppointment("member", "specialist", "confirmed");
    const token = await signIn(member.email);
    const opened = await request(app)
      .post("/api/threads")
      .set("Authorization", `Bearer ${token}`)
      .send({ appointmentId: appointment.id })
      .expect(201);

    const other = await makeOtherSpecialist();
    await request(app)
      .get(`/api/threads/${opened.body.data.id}/messages`)
      .set("Authorization", `Bearer ${other}`)
      .expect(403);
  });

  it("blocks a member from the moderator transcript route", async () => {
    const { member, appointment } = await seedAppointment("member", "specialist", "confirmed");
    const token = await signIn(member.email);
    const opened = await request(app)
      .post("/api/threads")
      .set("Authorization", `Bearer ${token}`)
      .send({ appointmentId: appointment.id })
      .expect(201);

    await request(app)
      .get(`/api/threads/admin/${opened.body.data.id}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(403);
  });
});

describe("messaging", () => {
  it("lets both sides exchange messages and keeps them separate", async () => {
    const { member, specialistUser, appointment } = await seedAppointment("member", "specialist", "confirmed");
    const memberToken = await signIn(member.email);
    const specialistToken = await signIn(specialistUser.email);

    const opened = await request(app)
      .post("/api/threads")
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ appointmentId: appointment.id })
      .expect(201);
    const threadId = opened.body.data.id;

    await request(app)
      .post(`/api/threads/${threadId}/messages`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ body: "I have a question before our session." })
      .expect(201);

    await request(app)
      .post(`/api/threads/${threadId}/messages`)
      .set("Authorization", `Bearer ${specialistToken}`)
      .send({ body: "Of course — what would you like to know?" })
      .expect(201);

    const asMember = await request(app)
      .get(`/api/threads/${threadId}/messages`)
      .set("Authorization", `Bearer ${memberToken}`)
      .expect(200);
    expect(asMember.body.data).toHaveLength(2);
    expect(asMember.body.data[0].mine).toBe(true);
    expect(asMember.body.data[1].mine).toBe(false);

    // The same thread viewed by the specialist inverts `mine`.
    const asSpecialist = await request(app)
      .get(`/api/threads/${threadId}/messages`)
      .set("Authorization", `Bearer ${specialistToken}`)
      .expect(200);
    expect(asSpecialist.body.data[0].mine).toBe(false);
  });

  it("supports the `after` cursor so polling does not resend history", async () => {
    const { member, appointment } = await seedAppointment("member", "specialist", "confirmed");
    const token = await signIn(member.email);
    const opened = await request(app)
      .post("/api/threads")
      .set("Authorization", `Bearer ${token}`)
      .send({ appointmentId: appointment.id })
      .expect(201);
    const threadId = opened.body.data.id;

    const first = await request(app)
      .post(`/api/threads/${threadId}/messages`)
      .set("Authorization", `Bearer ${token}`)
      .send({ body: "one" })
      .expect(201);

    await new Promise((r) => setTimeout(r, 15));
    await request(app)
      .post(`/api/threads/${threadId}/messages`)
      .set("Authorization", `Bearer ${token}`)
      .send({ body: "two" })
      .expect(201);

    const delta = await request(app)
      .get(`/api/threads/${threadId}/messages`)
      .query({ after: first.body.data.createdAt })
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(delta.body.data).toHaveLength(1);
    expect(delta.body.data[0].body).toBe("two");
  });

  it("rejects messages once the window has closed", async () => {
    const { member, appointment } = await seedAppointment("member", "specialist", "confirmed");
    const token = await signIn(member.email);
    const opened = await request(app)
      .post("/api/threads")
      .set("Authorization", `Bearer ${token}`)
      .send({ appointmentId: appointment.id })
      .expect(201);

    await prisma.specialistThread.update({
      where: { id: opened.body.data.id },
      data: { closesAt: new Date(Date.now() - 60_000) },
    });

    const res = await request(app)
      .post(`/api/threads/${opened.body.data.id}/messages`)
      .set("Authorization", `Bearer ${token}`)
      .send({ body: "too late" })
      .expect(403);
    expect(res.body.error.code).toBe("THREAD_CLOSED");
  });

  it("marks messages read for the recipient only", async () => {
    const { member, specialistUser, appointment } = await seedAppointment("member", "specialist", "confirmed");
    const memberToken = await signIn(member.email);
    const specialistToken = await signIn(specialistUser.email);
    const opened = await request(app)
      .post("/api/threads")
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ appointmentId: appointment.id })
      .expect(201);
    const threadId = opened.body.data.id;

    await request(app)
      .post(`/api/threads/${threadId}/messages`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ body: "hello" })
      .expect(201);

    const res = await request(app)
      .post(`/api/threads/${threadId}/read`)
      .set("Authorization", `Bearer ${specialistToken}`)
      .expect(200);
    expect(res.body.data.marked).toBe(1);
  });
});

describe("moderator access", () => {
  it("lets a moderator read the transcript and audits the read", async () => {
    const { member, appointment } = await seedAppointment("member", "specialist", "confirmed");
    const token = await signIn(member.email);
    const opened = await request(app)
      .post("/api/threads")
      .set("Authorization", `Bearer ${token}`)
      .send({ appointmentId: appointment.id })
      .expect(201);
    await request(app)
      .post(`/api/threads/${opened.body.data.id}/messages`)
      .set("Authorization", `Bearer ${token}`)
      .send({ body: "Sensitive but auditable" })
      .expect(201);

    const mod = await makeThirdParty("moderator");
    const res = await request(app)
      .get(`/api/threads/admin/${opened.body.data.id}`)
      .set("Authorization", `Bearer ${mod}`)
      .expect(200);

    expect(res.body.data.messages).toHaveLength(1);
    expect(res.body.data.messages[0].body).toBe("Sensitive but auditable");

    const audit = await prisma.auditLog.findFirst({
      where: { action: "thread.admin_viewed", entityId: opened.body.data.id },
    });
    expect(audit).not.toBeNull();
  });
});

describe("meeting link", () => {
  it("lets the owning specialist publish an https link and notifies the member", async () => {
    const { member, specialistUser, appointment } = await seedAppointment("member", "specialist", "confirmed");
    const token = await signIn(specialistUser.email);

    const res = await request(app)
      .patch(`/api/appointments/${appointment.id}/meeting-link`)
      .set("Authorization", `Bearer ${token}`)
      .send({ meetingUrl: "https://meet.example.com/abc-defg-hij" })
      .expect(200);

    expect(res.body.data.meetingUrl).toBe("https://meet.example.com/abc-defg-hij");

    // The member must see it, or the link is useless.
    const memberToken = await signIn(member.email);
    const mine = await request(app)
      .get("/api/appointments/me")
      .set("Authorization", `Bearer ${memberToken}`)
      .expect(200);
    expect(mine.body.data[0].meetingUrl).toBe("https://meet.example.com/abc-defg-hij");

    const note = await prisma.notification.findFirst({
      where: { userId: member.userId, title: "Your session link is ready" },
    });
    expect(note).not.toBeNull();
  });

  it("refuses a non-https link", async () => {
    const { specialistUser, appointment } = await seedAppointment("member", "specialist", "confirmed");
    const token = await signIn(specialistUser.email);

    for (const meetingUrl of [
      "http://meet.example.com/insecure",
      "javascript:alert(1)",
      "meet.example.com/no-scheme",
    ]) {
      await request(app)
        .patch(`/api/appointments/${appointment.id}/meeting-link`)
        .set("Authorization", `Bearer ${token}`)
        .send({ meetingUrl })
        .expect(400);
    }
  });

  it("refuses a different specialist", async () => {
    const { appointment } = await seedAppointment("member", "specialist", "confirmed");
    const other = await makeOtherSpecialist();

    await request(app)
      .patch(`/api/appointments/${appointment.id}/meeting-link`)
      .set("Authorization", `Bearer ${other}`)
      .send({ meetingUrl: "https://meet.example.com/hijacked" })
      .expect(403);
  });

  it("refuses a member", async () => {
    const { member, appointment } = await seedAppointment("member", "specialist", "confirmed");
    const token = await signIn(member.email);

    await request(app)
      .patch(`/api/appointments/${appointment.id}/meeting-link`)
      .set("Authorization", `Bearer ${token}`)
      .send({ meetingUrl: "https://meet.example.com/self-serve" })
      .expect(403);
  });
});
