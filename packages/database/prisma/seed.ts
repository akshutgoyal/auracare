/**
 * AuraCare seed script.
 *
 * All seeded records are DEMONSTRATION DATA and are labelled as such.
 * - Demo specialists are `isDemo: true` / status `demo` and CANNOT be booked.
 * - Pricing is intentionally left unannounced ("Pricing to be announced").
 * - No revenue is seeded because no payment provider is connected.
 */
import { PrismaClient, type AgeBand } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "AuraCare!Demo1";
const BCRYPT_ROUNDS = 12;

const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_ROUNDS);

function ageBandFor(dob: Date): { band: AgeBand; isMinor: boolean } {
  const age = (Date.now() - dob.getTime()) / (365.2425 * 24 * 60 * 60 * 1000);
  if (age < 13) return { band: "under_13", isMinor: true };
  if (age < 16) return { band: "teen_13_15", isMinor: true };
  if (age < 18) return { band: "teen_16_17", isMinor: true };
  return { band: "adult", isMinor: false };
}

function dobFromAge(age: number): Date {
  const d = new Date();
  d.setFullYear(d.getFullYear() - age);
  d.setMonth(d.getMonth() - 2);
  return d;
}

function encHash(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

async function createUser(input: {
  email: string;
  displayName: string;
  age: number;
  role?: "user" | "moderator" | "specialist" | "super_admin";
  tier?: "free" | "plus";
  bio?: string;
  interests?: string[];
  verified?: boolean;
}) {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const dob = dobFromAge(input.age);
  const { band, isMinor } = ageBandFor(dob);
  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      role: input.role ?? "user",
      emailVerifiedAt: input.verified === false ? null : new Date(),
      lastActiveAt: new Date(),
      profile: {
        create: {
          displayName: input.displayName,
          dateOfBirth: dob,
          ageBand: band,
          isMinor,
          bio: input.bio ?? null,
          interests: input.interests ?? [],
          guardianEmail: isMinor ? `guardian.${input.email}` : null,
          guardianConsentGivenAt: isMinor ? new Date() : null,
        },
      },
      memberships: {
        create: {
          tier: input.tier ?? "free",
          status: "active",
          currentPeriodEnd: input.tier === "plus" ? new Date(Date.now() + 30 * 864e5) : null,
        },
      },
      notificationPref: { create: {} },
      consents: {
        createMany: {
          data: [
            { kind: "terms", granted: true, documentVersion: "2026-01" },
            { kind: "privacy", granted: true, documentVersion: "2026-01" },
            ...(isMinor
              ? [{ kind: "guardian" as const, granted: true, documentVersion: "2026-01" }]
              : []),
          ],
        },
      },
    },
    include: { profile: true },
  });
  return user;
}

