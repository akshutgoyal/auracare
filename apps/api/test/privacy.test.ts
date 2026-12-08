import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import type { Express } from "express";
import bcrypt from "bcryptjs";

let app: Express;
let prisma: typeof import("@auracare/database").prisma;
const PASSWORD = "Str0ngPassword!";

const ids: Record<string, string> = {};
let adultToken = "";
let teenToken = "";
let moderatorToken = "";
let adminToken = "";
let communityAdultId = "";
let communityTeen16Id = "";
let teenPostId = "";
let adultPostId = "";

async function signIn(email: string): Promise<string> {
  const res = await request(app).post("/api/auth/login").send({ email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`login failed for ${email}: ${JSON.stringify(res.body)}`);
  return res.body.data.tokens.accessToken;
}

beforeAll(async () => {
  const db = await import("@auracare/database");
  prisma = db.prisma;
  const { createApp } = await import("../src/app.js");
  app = createApp();

  const hash = await bcrypt.hash(PASSWORD, 10);

  // Clean slate for this suite
  await prisma.post.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.report.deleteMany();
  await prisma.moderationCase.deleteMany();
  await prisma.communityMembership.deleteMany();
  await prisma.community.deleteMany();
  await prisma.journalEntry.deleteMany();
  await prisma.wellbeingCheckIn.deleteMany();
  await prisma.specialistAvailability.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.specialistCredential.deleteMany();
  await prisma.specialist.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.userBadge.deleteMany();
  await prisma.auraPointsTransaction.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.notificationPreference.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.consentRecord.deleteMany();
  await prisma.userBlock.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.user.deleteMany();

  async function makeUser(email: string, role: string, ageBand: string, isMinor = false, tier = "free") {
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: hash,
        role: role as never,
        emailVerifiedAt: new Date(),
        profile: {
          create: {
            displayName: email.split("@")[0]!,
            dateOfBirth: new Date(isMinor ? "2010-01-01" : "1998-01-01"),
            ageBand: ageBand as never,
            isMinor,
            guardianEmail: isMinor ? `guardian.${email}` : null,
            guardianConsentGivenAt: isMinor ? new Date() : null,
          },
        },
        memberships: { create: { tier: tier as never, status: "active" } },
        notificationPref: { create: {} },
      },
    });
    ids[email] = user.id;
    return user;
  }

  await makeUser("adult@privacy.dev", "user", "adult");
  await makeUser("teen16@privacy.dev", "user", "teen_16_17", true);
  await makeUser("teen15@privacy.dev", "user", "teen_13_15", true);
  await makeUser("mod@privacy.dev", "moderator", "adult");
  await makeUser("admin@privacy.dev", "super_admin", "adult");
  await makeUser("specialist@privacy.dev", "specialist", "adult");

  const adultCommunity = await prisma.community.create({
    data: {
      slug: "adult-circle",
      name: "Adult Circle",
      description: "Adults only",
      category: "Test",
      ageBands: ["adult"],
      guidelines: ["Be kind"],
    },
  });
  communityAdultId = adultCommunity.id;

  const teenCommunity = await prisma.community.create({
    data: {
      slug: "teen-16-circle",
      name: "Teen 16 Circle",
      description: "16-17 only",
      category: "Test",
      ageBands: ["teen_16_17"],
      guidelines: ["Be kind"],
    },
  });
  communityTeen16Id = teenCommunity.id;

  await makeUser("specialist2@privacy.dev", "specialist", "adult");

  const specialist = await prisma.specialist.create({
    data: {
      userId: ids["specialist@privacy.dev"]!,
      displayName: "Verified Specialist",
      headline: "Clinical psychologist",
      bio: "Verified professional for tests",
      expertise: ["Anxiety"],
      languages: ["English"],
      status: "verified",
      isDemo: false,
      sessionFeeInr: 2000,
    },
  });
  ids["specialistProfile"] = specialist.id;

  const demoSpecialist = await prisma.specialist.create({
    data: {
      displayName: "Demo Specialist",
      headline: "Demonstration profile",
      bio: "Demo only",
      expertise: ["Anxiety"],
      languages: ["English"],
      status: "demo",
      isDemo: true,
      sessionFeeInr: 1500,
    },
  });
  ids["demoSpecialist"] = demoSpecialist.id;

  adultToken = await signIn("adult@privacy.dev");
  teenToken = await signIn("teen16@privacy.dev");
  moderatorToken = await signIn("mod@privacy.dev");
  adminToken = await signIn("admin@privacy.dev");
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Age-based community isolation", () => {
  it("shows adults only adult communities", async () => {
    const res = await request(app).get("/api/communities").set("Authorization", `Bearer ${adultToken}`);
    expect(res.status).toBe(200);
    const names = res.body.data.map((c: { name: string }) => c.name);
    expect(names).toContain("Adult Circle");
    expect(names).not.toContain("Teen 16 Circle");
  });

  it("shows a 16-year-old only their teen space", async () => {
    const res = await request(app).get("/api/communities").set("Authorization", `Bearer ${teenToken}`);
    const names = res.body.data.map((c: { name: string }) => c.name);
    expect(names).toContain("Teen 16 Circle");
    expect(names).not.toContain("Adult Circle");
  });

  it("blocks a minor from reading an adult community directly", async () => {
    const res = await request(app)
      .get("/api/communities/adult-circle")
      .set("Authorization", `Bearer ${teenToken}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("AGE_RESTRICTED");
  });

  it("blocks a minor from joining an adult community", async () => {
    const res = await request(app)
      .post("/api/communities/adult-circle/join")
      .set("Authorization", `Bearer ${teenToken}`);
    expect(res.status).toBe(403);
  });

  it("blocks a 13-15 year old from a 16-17 community", async () => {
    const token15 = await signIn("teen15@privacy.dev");
    const res = await request(app)
      .post("/api/communities/teen-16-circle/join")
      .set("Authorization", `Bearer ${token15}`);
    expect(res.status).toBe(403);
  });

  it("closes mixed adult+minor communities to everyone", async () => {
    const mixed = await prisma.community.create({
      data: {
        slug: "mixed-circle",
        name: "Mixed Circle",
        description: "Misconfigured mixed audience",
        category: "Test",
        ageBands: ["adult", "teen_16_17"],
        guidelines: ["Be kind"],
      },
    });
    const adult = await request(app)
      .get(`/api/communities/${mixed.slug}`)
      .set("Authorization", `Bearer ${adultToken}`);
    expect(adult.status).toBe(403);
    const teen = await request(app)
      .get(`/api/communities/${mixed.slug}`)
      .set("Authorization", `Bearer ${teenToken}`);
    expect(teen.status).toBe(403);
    await prisma.community.delete({ where: { id: mixed.id } });
  });
});

describe("Posts, support preferences and moderation", () => {
  it("requires joining before posting", async () => {
    const res = await request(app)
      .post("/api/posts")
      .set("Authorization", `Bearer ${adultToken}`)
      .send({
        communityId: communityAdultId,
        title: "Hello there",
        body: "This is my first post in this community.",
        supportPreference: "listen",
      });
    expect(res.status).toBe(403);
  });

  it("creates a post with a support preference after joining", async () => {
    await request(app).post("/api/communities/adult-circle/join").set("Authorization", `Bearer ${adultToken}`);
    await request(app).post("/api/communities/teen-16-circle/join").set("Authorization", `Bearer ${teenToken}`);

    const res = await request(app)
      .post("/api/posts")
      .set("Authorization", `Bearer ${adultToken}`)
      .send({
        communityId: communityAdultId,
        title: "Need someone to listen",
        body: "I would appreciate someone hearing me out about a hard week.",
        supportPreference: "listen",
      });
    expect(res.status).toBe(201);
    expect(res.body.data.supportPreference).toBe("listen");
    adultPostId = res.body.data.id;

    const teenRes = await request(app)
      .post("/api/posts")
      .set("Authorization", `Bearer ${teenToken}`)
      .send({
        communityId: communityTeen16Id,
        title: "Teen post",
        body: "Something on my mind about school this week.",
        supportPreference: "suggestions",
      });
    expect(teenRes.status).toBe(201);
    teenPostId = teenRes.body.data.id;
  });

  it("rejects posts without a support preference", async () => {
    const res = await request(app)
      .post("/api/posts")
      .set("Authorization", `Bearer ${adultToken}`)
      .send({
        communityId: communityAdultId,
        title: "No preference",
        body: "This post omits the required support preference.",
      });
    expect(res.status).toBe(400);
  });

  it("keeps teen posts out of the adult feed and vice versa", async () => {
    const adultFeed = await request(app).get("/api/posts").set("Authorization", `Bearer ${adultToken}`);
    const adultTitles = adultFeed.body.data.items.map((p: { title: string }) => p.title);
    expect(adultTitles).toContain("Need someone to listen");
    expect(adultTitles).not.toContain("Teen post");

    const teenFeed = await request(app).get("/api/posts").set("Authorization", `Bearer ${teenToken}`);
    const teenTitles = teenFeed.body.data.items.map((p: { title: string }) => p.title);
    expect(teenTitles).toContain("Teen post");
    expect(teenTitles).not.toContain("Need someone to listen");
  });

  it("prevents reading a post outside your age band", async () => {
    const res = await request(app)
      .get(`/api/posts/${adultPostId}`)
      .set("Authorization", `Bearer ${teenToken}`);
    expect(res.status).toBe(403);
  });

  it("lets a moderator remove content and hides it from feeds", async () => {
    const report = await request(app)
      .post("/api/reports")
      .set("Authorization", `Bearer ${teenToken}`)
      .send({
        targetType: "post",
        targetId: adultPostId,
        category: "harassment",
        reason: "This post feels targeted and unkind.",
      });
    // A minor cannot even see the adult post, so reporting must fail
    expect(report.status).toBe(400);

    const adultReport = await request(app)
      .post("/api/reports")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        targetType: "post",
        targetId: adultPostId,
        category: "harassment",
        reason: "This post feels targeted and unkind.",
      });
    expect(adultReport.status).toBe(201);
    const reportId = adultReport.body.data.id;

    const decision = await request(app)
      .post("/api/moderation/decisions")
      .set("Authorization", `Bearer ${moderatorToken}`)
      .send({
        reportId,
        action: "content_removed",
        notes: "Confirmed violation of community guidelines.",
        status: "resolved",
      });
    expect(decision.status).toBe(201);
    expect(decision.body.data.auditHash).toBeTruthy();

    const post = await prisma.post.findUnique({ where: { id: adultPostId } });
    expect(post?.isRemoved).toBe(true);

    const feed = await request(app).get("/api/posts").set("Authorization", `Bearer ${adultToken}`);
    const titles = feed.body.data.items.map((p: { title: string }) => p.title);
    expect(titles).not.toContain("Need someone to listen");
  });

  it("builds a tamper-evident moderation chain", async () => {
    const verify = await request(app)
      .get("/api/moderation/chain/verify")
      .set("Authorization", `Bearer ${moderatorToken}`);
    expect(verify.status).toBe(200);
    expect(verify.body.data.intact).toBe(true);
  });

  it("refuses moderation routes to regular users and specialists", async () => {
    const asUser = await request(app)
      .get("/api/moderation/reports")
      .set("Authorization", `Bearer ${adultToken}`);
    expect(asUser.status).toBe(403);

    const specialistToken = await signIn("specialist@privacy.dev");
    const asSpecialist = await request(app)
      .get("/api/moderation/reports")
      .set("Authorization", `Bearer ${specialistToken}`);
    expect(asSpecialist.status).toBe(403);
  });
});

describe("Journal privacy boundary", () => {
  it("encrypts journal bodies at rest", async () => {
    const res = await request(app)
      .post("/api/journals")
      .set("Authorization", `Bearer ${adultToken}`)
      .send({ title: "Private", body: "This is deeply personal and must stay private." });
    expect(res.status).toBe(201);

    const stored = await prisma.journalEntry.findUnique({ where: { id: res.body.data.id } });
    expect(stored?.encryptedBody).not.toContain("deeply personal");
    expect(stored?.encryptedBody.startsWith("v1:")).toBe(true);
  });

  it("only returns journals to their owner", async () => {
    const otherToken = await signIn("teen16@privacy.dev");
    const mine = await request(app).get("/api/journals").set("Authorization", `Bearer ${adultToken}`);
    expect(mine.status).toBe(200);
    const entryId = mine.body.data.items[0].id;

    const asOther = await request(app).get(`/api/journals/${entryId}`).set("Authorization", `Bearer ${otherToken}`);
    expect(asOther.status).toBe(404);

    const listAsOther = await request(app).get("/api/journals").set("Authorization", `Bearer ${otherToken}`);
    expect(listAsOther.body.data.items).toHaveLength(0);
  });

  it("exposes no journal data through admin or moderation endpoints", async () => {
    for (const token of [adminToken, moderatorToken]) {
      const users = await request(app).get("/api/admin/users").set("Authorization", `Bearer ${token}`);
      expect(users.status).toBe(200);
      const serialized = JSON.stringify(users.body);
      expect(serialized).not.toContain("deeply personal");
      expect(serialized).not.toContain("encryptedBody");
      expect(serialized).not.toContain("journal");
    }
  });

  it("does not expose journals in the public user projection", async () => {
    const res = await request(app)
      .get(`/api/users/${ids["adult@privacy.dev"]}/public`)
      .set("Authorization", `Bearer ${teenToken}`);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain("deeply personal");
    expect(res.body.data).not.toHaveProperty("email");
  });
});

describe("Role-based access control", () => {
  it("keeps regular users out of admin routes", async () => {
    const stats = await request(app).get("/api/admin/stats").set("Authorization", `Bearer ${adultToken}`);
    expect(stats.status).toBe(403);
    const users = await request(app).get("/api/admin/users").set("Authorization", `Bearer ${adultToken}`);
    expect(users.status).toBe(403);
  });

  it("keeps moderators out of financial data", async () => {
    const memberships = await request(app)
      .get("/api/admin/memberships")
      .set("Authorization", `Bearer ${moderatorToken}`);
    expect(memberships.status).toBe(403);

    const audit = await request(app)
      .get("/api/admin/audit-logs")
      .set("Authorization", `Bearer ${moderatorToken}`);
    expect(audit.status).toBe(403);
  });

  it("allows moderators operational admin access without financials", async () => {
    const stats = await request(app).get("/api/admin/stats").set("Authorization", `Bearer ${moderatorToken}`);
    expect(stats.status).toBe(200);
    expect(stats.body.data.revenueInr).toBeNull();

    const users = await request(app).get("/api/admin/users").set("Authorization", `Bearer ${moderatorToken}`);
    expect(users.status).toBe(200);
  });

  it("prevents moderators from promoting users or deactivating accounts", async () => {
    const promote = await request(app)
      .post(`/api/admin/users/${ids["adult@privacy.dev"]}/role`)
      .set("Authorization", `Bearer ${moderatorToken}`)
      .send({ role: "super_admin" });
    expect(promote.status).toBe(403);

    const deactivate = await request(app)
      .patch(`/api/admin/users/${ids["adult@privacy.dev"]}/status`)
      .set("Authorization", `Bearer ${moderatorToken}`)
      .send({ status: "deactivated", reason: "Testing restriction limits" });
    expect(deactivate.status).toBe(403);
  });

  it("prevents acting on Super Admin accounts", async () => {
    const res = await request(app)
      .patch(`/api/admin/users/${ids["admin@privacy.dev"]}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "suspended", reason: "Attempting self-suspension" });
    expect(res.status).toBe(403);
  });

  it("restricts suspended users from posting but allows reading", async () => {
    await prisma.user.update({ where: { id: ids["teen16@privacy.dev"]! }, data: { accountStatus: "restricted" } });
    const post = await request(app)
      .post("/api/posts")
      .set("Authorization", `Bearer ${teenToken}`)
      .send({
        communityId: communityTeen16Id,
        title: "Restricted attempt",
        body: "This should be refused while restricted.",
        supportPreference: "listen",
      });
    expect(post.status).toBe(403);

    const feed = await request(app).get("/api/posts").set("Authorization", `Bearer ${teenToken}`);
    expect(feed.status).toBe(200);
    await prisma.user.update({ where: { id: ids["teen16@privacy.dev"]! }, data: { accountStatus: "active" } });
  });

  it("immediately invalidates sessions for suspended accounts", async () => {
    await prisma.user.update({ where: { id: ids["teen16@privacy.dev"]! }, data: { accountStatus: "suspended" } });
    const res = await request(app).get("/api/users/me/profile").set("Authorization", `Bearer ${teenToken}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("ACCOUNT_SUSPENDED");
    await prisma.user.update({ where: { id: ids["teen16@privacy.dev"]! }, data: { accountStatus: "active" } });
  });
});

describe("Specialists and appointments", () => {
  it("refuses bookings with demonstration specialists", async () => {
    await prisma.membership.update({
      where: { userId: ids["adult@privacy.dev"]! },
      data: { tier: "plus", status: "active" },
    });
    const slot = await prisma.specialistAvailability.create({
      data: {
        specialistId: ids["demoSpecialist"]!,
        startsAt: new Date(Date.now() + 864e5),
        endsAt: new Date(Date.now() + 864e5 + 36e5),
      },
    });
    const res = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${adultToken}`)
      .send({ specialistId: ids["demoSpecialist"], availabilityId: slot.id });
    expect(res.status).toBe(403);
    expect(res.body.error.message).toMatch(/demonstration/i);
  });

  it("allows a free first session without AuraPlus", async () => {
    /*
     * AuraPlus is no longer required to book at all: the first few sessions are
     * free to attract members, and gating them behind a paid tier would make that
     * promise meaningless. The allowance, not the membership, is what runs out.
     */
    const slot = await prisma.specialistAvailability.create({
      data: {
        specialistId: ids["specialistProfile"]!,
        startsAt: new Date(Date.now() + 2 * 864e5),
        endsAt: new Date(Date.now() + 2 * 864e5 + 36e5),
      },
    });
    const freeUser = await prisma.user.findUniqueOrThrow({ where: { email: "mod@privacy.dev" } });
    await prisma.membership.update({ where: { userId: freeUser.id }, data: { tier: "free" } });
    const token = await signIn("mod@privacy.dev");

    const res = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${token}`)
      .send({ specialistId: ids["specialistProfile"], availabilityId: slot.id });

    expect(res.status).toBe(201);
    expect(res.body.data.isFreeSession).toBe(true);
    expect(res.body.data.feeInr).toBe(0);

    await prisma.membership.update({ where: { userId: freeUser.id }, data: { tier: "plus" } });
  });

  it("books a verified specialist and prevents double booking", async () => {
    const slot = await prisma.specialistAvailability.create({
      data: {
        specialistId: ids["specialistProfile"]!,
        startsAt: new Date(Date.now() + 3 * 864e5),
        endsAt: new Date(Date.now() + 3 * 864e5 + 36e5),
      },
    });
    const res = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${adultToken}`)
      .send({ specialistId: ids["specialistProfile"], availabilityId: slot.id, notes: "First session" });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe("requested");

    const second = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${moderatorToken}`)
      .send({ specialistId: ids["specialistProfile"], availabilityId: slot.id });
    expect(second.status).toBe(409);
  });

  it("shows specialists only their own appointments", async () => {
    const specialistToken = await signIn("specialist@privacy.dev");
    const mine = await request(app)
      .get("/api/appointments/specialist/me")
      .set("Authorization", `Bearer ${specialistToken}`);
    expect(mine.status).toBe(200);
    for (const appt of mine.body.data) {
      expect(appt.specialistId).toBe(ids["specialistProfile"]);
    }

    const asAdult = await request(app)
      .get("/api/appointments/specialist/me")
      .set("Authorization", `Bearer ${adultToken}`);
    expect(asAdult.status).toBe(403);
  });

  it("refuses to verify a demonstration specialist profile", async () => {
    const res = await request(app)
      .post(`/api/specialists/admin/${ids["demoSpecialist"]}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ decision: "approved" });
    expect(res.status).toBe(403);
  });
});

describe("Blocking", () => {
  it("hides blocked users' content from the feed", async () => {
    const blocker = await prisma.user.findUniqueOrThrow({ where: { email: "adult@privacy.dev" } });
    const blocked = await prisma.user.findUniqueOrThrow({ where: { email: "teen16@privacy.dev" } });
    await prisma.userBlock.create({ data: { blockerId: blocker.id, blockedId: blocked.id } });

    const feed = await request(app).get("/api/posts").set("Authorization", `Bearer ${adultToken}`);
    const authors = feed.body.data.items.map((p: { authorId: string }) => p.authorId);
    expect(authors).not.toContain(blocked.id);

    await prisma.userBlock.deleteMany({ where: { blockerId: blocker.id } });
  });
});
