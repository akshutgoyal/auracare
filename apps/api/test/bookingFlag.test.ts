import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import type { Express } from "express";

/**
 * Booking availability as the website sees it.
 *
 * `bookingsEnabled` was hardcoded to `false` in two endpoints while the booking
 * endpoint itself worked, so the site's button was permanently disabled and no test
 * noticed. These assert that the flag is derived from real data, and that it is
 * per-specialist rather than global — a demo profile must stay unbookable even when
 * a real specialist is taking bookings.
 */
let app: Express;
let prisma: typeof import("@auracare/database").prisma;

const PASSWORD = "Str0ngPassword!";

async function createSpecialist(opts: { isDemo: boolean; status: "demo" | "verified"; withSlot: boolean }) {
  const tag = randomBytes(3).toString("hex");
  const user = await prisma.user.create({
    data: {
      email: `flag-${tag}@example.com`,
      passwordHash: await bcrypt.hash(PASSWORD, 4),
      role: "specialist",
      emailVerifiedAt: new Date(),
      profile: {
        create: { displayName: `Flag ${tag}`, dateOfBirth: new Date("1985-01-01"), ageBand: "adult" },
      },
      notificationPref: { create: {} },
    },
  });

  const specialist = await prisma.specialist.create({
    data: {
      userId: user.id,
      displayName: `Dr Flag ${tag}`,
      headline: "Booking flag test",
      bio: "Seeded for tests.",
      status: opts.status,
      isDemo: opts.isDemo,
      verifiedAt: opts.status === "verified" ? new Date() : null,
      sessionFeeInr: 1000,
    },
  });

  if (opts.withSlot) {
    const start = new Date(Date.now() + 2 * 864e5);
    await prisma.specialistAvailability.create({
      data: {
        specialistId: specialist.id,
        startsAt: start,
        endsAt: new Date(start.getTime() + 50 * 60_000),
      },
    });
  }

  return specialist;
}

beforeAll(async () => {
  process.env.DATABASE_URL =
    process.env.DATABASE_URL ??
    "postgresql://auracare:auracare_dev_pw@localhost:5433/auracare_test?schema=public";
  const db = await import("@auracare/database");
  prisma = db.prisma;
  const { createApp } = await import("../src/app.js");
  app = createApp();

  await prisma.appointment.deleteMany();
  await prisma.specialistAvailability.deleteMany();
  await prisma.specialist.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.consentRecord.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("booking availability flag", () => {
  it("is false when no verified specialist has an open slot", async () => {
    // Only a demo profile with a slot: demo sessions are never bookable.
    await createSpecialist({ isDemo: true, status: "demo", withSlot: true });

    const res = await request(app).get("/api/specialists").expect(200);
    expect(res.body.data.bookingsEnabled).toBe(false);
    expect(res.body.data.bookingNotice).toMatch(/demonstration/i);
  });

  it("becomes true once a verified specialist publishes a future slot", async () => {
    const verified = await createSpecialist({ isDemo: false, status: "verified", withSlot: true });

    const res = await request(app).get("/api/specialists").expect(200);
    expect(res.body.data.bookingsEnabled).toBe(true);
    expect(res.body.data.bookingNotice).toMatch(/open/i);

    const detail = await request(app).get(`/api/specialists/${verified.id}`).expect(200);
    expect(detail.body.data.bookingsEnabled).toBe(true);
  });

  it("stays false for a demo profile even while others are bookable", async () => {
    const demo = await createSpecialist({ isDemo: true, status: "demo", withSlot: true });

    // A verified, bookable specialist exists from the previous test.
    const detail = await request(app).get(`/api/specialists/${demo.id}`).expect(200);
    expect(detail.body.data.bookingsEnabled).toBe(false);
    expect(detail.body.data.bookingNotice).toMatch(/demonstration/i);
  });

  it("stays false for a verified specialist with no published slots", async () => {
    const empty = await createSpecialist({ isDemo: false, status: "verified", withSlot: false });

    const detail = await request(app).get(`/api/specialists/${empty.id}`).expect(200);
    expect(detail.body.data.bookingsEnabled).toBe(false);
    expect(detail.body.data.bookingNotice).toMatch(/no open times/i);
  });

  it("reports the specialist as unbookable once the only slot is taken", async () => {
    // A separate specialist so this does not disturb the bookable one above.
    const solo = await createSpecialist({ isDemo: false, status: "verified", withSlot: true });

    const before = await request(app).get(`/api/specialists/${solo.id}`).expect(200);
    expect(before.body.data.bookingsEnabled).toBe(true);

    await prisma.specialistAvailability.updateMany({
      where: { specialistId: solo.id },
      data: { isBooked: true },
    });

    const after = await request(app).get(`/api/specialists/${solo.id}`).expect(200);
    expect(after.body.data.bookingsEnabled).toBe(false);
  });

  it("ignores slots in the past", async () => {
    const stale = await createSpecialist({ isDemo: false, status: "verified", withSlot: false });
    // Booked-out already; add only a past slot.
    const past = new Date(Date.now() - 864e5);
    await prisma.specialistAvailability.create({
      data: {
        specialistId: stale.id,
        startsAt: past,
        endsAt: new Date(past.getTime() + 50 * 60_000),
      },
    });

    const detail = await request(app).get(`/api/specialists/${stale.id}`).expect(200);
    expect(detail.body.data.bookingsEnabled).toBe(false);
  });
});