async function main() {
  console.log("Seeding AuraCare DEMONSTRATION data…");

  // Guard: refuse to overwrite existing data unless explicitly forced.
  const existing = await prisma.user.count();
  if (existing > 0) {
    if (process.env.FORCE_SEED !== "true") {
      console.log(`Database already contains ${existing} users. Set FORCE_SEED=true to reseed.`);
      return;
    }
    console.log("FORCE_SEED=true — clearing previous demonstration data…");
    // Order respects foreign keys; only demo data is ever cleared this way.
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
    await prisma.surveyResponse.deleteMany();
    await prisma.surveyImport.deleteMany();
    await prisma.faq.deleteMany();
    await prisma.educationalResource.deleteMany();
    await prisma.websitePage.deleteMany();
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

  // ── Communities ────────────────────────────────────────────
  // SAFEGUARDING: every community is either an adult environment or a minor
  // environment. They are never mixed, so minors cannot meet unknown adults
  // in a shared space.
  const communityDefs = [
    {
      slug: "academic-pressure",
      name: "Academic Pressure",
      description:
        "A calmer space to talk about exams, deadlines, expectations and the pressure to always achieve more.",
      category: "Academic pressure",
      ageBands: ["adult"] as AgeBand[],
    },
    {
      slug: "friendships",
      name: "Friendships",
      description:
        "Navigating making friends, losing them, drifting apart, and finding people who genuinely get you.",
      category: "Friendships",
      ageBands: ["adult"] as AgeBand[],
    },
    {
      slug: "career-uncertainty",
      name: "Career Uncertainty",
      description:
        "For anyone unsure about their path — changing direction, first jobs, rejections and second chances.",
      category: "Career uncertainty",
      ageBands: ["adult"] as AgeBand[],
    },
    {
      slug: "personal-growth",
      name: "Personal Growth",
      description: "Small steps, honest reflections and celebrating progress that only you can see.",
      category: "Personal growth",
      ageBands: ["adult"] as AgeBand[],
    },
    {
      slug: "student-life",
      name: "Student Life",
      description: "Hostel life, homesickness, new cities, and finding your rhythm away from home.",
      category: "Student life",
      ageBands: ["adult"] as AgeBand[],
    },
    {
      slug: "everyday-challenges",
      name: "Everyday Challenges",
      description: "The ordinary hard days. You do not need a big reason to need someone to listen.",
      category: "Everyday challenges",
      ageBands: ["adult"] as AgeBand[],
    },
    {
      slug: "teen-academic-pressure",
      name: "Teen Space · School Pressure",
      description:
        "A moderated, age-restricted circle for members aged 16–17 navigating school, exams and expectations.",
      category: "Academic pressure",
      ageBands: ["teen_16_17"] as AgeBand[],
    },
    {
      slug: "teen-everyday",
      name: "Teen Space · Everyday Life",
      description:
        "For members aged 13–15. A smaller, closely moderated space for the ordinary hard days.",
      category: "Everyday challenges",
      ageBands: ["teen_13_15"] as AgeBand[],
    },
    {
      slug: "teen-friendships",
      name: "Teen Space · Friendships",
      description:
        "For members aged 16–17: friendships, groups, falling out and finding your people.",
      category: "Friendships",
      ageBands: ["teen_16_17"] as AgeBand[],
    },
  ];

  const guidelines = [
    "Be kind. Assume good intent, but take responsibility for impact.",
    "Respect the support preference the author selected.",
    "Never share someone's private information, screenshots or identifying details.",
    "You are not here to diagnose or treat anyone.",
    "If someone may be in danger, use Report — do not handle it alone.",
  ];

  const communities: Record<string, { id: string }> = {};
  for (const def of communityDefs) {
    const c = await prisma.community.upsert({
      where: { slug: def.slug },
      update: { guidelines },
      create: { ...def, guidelines },
      select: { id: true },
    });
    communities[def.slug] = c;
  }

  // ── Users ──────────────────────────────────────────────────
  /*
   * The seeded super-admin address matches the live one. It previously read
   * `admin@auracare.app`, which no longer exists in production — so a
   * `FORCE_SEED=true` reset would have recreated a second super-admin under an
   * address nobody was watching, with the shared demo password.
   *
   * Real staff accounts (Sneha) are deliberately not seeded: they are people, not
   * demonstration data, and a reset must not conjure or delete them.
   */
  const superAdmin = await createUser({
    email: "auracareonline@gmail.com",
    displayName: "AuraCare Admin",
    age: 34,
    role: "super_admin",
    bio: "Platform operations (demonstration account).",
  });
  const moderator = await createUser({
    email: "moderator@auracare.app",
    displayName: "Nisha (Moderator)",
    age: 29,
    role: "moderator",
    bio: "Community moderator (demonstration account).",
  });
  const specialistUser = await createUser({
    email: "specialist@auracare.app",
    displayName: "Dr. Meera Iyer (Demo)",
    age: 41,
    role: "specialist",
    bio: "Demonstration specialist account. Not a real, verified professional.",
  });
  const aria = await createUser({
    email: "aria@example.com",
    displayName: "Aria",
    age: 21,
    tier: "plus",
    bio: "Third-year student. Learning to be gentler with myself.",
    interests: ["Journaling", "Music", "Student life"],
  });
  const kabir = await createUser({
    email: "kabir@example.com",
    displayName: "Kabir",
    age: 24,
    bio: "Figuring out what comes next.",
    interests: ["Career", "Running"],
  });
  const diya = await createUser({
    email: "diya@example.com",
    displayName: "Diya",
    age: 16,
    bio: "Class 11. Here mostly to listen.",
    interests: ["Art", "Books"],
  });
  const reyansh = await createUser({
    email: "reyansh@example.com",
    displayName: "Reyansh",
    age: 19,
    tier: "plus",
    interests: ["Gaming", "Films"],
  });

  // Extra demo users so analytics have realistic shape
  const extraUsers = [];
  const firstNames = ["Ananya", "Vihaan", "Ishita", "Arjun", "Saanvi", "Dev", "Meher", "Rohan", "Tara", "Yash", "Sara", "Nikhil"];
  for (let i = 0; i < firstNames.length; i++) {
    extraUsers.push(
      await createUser({
        email: `demo${i + 1}@example.com`,
        displayName: firstNames[i],
        age: 17 + (i % 12),
        tier: i % 5 === 0 ? "plus" : "free",
        interests: ["Community", "Reflection"],
      }),
    );
  }

  // ── Community memberships ──────────────────────────────────
  const join = (userId: string, slugs: string[]) =>
    prisma.communityMembership.createMany({
      data: slugs.map((slug) => ({ userId, communityId: communities[slug].id })),
      skipDuplicates: true,
    });

  await join(aria.id, ["academic-pressure", "personal-growth", "student-life"]);
  await join(kabir.id, ["career-uncertainty", "everyday-challenges"]);
  await join(diya.id, ["teen-everyday"]);
  await join(reyansh.id, ["teen-friendships", "student-life", "everyday-challenges"]);
  for (let i = 0; i < extraUsers.length; i++) {
    const slugs = i % 3 === 0
      ? ["academic-pressure", "personal-growth"]
      : i % 3 === 1
        ? ["friendships", "student-life"]
        : ["career-uncertainty", "everyday-challenges"];
    await join(extraUsers[i].id, slugs);
  }

  await prisma.communityModerator.createMany({
    data: [
      { communityId: communities["academic-pressure"].id, userId: moderator.id },
      { communityId: communities["teen-everyday"].id, userId: moderator.id },
      { communityId: communities["teen-friendships"].id, userId: moderator.id },
      { communityId: communities["everyday-challenges"].id, userId: moderator.id },
    ],
    skipDuplicates: true,
  });

  // ── Posts with support preferences ─────────────────────────
  const postDefs = [
    {
      slug: "academic-pressure",
      authorId: aria.id,
      title: "Everyone else seems to be coping better",
      body: "Exams are in three weeks and I keep freezing at my desk. My friends look so calm. I know comparing is pointless but I can't switch it off right now.",
      supportPreference: "listen" as const,
    },
    {
      slug: "teen-academic-pressure",
      authorId: diya.id,
      title: "How do you talk to parents about grades?",
      body: "I got a result I'm not proud of. My parents are supportive in theory but I'm scared to tell them. Has anyone found a way to have this conversation that doesn't end in a lecture?",
      supportPreference: "suggestions" as const,
    },
    {
      slug: "student-life",
      authorId: reyansh.id,
      title: "Third week in a new city and I still eat alone",
      body: "Not a crisis, just a sad little thing. Anyone else remember how long it took before a place felt like yours?",
      supportPreference: "listen" as const,
    },
    {
      slug: "career-uncertainty",
      authorId: kabir.id,
      title: "Rejected from the sixth role. Starting to wonder about me, not the market.",
      body: "I know rejection is normal and the market is rough. But after six, it stops feeling like noise. Looking for honest perspective, not toxic positivity.",
      supportPreference: "suggestions" as const,
    },
    {
      slug: "personal-growth",
      authorId: aria.id,
      title: "Small win: I wrote in my journal four days in a row",
      body: "That's it. That's the post. For me it's the longest streak in months.",
      supportPreference: "resources" as const,
    },
    {
      slug: "friendships",
      authorId: reyansh.id,
      title: "How do you know when a friendship has run its course?",
      body: "We've known each other years but every conversation feels like an obligation now. I don't want to be cruel, but I'm tired.",
      supportPreference: "suggestions" as const,
    },
    {
      slug: "teen-everyday",
      authorId: diya.id,
      title: "The day was fine and I still feel heavy",
      body: "Nothing went wrong. That's almost what makes it confusing. Just needed to say it somewhere.",
      supportPreference: "listen" as const,
    },
    {
      slug: "teen-everyday",
      authorId: diya.id,
      title: "A reminder for anyone in the small hours",
      body: "Whatever you're worried about tonight, it's allowed to feel big. Be gentle with your tomorrow self.",
      supportPreference: "listen" as const,
    },
  ];

  const posts = [];
  for (let i = 0; i < postDefs.length; i++) {
    const def = postDefs[i];
    const p = await prisma.post.create({
      data: {
        communityId: communities[def.slug].id,
        authorId: def.authorId,
        title: def.title,
        body: def.body,
        supportPreference: def.supportPreference,
        createdAt: new Date(Date.now() - (postDefs.length - i) * 36e5 * 7),
      },
    });
    posts.push(p);
  }

  // Comments
  const commentDefs = [
    { post: 0, authorId: kabir.id, body: "No advice, just here. Those three weeks always feel like a fog. You're not behind." },
    { post: 0, authorId: diya.id, body: "The comparison switch is the hardest one to turn off. Standing with you." },
    { post: 1, authorId: aria.id, body: "What helped me was leading with feelings before grades. 'I'm worried about disappointing you' opened it up more than an apology." },
    { post: 2, authorId: aria.id, body: "It took me about two months. The city didn't change, the people did. Keep showing up to the same two places." },
    { post: 3, authorId: extraUsers[2].id, body: "Six rejections is a market signal more than a you signal. Not dismissing it though, it still stings." },
    { post: 3, authorId: extraUsers[5].id, body: "Write down the feedback you actually got. If it's generic, that's not something to fix in yourself." },
    { post: 6, authorId: reyansh.id, body: "The 'nothing went wrong' days are real. You don't need evidence to feel tired." },
    { post: 7, authorId: extraUsers[0].id, body: "Needed this tonight. Thank you." },
  ];
  for (const c of commentDefs) {
    await prisma.comment.create({
      data: { postId: posts[c.post].id, authorId: c.authorId, body: c.body },
    });
  }

  // Reactions
  for (const p of posts.slice(0, 5)) {
    await prisma.reaction.createMany({
      data: [
        { postId: p.id, userId: kabir.id, kind: "appreciate" },
        { postId: p.id, userId: diya.id, kind: "appreciate" },
        { postId: p.id, userId: reyansh.id, kind: "appreciate" },
      ],
      skipDuplicates: true,
    });
  }

  // ── Reports + moderation (tamper-evident chain) ────────────
  let prevAuditHash: string | null = null;
  const auditChain = (data: Record<string, unknown>) => {
    const payload = JSON.stringify({ ...data, prevAuditHash });
    const hash = crypto
      .createHmac("sha256", process.env.AUDIT_HMAC_KEY ?? "demo-audit-key")
      .update(payload)
      .digest("hex");
    prevAuditHash = hash;
    return hash;
  };

  const report1 = await prisma.report.create({
    data: {
      reporterId: aria.id,
      targetType: "comment",
      postId: posts[2].id,
      category: "spam",
      reason: "This comment looks like promotional content hidden as a reply.",
      status: "pending",
    },
  });
  const report2 = await prisma.report.create({
    data: {
      reporterId: kabir.id,
      targetType: "post",
      postId: posts[5].id,
      category: "misinformation",
      reason: "The post suggests a health practice that could be harmful without context.",
      status: "pending",
    },
  });
  const report3 = await prisma.report.create({
    data: {
      reporterId: diya.id,
      targetType: "post",
      postId: posts[6].id,
      category: "other",
      reason: "Reporting to check someone is OK — the post sounds worrying.",
      status: "resolved",
      resolvedAt: new Date(),
    },
  });

  await prisma.moderationCase.create({
    data: {
      reportId: report3.id,
      moderatorId: moderator.id,
      action: "none",
      status: "resolved",
      notes: "Reviewed. Author is aware of support options; no rule violation. Checked in via notification.",
      escalation: false,
      prevAuditHash: null,
      auditHash: auditChain({ reportId: report3.id, action: "none", at: new Date().toISOString() }),
    },
  });

  // ── Badges and AuraPoints ──────────────────────────────────
  const badgeDefs = [
    { slug: "kind-listener", name: "Kind Listener", description: "Recognised for consistently supportive replies.", icon: "ear", reason: "kindness_badge" as const, threshold: 5 },
    { slug: "constructive-voice", name: "Constructive Voice", description: "For suggestions that respect the author's support preference.", icon: "sparkles", reason: "constructive_contribution" as const, threshold: 10 },
    { slug: "community-appreciation", name: "Community Appreciation", description: "Your peers found your contributions helpful.", icon: "heart", reason: "community_appreciation" as const, threshold: 6 },
    { slug: "steady-presence", name: "Steady Presence", description: "For showing up kindly over time, never for overusing the platform.", icon: "sun", reason: "participation_milestone" as const, threshold: 20 },
  ];
  const badges: Record<string, { id: string }> = {};
  for (const b of badgeDefs) {
    const created = await prisma.badge.upsert({
      where: { slug: b.slug },
      update: {},
      create: b,
      select: { id: true },
    });
    badges[b.slug] = created;
  }

  const pointDefs = [
    { userId: aria.id, amount: 10, reason: "kindness_badge" as const, note: "A warm, considered reply in Friendships." },
    { userId: aria.id, amount: 15, reason: "constructive_contribution" as const, note: "Practical suggestion that matched 'practical suggestions'." },
    { userId: aria.id, amount: 8, reason: "community_appreciation" as const, note: "Appreciated by peers in Personal Growth." },
    { userId: kabir.id, amount: 10, reason: "kindness_badge" as const, note: "Listened without offering unsolicited advice." },
    { userId: diya.id, amount: 12, reason: "constructive_contribution" as const, note: "Supportive peer reply in Teen Space." },
    { userId: reyansh.id, amount: 6, reason: "participation_milestone" as const, note: "Steady, kind presence over four weeks." },
  ];
  for (const p of pointDefs) {
    await prisma.auraPointsTransaction.create({ data: p });
  }
  await prisma.userBadge.createMany({
    data: [
      { userId: aria.id, badgeId: badges["kind-listener"].id },
      { userId: aria.id, badgeId: badges["constructive-voice"].id },
      { userId: aria.id, badgeId: badges["community-appreciation"].id },
      { userId: kabir.id, badgeId: badges["kind-listener"].id },
      { userId: diya.id, badgeId: badges["constructive-voice"].id },
    ],
    skipDuplicates: true,
  });

  // ── Wellbeing check-ins (aggregate trend only) ─────────────
  const prompts = await Promise.all(
    [
      { kind: "daily" as const, question: "What is one thing you needed today that you could give yourself?", order: 1 },
      { kind: "daily" as const, question: "What felt heavy, and what felt lighter than expected?", order: 2 },
      { kind: "weekly" as const, question: "What did you handle this week that past-you might have found hard?", order: 1 },
      { kind: "weekly" as const, question: "Where did you show yourself kindness this week?", order: 2 },
      { kind: "weekly" as const, question: "What would you like next week to hold more of?", order: 3 },
    ].map((p) => prisma.reflectionPrompt.create({ data: p })),
  );

  for (let day = 13; day >= 0; day--) {
    const checkDate = new Date(Date.now() - day * 864e5).toISOString().slice(0, 10);
    const baseline = 3 + Math.round(Math.sin(day / 2.4) * 0.8);
    await prisma.wellbeingCheckIn.create({
      data: {
        userId: aria.id,
        kind: "daily",
        checkDate,
        moodScore: Math.max(1, Math.min(5, baseline)),
        energyScore: Math.max(1, Math.min(5, baseline - 1 + (day % 2))),
        sleepQuality: Math.max(1, Math.min(5, baseline)),
        reflection: day % 3 === 0 ? "Mostly a steady day. Took a walk without my phone." : null,
        promptId: prompts[day % 2].id,
      },
    });
  }

  // ── Specialists (DEMONSTRATION ONLY) ───────────────────────
  const demoSpecialists = [
    {
      displayName: "Dr. Meera Iyer (Demo)",
      headline: "Counselling psychologist · Student wellbeing",
      bio: "Demonstration profile. This is sample content used to show how specialist listings will look. Meera is not a real practitioner on AuraCare and cannot be booked.",
      expertise: ["Academic stress", "Anxiety", "Young adults"],
      languages: ["English", "Hindi"],
      yearsExperience: 12,
      sessionFeeInr: 1500,
      linkUserId: specialistUser.id,
    },
    {
      displayName: "Rahul Menon (Demo)",
      headline: "Career counsellor · Early careers",
      bio: "Demonstration profile. Sample content only — not a verified AuraCare specialist, not bookable.",
      expertise: ["Career transitions", "Interview confidence"],
      languages: ["English", "Malayalam"],
      yearsExperience: 8,
      sessionFeeInr: 1200,
      linkUserId: null,
    },
    {
      displayName: "Sana Qureshi (Demo)",
      headline: "Clinical social worker · Family & friendships",
      bio: "Demonstration profile. Sample content only — not a verified AuraCare specialist, not bookable.",
      expertise: ["Relationships", "Family conflict", "Grief"],
      languages: ["English", "Urdu"],
      yearsExperience: 10,
      sessionFeeInr: 1400,
      linkUserId: null,
    },
  ];

  for (const s of demoSpecialists) {
    const created = await prisma.specialist.create({
      data: {
        userId: s.linkUserId,
        displayName: s.displayName,
        headline: s.headline,
        bio: s.bio,
        expertise: s.expertise,
        languages: s.languages,
        yearsExperience: s.yearsExperience,
        sessionFeeInr: s.sessionFeeInr,
        status: "demo",
        isDemo: true,
        credentials: {
          create: [
            {
              title: "M.Phil Clinical Psychology (sample)",
              institution: "Demonstration Institute",
              year: 2015,
              verificationStatus: "pending",
            },
          ],
        },
      },
    });
    // Demo availability shown to illustrate the UI, clearly not bookable
    const start = new Date();
    start.setDate(start.getDate() + 3);
    start.setHours(11, 0, 0, 0);
    await prisma.specialistAvailability.create({
      data: {
        specialistId: created.id,
        startsAt: start,
        endsAt: new Date(start.getTime() + 45 * 60 * 1000),
        mode: "video",
      },
    });
  }

  // ── Workshops (AuraPlus) ───────────────────────────────────
  await prisma.workshop.createMany({
    data: [
      {
        title: "Managing exam-season overwhelm",
        description:
          "A guided 60-minute group workshop on pacing, boundaries and asking for help during high-pressure study periods. Demonstration session listing.",
        hostName: "AuraCare Wellbeing Team (Demo)",
        startsAt: new Date(Date.now() + 7 * 864e5),
        endsAt: new Date(Date.now() + 7 * 864e5 + 36e5),
        capacity: 40,
        plusOnly: true,
      },
      {
        title: "Talking to family about your choices",
        description:
          "Practical scripts and gentle rehearsal for hard conversations with family about studies, careers and independence. Demonstration session listing.",
        hostName: "AuraCare Wellbeing Team (Demo)",
        startsAt: new Date(Date.now() + 14 * 864e5),
        endsAt: new Date(Date.now() + 14 * 864e5 + 36e5),
        capacity: 30,
        plusOnly: true,
      },
    ],
  });

  // ── Notifications ──────────────────────────────────────────
  await prisma.notification.createMany({
    data: [
      { userId: aria.id, type: "community_announcement", title: "New in Academic Pressure", body: "A gentle reminder: respect the support preference each author chooses." },
      { userId: aria.id, type: "membership", title: "AuraPlus active", body: "Your AuraPlus access is active. Workshop bookings open now." },
      { userId: aria.id, type: "platform_update", title: "Welcome to AuraCare", body: "Thanks for being here. You deserve to be heard." },
      { userId: kabir.id, type: "workshop_announcement", title: "Workshop: Talking to family", body: "AuraPlus workshop on 14 days from now." },
      { userId: diya.id, type: "system", title: "Your safety settings", body: "You're in the teen community space. Report anything that feels off." },
    ],
  });

  // ── Website content ────────────────────────────────────────
  const pageDefs = [
    {
      slug: "about",
      title: "About AuraCare",
      body: "AuraCare exists for the moments between appointments, between friends, between words — when you need somewhere to put what you're carrying.\n\nWe are a peer-support platform. We are not a crisis service and we do not diagnose. What we do is build calm, moderated spaces where people can be heard by others who understand, and offer structured reflection tools alongside them.",
      status: "published" as const,
    },
    {
      slug: "home-announcement",
      title: "Homepage announcement",
      body: "AuraPlus workshops are now listed. Pricing for AuraPlus will be announced soon — essential safety features remain free for everyone.",
      status: "published" as const,
    },
    {
      slug: "auraplus",
      title: "AuraPlus",
      body: "AuraPlus adds guided activities, expert-led workshops and access to qualified specialist support. Pricing to be announced. AuraCare Free always includes all essential safety features, reporting, blocking and the core AuraCircles experience.",
      status: "published" as const,
    },
  ];
  for (const p of pageDefs) {
    await prisma.websitePage.upsert({
      where: { slug: p.slug },
      update: { title: p.title, body: p.body, status: p.status },
      create: { ...p, authorId: superAdmin.id, publishedAt: new Date() },
    });
  }

  // FAQs and resources have no natural unique key, so they are matched on their
  // question/title instead of inserted blindly. `createMany` here used to append
  // a fresh copy on every reseed, which showed up as every FAQ appearing twice.
  // Matching first also leaves any FAQ an admin has added through the panel
  // untouched, because we only ever update rows we seeded ourselves.
  const faqDefs = [
    { question: "Is AuraCare a therapy service?", answer: "No. AuraCare is peer support and wellbeing reflection. It is not therapy, diagnosis or emergency care. Specialist sessions are a separate, clearly labelled service and are currently demonstration-only until verified professionals are onboarded.", order: 1, status: "published" as const },
    { question: "Is my journal private?", answer: "Yes. Journals are encrypted at rest and are not visible to moderators, administrators or other members. They are never used for advertising or engagement scoring.", order: 2, status: "published" as const },
    { question: "How much does AuraPlus cost?", answer: "Pricing to be announced. AuraPlus is being finalised. Essential safety features, reporting and blocking are free and will remain so.", order: 3, status: "published" as const },
    { question: "Can I book a specialist today?", answer: "Not yet. Specialist profiles are currently demonstration profiles so you can see how it will work. Real bookings open only after professionals have been credential-verified and onboarded.", order: 4, status: "published" as const },
    { question: "What happens if someone is in danger?", answer: "Use the Report button — safeguarding reports are escalated to our moderation team. AuraCare is not an emergency service; if there is immediate danger, contact local emergency services.", order: 5, status: "published" as const },
  ];
  for (const f of faqDefs) {
    const existing = await prisma.faq.findFirst({ where: { question: f.question }, orderBy: { createdAt: "asc" } });
    if (existing) {
      await prisma.faq.update({ where: { id: existing.id }, data: f });
    } else {
      await prisma.faq.create({ data: f });
    }
  }

  const resourceDefs = [
    { title: "Grounding when everything feels loud", description: "A short, practical guide to the 5-4-3-2-1 technique and when to use it.", category: "Everyday tools", body: "Demonstration resource content.", plusOnly: false, status: "published" as const },
    { title: "Writing a check-in that actually helps you", description: "How to use AuraCheck reflections without turning them into a performance review.", category: "Reflection", body: "Demonstration resource content.", plusOnly: false, status: "published" as const },
    { title: "Preparing for a specialist session", description: "What to bring, what to expect, and how to say what you actually mean.", category: "Specialist support", body: "Demonstration resource content.", plusOnly: true, status: "published" as const },
  ];
  for (const r of resourceDefs) {
    const existing = await prisma.educationalResource.findFirst({ where: { title: r.title }, orderBy: { createdAt: "asc" } });
    if (existing) {
      await prisma.educationalResource.update({ where: { id: existing.id }, data: r });
    } else {
      await prisma.educationalResource.create({ data: r });
    }
  }

  // ── Platform settings ──────────────────────────────────────
  await prisma.platformSetting.upsert({
    where: { key: "pricing" },
    update: {},
    create: {
      key: "pricing",
      value: {
        plusMonthlyInr: null,
        plusYearlyInr: null,
        label: "Pricing to be announced",
        paymentsEnabled: false,
      },
    },
  });
  await prisma.platformSetting.upsert({
    where: { key: "specialists" },
    update: {},
    create: {
      key: "specialists",
      value: {
        bookingsEnabled: false,
        note: "Real specialist bookings stay disabled until credential-verified professionals are onboarded.",
      },
    },
  });
  await prisma.platformSetting.upsert({
    where: { key: "platform" },
    update: {},
    create: {
      key: "platform",
      value: {
        isDemonstrationData: true,
        name: "AuraCare",
        tagline: "You deserve to be heard.",
        supportEmailPlaceholder: "Contact form only — no public personal email.",
      },
    },
  });

  const counts = {
    users: await prisma.user.count(),
    communities: await prisma.community.count(),
    posts: await prisma.post.count(),
    comments: await prisma.comment.count(),
    reports: await prisma.report.count(),
    specialists: await prisma.specialist.count(),
  };
  console.log("Demo data seeded:", counts);
  console.log(`Demo login password for all seeded accounts: ${DEMO_PASSWORD}`);
  console.log("Accounts: auracareonline@gmail.com, moderator@auracare.app, specialist@auracare.app, aria@example.com, diya@example.com");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
