import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import type { Express } from "express";

let app: Express;
let prisma: typeof import("@auracare/database").prisma;
let adminToken: string;
let moderatorToken: string;
let memberToken: string;

const PASSWORD = "Str0ngPassword!";

beforeAll(async () => {
  process.env.DATABASE_URL =
    process.env.DATABASE_URL ??
    "postgresql://auracare:auracare_dev_pw@localhost:5433/auracare_test?schema=public";
  const db = await import("@auracare/database");
  prisma = db.prisma;
  const { createApp } = await import("../src/app.js");
  app = createApp();

  await prisma.faq.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.consentRecord.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.user.deleteMany();

  const hash = await bcrypt.hash(PASSWORD, 4);
  const mk = (email: string, role: string) =>
    prisma.user.create({
      data: {
        email,
        passwordHash: hash,
        role: role as never,
        emailVerifiedAt: new Date(),
        profile: {
          create: { displayName: email.split("@")[0]!, dateOfBirth: new Date("1995-01-01"), ageBand: "adult" },
        },
        memberships: { create: { tier: "free", status: "active" } },
        notificationPref: { create: {} },
      },
    });

  await mk("admin@content.dev", "super_admin");
  await mk("moderator@content.dev", "moderator");
  await mk("member@content.dev", "user");

  const login = async (email: string) => {
    const res = await request(app).post("/api/auth/login").send({ email, password: PASSWORD });
    return res.body.data.tokens.accessToken as string;
  };

  adminToken = await login("admin@content.dev");
  moderatorToken = await login("moderator@content.dev");
  memberToken = await login("member@content.dev");
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Public FAQ content", () => {
  it("serves only published questions, in order", async () => {
    await prisma.faq.create({
      data: { question: "Second?", answer: "Answer B goes here.", order: 2, status: "published" },
    });
    await prisma.faq.create({
      data: { question: "First?", answer: "Answer A goes here.", order: 1, status: "published" },
    });
    await prisma.faq.create({
      data: { question: "Draft only?", answer: "Draft answer body.", order: 3, status: "draft" },
    });

    const res = await request(app).get("/api/content/faqs");
    expect(res.status).toBe(200);

    const questions = res.body.data.map((f: { question: string }) => f.question);
    expect(questions).toEqual(["First?", "Second?"]);
    expect(questions).not.toContain("Draft only?");
  });

  it("returns an empty list rather than failing when nothing is published", async () => {
    await prisma.faq.deleteMany();
    const res = await request(app).get("/api/content/faqs");
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });
});

describe("Admin FAQ management", () => {
  it("rejects members and moderators", async () => {
    const asMember = await request(app)
      .get("/api/content/admin/faqs")
      .set("Authorization", `Bearer ${memberToken}`);
    expect(asMember.status).toBe(403);

    const asModerator = await request(app)
      .get("/api/content/admin/faqs")
      .set("Authorization", `Bearer ${moderatorToken}`);
    expect(asModerator.status).toBe(403);

    const anonymous = await request(app).get("/api/content/admin/faqs");
    expect(anonymous.status).toBe(401);
  });

  it("creates a question, publishes it, and exposes it publicly", async () => {
    const created = await request(app)
      .post("/api/content/admin/faqs")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ question: "Managed in admin?", answer: "Yes, managed entirely in the admin panel.", order: 7, status: "published" });

    expect(created.status).toBe(201);
    const id = created.body.data.id as string;

    const publicRes = await request(app).get("/api/content/faqs");
    expect(publicRes.body.data.map((f: { id: string }) => f.id)).toContain(id);
  });

  it("hides a question publicly once unpublished, without deleting it", async () => {
    const created = await request(app)
      .post("/api/content/admin/faqs")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ question: "Temporarily shown?", answer: "Soon hidden from the public site.", order: 8, status: "published" });
    const id = created.body.data.id as string;

    await request(app)
      .patch(`/api/content/admin/faqs/${id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "draft" });

    const publicRes = await request(app).get("/api/content/faqs");
    expect(publicRes.body.data.map((f: { id: string }) => f.id)).not.toContain(id);

    const stillExists = await prisma.faq.findUnique({ where: { id } });
    expect(stillExists).not.toBeNull();
  });

  it("deletes a question and records an audit entry", async () => {
    const created = await request(app)
      .post("/api/content/admin/faqs")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ question: "Remove me?", answer: "Temporary answer body.", order: 9, status: "published" });
    const id = created.body.data.id as string;

    const removed = await request(app)
      .delete(`/api/content/admin/faqs/${id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(removed.status).toBe(204);

    expect(await prisma.faq.findUnique({ where: { id } })).toBeNull();

    // Update and delete are consequential, so both must leave a trail.
    const actions = await prisma.auditLog.findMany({
      where: { entityId: id },
      select: { action: true },
    });
    expect(actions.map((a) => a.action)).toContain("content.faq_created");
    expect(actions.map((a) => a.action)).toContain("content.faq_deleted");
  });

  it("validates the payload before writing", async () => {
    const res = await request(app)
      .post("/api/content/admin/faqs")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ question: "", answer: "" });
    expect(res.status).toBe(400);
  });
});

