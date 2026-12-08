import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import type { Express } from "express";

/**
 * Account deletion, for members and for specialists.
 *
 * The member case is mostly about not destroying an account on a stolen session,
 * so the password gate is asserted directly.
 *
 * The specialist case is the interesting one. `Specialist.userId` is nullable and
 * the relation is `onDelete: SetNull`, so soft-deleting the account leaves the
 * public listing — still `verified` — untouched. Without an explicit cascade a
 * clinician who asked to be removed would keep appearing in the directory as
 * bookable, which is both a privacy failure and a safety one.
 */
let app: Express;
let prisma: typeof import("@auracare/database").prisma;

const PASSWORD = "Str0ngPassword!";

const actors: Record<string, { email: string; id: string; specialistId?: string }> = {};

async function createActor(key: string, role: "user" | "specialist" | "moderator") {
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
          dateOfBirth: new Date("1992-01-01"),
          ageBand: "adult",
          isMinor: false,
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

async function signIn(key: string): Promise<string> {
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email: actors[key]!.email, password: PASSWORD });
  return res.body.data.tokens.accessToken as string;
}

async function addSlot(key: string, daysAhead = 3): Promise<string> {
  const startsAt = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  const slot = await prisma.specialistAvailability.create({
    data: {
      specialistId: actors[key]!.specialistId!,
      startsAt,
      endsAt: new Date(startsAt.getTime() + 50 * 60 * 1000),
      mode: "video",
    },
  });
  return slot.id;
}

beforeAll(async () => {
  const db = await import("@auracare/database");
  prisma = db.prisma;
  const { createApp } = await import("../src/app.js");
  app = createApp();

  await createActor("delmember", "user");
  await createActor("delspec", "specialist");
  await createActor("delbooker", "user");
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("account deletion — member", () => {
  it("refuses without a password, so a stolen session cannot destroy an account", async () => {
    const token = await signIn("delmember");

    const res = await request(app)
      .delete("/api/users/me")
      .set("Authorization", `Bearer ${token}`)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("refuses a wrong password", async () => {
    const token = await signIn("delmember");

    const res = await request(app)
      .delete("/api/users/me")
      .set("Authorization", `Bearer ${token}`)
      .send({ password: "NotMyPassword1!" });

    expect(res.status).toBe(400);
  });

  it("soft-deletes, revokes sessions and frees the email", async () => {
    const token = await signIn("delmember");

    const res = await request(app)
      .delete("/api/users/me")
      .set("Authorization", `Bearer ${token}`)
      .send({ password: PASSWORD, reason: "no longer needed" });

    expect(res.status).toBe(200);

    const user = await prisma.user.findUniqueOrThrow({ where: { id: actors.delmember!.id } });
    expect(user.deletedAt).not.toBeNull();
    expect(user.accountStatus).toBe("deactivated");
    expect(user.email).not.toBe("delmember@example.com");

    // The live token must stop working immediately.
    const after = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);
    expect(after.status).toBe(401);

    // The original address is free for a new signup.
    const reuse = await request(app).post("/api/auth/register").send({
      email: "delmember@example.com",
      password: PASSWORD,
      displayName: "New Person",
      dateOfBirth: "1990-01-01",
      acceptedTerms: true,
      acceptedPrivacy: true,
    });
    expect(reuse.status).toBe(201);
  });
});

describe("account deletion — specialist", () => {
  it("removes the listing from the directory and blocks booking", async () => {
    const specialistId = actors.delspec!.specialistId!;

    // Visible and bookable before deletion.
    const before = await request(app).get(`/api/specialists/${specialistId}`);
    expect(before.status).toBe(200);

    const slotId = await addSlot("delspec", 4);

    const token = await signIn("delspec");
    const del = await request(app)
      .delete("/api/users/me")
      .set("Authorization", `Bearer ${token}`)
      .send({ password: PASSWORD, reason: "closing practice" });
    expect(del.status).toBe(200);

    // The public profile is gone even though the Specialist row still exists.
    const listing = await prisma.specialist.findUniqueOrThrow({ where: { id: specialistId } });
    expect(listing.status).toBe("suspended");

    const detail = await request(app).get(`/api/specialists/${specialistId}`);
    expect(detail.status).toBe(404);

    const directory = await request(app).get("/api/specialists?pageSize=50");
    expect(directory.status).toBe(200);
    expect(JSON.stringify(directory.body)).not.toContain(specialistId);

    // A member cannot book the withdrawn slot.
    const memberToken = await signIn("delbooker");
    const booking = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ specialistId, availabilityId: slotId });
    expect(booking.status).toBe(403);
  });

  it("cancels upcoming sessions and notifies the affected member", async () => {
    // A second specialist, so this case does not depend on the one above.
    const { id: specUserId, specialistId } = await createActor("delspec2", "specialist");
    const slotId = await addSlot("delspec2", 5);

    const memberToken = await signIn("delbooker");
    const booked = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ specialistId, availabilityId: slotId });
    expect(booked.status).toBe(201);
    const appointmentId = booked.body.data.id as string;

    // Confirm it, so the cancellation is of a session the member was expecting.
    const specToken = await signIn("delspec2");
    await request(app)
      .post(`/api/appointments/${appointmentId}/confirm`)
      .set("Authorization", `Bearer ${specToken}`)
      .send({});

    const del = await request(app)
      .delete("/api/users/me")
      .set("Authorization", `Bearer ${specToken}`)
      .send({ password: PASSWORD });
    expect(del.status).toBe(200);

    const appointment = await prisma.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
    expect(appointment.status).toBe("cancelled_by_specialist");

    // The member is told, rather than finding an empty diary.
    const notice = await prisma.notification.findFirst({
      where: { userId: appointment.userId, title: "Your session was cancelled" },
    });
    expect(notice).not.toBeNull();

    // And the slot is released rather than permanently held by a dead booking.
    const slot = await prisma.specialistAvailability.findUniqueOrThrow({ where: { id: slotId } });
    expect(slot.isBooked).toBe(false);

    expect(specUserId).toBeTruthy();
  });
});
