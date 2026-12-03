import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import type { Express } from "express";
import bcrypt from "bcryptjs";

let app: Express;
let prisma: typeof import("@auracare/database").prisma;
const PASSWORD = "Str0ngPassword!";

let userToken = "";
let adminToken = "";
let moderatorToken = "";
let specialistToken = "";
let communityId = "";
let userId = "";

beforeAll(async () => {
  const db = await import("@auracare/database");
  prisma = db.prisma;
  const { createApp } = await import("../src/app.js");
  app = createApp();

  const hash = await bcrypt.hash(PASSWORD, 10);

  await prisma.appointmentReminder.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.specialistAvailability.deleteMany();
  await prisma.specialistCredential.deleteMany();
  await prisma.specialist.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.report.deleteMany();
  await prisma.moderationCase.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.post.deleteMany();
  await prisma.communityMembership.deleteMany();
  await prisma.community.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.notificationPreference.deleteMany();
  await prisma.workshopRegistration.deleteMany();
  await prisma.workshop.deleteMany();
  await prisma.websitePage.deleteMany();
  await prisma.faq.deleteMany();
  await prisma.contactMessage.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.consentRecord.deleteMany();
  await prisma.userBlock.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.user.deleteMany();

  async function mk(email: string, role: string, tier = "free") {
    const u = await prisma.user.create({
      data: {
        email,
        passwordHash: hash,
        role: role as never,
        emailVerifiedAt: new Date(),
        profile: {
          create: {
            displayName: email.split("@")[0]!,
            dateOfBirth: new Date("1995-01-01"),
            ageBand: "adult",
          },
        },
        memberships: { create: { tier: tier as never, status: "active" } },
        notificationPref: { create: {} },
      },
    });
    return u;
  }

  const u = await mk("member@sync.dev", "user", "plus");
  userId = u.id;
  await mk("moderator@sync.dev", "moderator");
  await mk("admin@sync.dev", "super_admin");
  await mk("specialist@sync.dev", "specialist");

  const login = async (email: string) => {
    const res = await request(app).post("/api/auth/login").send({ email, password: PASSWORD });
    return res.body.data.tokens.accessToken as string;
  };
  userToken = await login("member@sync.dev");
  moderatorToken = await login("moderator@sync.dev");
  adminToken = await login("admin@sync.dev");
  specialistToken = await login("specialist@sync.dev");

  const specialistUser = await prisma.user.findUniqueOrThrow({ where: { email: "specialist@sync.dev" } });
  await prisma.specialist.create({
    data: {
      userId: specialistUser.id,
      displayName: "Sync Specialist",
      headline: "Verified test specialist",
      bio: "Verified professional used for cross-platform integration tests.",
      expertise: ["Anxiety"],
      languages: ["English"],
      status: "verified",
      isDemo: false,
      sessionFeeInr: 2000,
    },
  });

  const c = await prisma.community.create({
    data: {
      slug: "sync-circle",
      name: "Sync Circle",
      description: "Cross-platform sync tests",
      category: "Test",
      ageBands: ["adult"],
      guidelines: ["Be kind"],
    },
  });
  communityId = c.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Cross-platform data synchronisation", () => {
  it("a user created here can authenticate from any client (shared identity)", async () => {
    // Simulate the website registering an account, then the mobile app logging in
    const other = await request(app)
      .post("/api/auth/login")
      .set("X-Client", "auracare-website")
      .send({ email: "member@sync.dev", password: PASSWORD });
    expect(other.status).toBe(200);

    const mobile = await request(app)
      .post("/api/auth/login")
      .set("X-Client", "auracare-mobile")
      .send({ email: "member@sync.dev", password: PASSWORD });
    expect(mobile.status).toBe(200);
    expect(mobile.body.data.user.id).toBe(other.body.data.user.id);
  });

  it("content posted by a member is visible to moderation immediately", async () => {
    await request(app).post("/api/communities/sync-circle/join").set("Authorization", `Bearer ${userToken}`);
    const post = await request(app)
      .post("/api/posts")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        communityId,
        title: "Cross-platform post",
        body: "Posted from the mobile client, reviewed from the admin panel.",
        supportPreference: "resources",
      });
    expect(post.status).toBe(201);

    const report = await request(app)
      .post("/api/reports")
      .set("Authorization", `Bearer ${moderatorToken}`)
      .send({
        targetType: "post",
        targetId: post.body.data.id,
        category: "spam",
        reason: "Checking that posted content reaches the moderation queue.",
      });
    expect(report.status).toBe(201);

    const queue = await request(app)
      .get("/api/moderation/reports")
      .set("Authorization", `Bearer ${moderatorToken}`);
    const found = queue.body.data.items.find((r: { targetId: string }) => r.targetId === post.body.data.id);
    expect(found).toBeTruthy();
  });

  it("a moderation removal propagates to every client feed", async () => {
    const post = await prisma.post.findFirst({ where: { title: "Cross-platform post" } });
    const report = await prisma.report.findFirst({ where: { postId: post!.id } });

    await request(app)
      .post("/api/moderation/decisions")
      .set("Authorization", `Bearer ${moderatorToken}`)
      .send({
        reportId: report!.id,
        action: "content_removed",
        notes: "Removed after review.",
        status: "resolved",
      });

    const websiteFeed = await request(app)
      .get("/api/posts")
      .set("X-Client", "auracare-website")
      .set("Authorization", `Bearer ${userToken}`);
    const mobileFeed = await request(app)
      .get("/api/posts")
      .set("X-Client", "auracare-mobile")
      .set("Authorization", `Bearer ${userToken}`);

    for (const feed of [websiteFeed, mobileFeed]) {
      const titles = feed.body.data.items.map((p: { title: string }) => p.title);
      expect(titles).not.toContain("Cross-platform post");
    }
  });

  it("membership changes are visible on every platform", async () => {
    const before = await request(app)
      .get("/api/users/me/dashboard")
      .set("Authorization", `Bearer ${userToken}`);
    expect(before.body.data.membership.tier).toBe("plus");

    await request(app)
      .patch(`/api/admin/memberships/${userId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ tier: "free" });

    const mobile = await request(app)
      .get("/api/memberships/me")
      .set("X-Client", "auracare-mobile")
      .set("Authorization", `Bearer ${userToken}`);
    expect(mobile.body.data.tier).toBe("free");

    await request(app)
      .patch(`/api/admin/memberships/${userId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ tier: "plus" });
  });

  it("specialist availability edited by the specialist appears in the booking view", async () => {
    const specialist = await prisma.specialist.findFirstOrThrow({
      where: { userId: { not: null } },
    });
    const start = new Date(Date.now() + 4 * 864e5);
    const end = new Date(start.getTime() + 45 * 60_000);

    const created = await request(app)
      .post("/api/specialists/me/availability")
      .set("Authorization", `Bearer ${specialistToken}`)
      .send({ startsAt: start.toISOString(), endsAt: end.toISOString(), mode: "video" });
    expect(created.status).toBe(201);

    const publicView = await request(app)
      .get(`/api/specialists/${specialist.id}`)
      .set("X-Client", "auracare-website");
    expect(publicView.status).toBe(200);
    const slots = publicView.body.data.availability.map((a: { startsAt: string }) => a.startsAt);
    expect(slots).toContain(start.toISOString());
  });

  it("an appointment booking appears for the member, specialist and admin", async () => {
    const specialist = await prisma.specialist.findFirstOrThrow({ where: { userId: { not: null } } });
    await prisma.specialist.update({
      where: { id: specialist.id },
      data: { status: "verified", isDemo: false, verifiedAt: new Date() },
    });
    const slot = await prisma.specialistAvailability.create({
      data: {
        specialistId: specialist.id,
        startsAt: new Date(Date.now() + 5 * 864e5),
        endsAt: new Date(Date.now() + 5 * 864e5 + 36e5),
      },
    });

    const booking = await request(app)
      .post("/api/appointments")
      .set("X-Client", "auracare-mobile")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ specialistId: specialist.id, availabilityId: slot.id });
    expect(booking.status).toBe(201);

    const memberView = await request(app)
      .get("/api/appointments/me")
      .set("Authorization", `Bearer ${userToken}`);
    expect(memberView.body.data.some((a: { id: string }) => a.id === booking.body.data.id)).toBe(true);

    const specialistView = await request(app)
      .get("/api/appointments/specialist/me")
      .set("Authorization", `Bearer ${specialistToken}`);
    expect(specialistView.body.data.some((a: { id: string }) => a.id === booking.body.data.id)).toBe(true);

    const adminStats = await request(app)
      .get("/api/admin/stats")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminStats.body.data.totalAppointments).toBeGreaterThanOrEqual(1);
  });

  it("website content publishing is reflected on the public site", async () => {
    await request(app)
      .put("/api/content/admin/pages/about")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        slug: "about",
        title: "About the new AuraCare",
        body: "Published from the admin panel.",
        status: "published",
      });

    const publicPage = await request(app).get("/api/content/pages/about");
    expect(publicPage.status).toBe(200);
    expect(publicPage.body.data.title).toBe("About the new AuraCare");

    // Drafts stay invisible until published
    await request(app)
      .put("/api/content/admin/pages/secret-draft")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ slug: "secret-draft", title: "Draft", body: "Not yet live", status: "draft" });
    const draft = await request(app).get("/api/content/pages/secret-draft");
    expect(draft.status).toBe(404);
  });

  it("notification broadcasts respect member preferences", async () => {
    await prisma.notificationPreference.update({
      where: { userId },
      data: { platformUpdates: false },
    });
    await request(app)
      .post("/api/notifications/broadcast")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        type: "platform_update",
        title: "Opted out",
        body: "This should not be delivered to members who opted out.",
        audience: "all",
      });

    const inbox = await request(app)
      .get("/api/notifications?pageSize=50")
      .set("Authorization", `Bearer ${userToken}`);
    const titles = inbox.body.data.items.map((n: { title: string }) => n.title);
    expect(titles).not.toContain("Opted out");

    await prisma.notificationPreference.update({
      where: { userId },
      data: { platformUpdates: true },
    });
  });

  it("contact messages reach the admin inbox", async () => {
    const send = await request(app).post("/api/content/contact").send({
      name: "Prospective Partner",
      email: "partner@example.com",
      topic: "education_partnership",
      message: "We would like to discuss bringing AuraCare to our campus.",
    });
    expect(send.status).toBe(201);

    const inbox = await request(app)
      .get("/api/content/admin/contact-messages")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(inbox.status).toBe(200);
    expect(inbox.body.data.some((m: { email: string }) => m.email === "partner@example.com")).toBe(true);
  });

  it("survey CSV import aggregates without storing identities", async () => {
    const csv = [
      "Timestamp,Age group,What challenges,Peer support interest,Preferred features,Specialist interest,AuraPlus interest,Email,Suggestions",
      "2026-01-01,18-24,Academic pressure,Yes,Communities,Maybe,Yes,someone@example.com,More evening sessions",
      "2026-01-02,25-30,Career uncertainty,Yes,Journaling,Yes,No,other@example.com,Clearer pricing please",
      "2026-01-03,18-24,Academic pressure,No,Communities,No,Maybe,third@example.com,",
    ].join("\n");

    const res = await request(app)
      .post("/api/surveys/import")
      .set("Authorization", `Bearer ${adminToken}`)
      .attach("file", Buffer.from(csv), "responses.csv");

    expect(res.status).toBe(201);
    expect(res.body.data.rowCount).toBe(3);
    expect(res.body.data.droppedColumns).toContain("Email");

    const agg = await request(app)
      .get(`/api/surveys/${res.body.data.importId}/aggregate`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(agg.status).toBe(200);
    expect(agg.body.data.respondentCount).toBe(3);
    expect(agg.body.data.ageGroups[0]).toEqual({ label: "18-24", count: 2 });

    // No identities anywhere in the aggregate payload
    const serialized = JSON.stringify(agg.body);
    expect(serialized).not.toContain("someone@example.com");
    expect(serialized).not.toContain("other@example.com");
  });

  it("admin statistics are computed from real data and label demonstration state", async () => {
    const res = await request(app).get("/api/admin/stats").set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.totalUsers).toBe(4);
    expect(res.body.data.revenueInr).toBeNull();
    expect(res.body.data.paymentsConnected).toBe(false);
    expect(typeof res.body.data.isDemonstrationData).toBe("boolean");
  });
});