describe("Workshops", () => {
  const workshopBody = {
    title: "Grounding for exam season",
    description: "A short guided session on pacing and asking for help.",
    hostName: "AuraCare Wellbeing Team",
    startsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    endsAt: new Date(Date.now() + 7 * 86_400_000 + 3_600_000).toISOString(),
    capacity: 15,
    plusOnly: false,
  };

  beforeAll(async () => {
    await prisma.workshopRegistration.deleteMany();
    await prisma.workshop.deleteMany();
  });

  it("refuses to schedule a session that ends before it starts", async () => {
    const res = await request(app)
      .post("/api/workshops")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...workshopBody, endsAt: new Date(Date.now() + 86_400_000).toISOString() });
    expect(res.status).toBe(400);
  });

  it("is admin-only for management, but members can list and join", async () => {
    const denied = await request(app)
      .post("/api/workshops")
      .set("Authorization", `Bearer ${memberToken}`)
      .send(workshopBody);
    expect(denied.status).toBe(403);

    const created = await request(app)
      .post("/api/workshops")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(workshopBody);
    expect(created.status).toBe(201);
    const id = created.body.data.id as string;

    const list = await request(app).get("/api/workshops").set("Authorization", `Bearer ${memberToken}`);
    expect(list.status).toBe(200);
    expect(list.body.data.map((w: { id: string }) => w.id)).toContain(id);

    const join = await request(app)
      .post(`/api/workshops/${id}/register`)
      .set("Authorization", `Bearer ${memberToken}`);
    expect(join.status).toBe(201);

    const after = await request(app).get("/api/workshops").set("Authorization", `Bearer ${memberToken}`);
    const mine = after.body.data.find((w: { id: string }) => w.id === id);
    expect(mine.isRegistered).toBe(true);
    expect(mine.attendeeCount).toBe(1);

    const leave = await request(app)
      .delete(`/api/workshops/${id}/register`)
      .set("Authorization", `Bearer ${memberToken}`);
    expect(leave.status).toBe(200);

    const back = await request(app).get("/api/workshops").set("Authorization", `Bearer ${memberToken}`);
    expect(back.body.data.find((w: { id: string }) => w.id === id).isRegistered).toBe(false);
  });

  it("hides past sessions from members but keeps them for admins", async () => {
    const created = await request(app)
      .post("/api/workshops")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...workshopBody,
        title: "Already finished",
        startsAt: new Date(Date.now() - 7 * 86_400_000).toISOString(),
        endsAt: new Date(Date.now() - 7 * 86_400_000 + 3_600_000).toISOString(),
      });
    const id = created.body.data.id as string;

    const memberView = await request(app)
      .get("/api/workshops")
      .set("Authorization", `Bearer ${memberToken}`);
    expect(memberView.body.data.map((w: { id: string }) => w.id)).not.toContain(id);

    const adminView = await request(app)
      .get("/api/workshops/admin/all")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminView.body.data.map((w: { id: string }) => w.id)).toContain(id);
  });
});
