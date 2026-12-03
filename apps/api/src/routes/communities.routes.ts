import { Router } from "express";
import { prisma } from "@auracare/database";
import { createCommunitySchema, updateCommunitySchema } from "@auracare/validation";
import { authenticate, requireActive, requireModerator } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, created, noContent } from "../lib/http.js";
import { ageRestricted, conflict, notFound, forbidden } from "../lib/errors.js";
import { canAccessCommunity } from "../lib/age.js";
import { recordAudit } from "../lib/auditLog.js";

export const communitiesRouter: Router = Router();

communitiesRouter.use(authenticate);

async function membershipSet(userId: string): Promise<Set<string>> {
  const rows = await prisma.communityMembership.findMany({
    where: { userId },
    select: { communityId: true },
  });
  return new Set(rows.map((r) => r.communityId));
}

communitiesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const communities = await prisma.community.findMany({
      where: { isArchived: false },
      include: {
        _count: { select: { memberships: true, posts: { where: { isRemoved: false } } } },
      },
      orderBy: { name: "asc" },
    });

    const joined = await membershipSet(user.id);
    const visible = communities.filter((c) => canAccessCommunity(user.ageBand, c.ageBands));

    return ok(
      res,
      visible.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        category: c.category,
        ageBands: c.ageBands,
        memberCount: c._count.memberships,
        postCount: c._count.posts,
        isMember: joined.has(c.id),
        isArchived: c.isArchived,
        guidelines: c.guidelines,
      })),
    );
  }),
);

communitiesRouter.get(
  "/:slug",
  asyncHandler(async (req, res) => {
    const community = await prisma.community.findUnique({
      where: { slug: req.params.slug },
      include: {
        _count: { select: { memberships: true, posts: { where: { isRemoved: false } } } },
      },
    });
    if (!community) throw notFound("That community does not exist.");
    if (!canAccessCommunity(req.user!.ageBand, community.ageBands)) {
      throw ageRestricted("This community is not available for your age group.");
    }
    const membership = await prisma.communityMembership.findUnique({
      where: { communityId_userId: { communityId: community.id, userId: req.user!.id } },
    });

    return ok(res, {
      id: community.id,
      slug: community.slug,
      name: community.name,
      description: community.description,
      category: community.category,
      ageBands: community.ageBands,
      memberCount: community._count.memberships,
      postCount: community._count.posts,
      isMember: Boolean(membership),
      isArchived: community.isArchived,
      guidelines: community.guidelines,
    });
  }),
);

communitiesRouter.post(
  "/:slug/join",
  requireActive,
  asyncHandler(async (req, res) => {
    const community = await prisma.community.findUnique({ where: { slug: req.params.slug } });
    if (!community) throw notFound("That community does not exist.");
    if (community.isArchived) throw conflict("This community has been archived.");
    if (!canAccessCommunity(req.user!.ageBand, community.ageBands)) {
      throw ageRestricted("This community is not available for your age group.");
    }

    await prisma.communityMembership.upsert({
      where: { communityId_userId: { communityId: community.id, userId: req.user!.id } },
      update: {},
      create: { communityId: community.id, userId: req.user!.id },
    });

    await recordAudit({
      actorId: req.user!.id,
      action: "community.join",
      entityType: "Community",
      entityId: community.id,
    });

    return created(res, { joined: true, communityId: community.id });
  }),
);

communitiesRouter.delete(
  "/:slug/leave",
  asyncHandler(async (req, res) => {
    const community = await prisma.community.findUnique({ where: { slug: req.params.slug } });
    if (!community) throw notFound("That community does not exist.");
    await prisma.communityMembership.deleteMany({
      where: { communityId: community.id, userId: req.user!.id },
    });
    return noContent(res);
  }),
);

// ── Moderation / admin community management ─────────────────

communitiesRouter.post(
  "/",
  requireModerator,
  validate(createCommunitySchema),
  asyncHandler(async (req, res) => {
    const community = await prisma.community.create({ data: req.body });
    await recordAudit({
      actorId: req.user!.id,
      action: "community.create",
      entityType: "Community",
      entityId: community.id,
      metadata: { slug: community.slug },
    });
    return created(res, community);
  }),
);

communitiesRouter.patch(
  "/:id",
  requireModerator,
  validate(updateCommunitySchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.community.findUnique({ where: { id: req.params.id } });
    if (!existing) throw notFound();
    const community = await prisma.community.update({ where: { id: req.params.id }, data: req.body });
    await recordAudit({
      actorId: req.user!.id,
      action: "community.update",
      entityType: "Community",
      entityId: community.id,
      metadata: { fields: Object.keys(req.body) },
    });
    return ok(res, community);
  }),
);

communitiesRouter.post(
  "/:id/moderators",
  requireModerator,
  asyncHandler(async (req, res) => {
    const { userId } = req.body as { userId?: string };
    if (!userId) throw notFound("A userId is required.");
    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) throw notFound("That user does not exist.");
    if (req.user!.role !== "super_admin" && target.role === "super_admin") {
      throw forbidden("Only a Super Admin can assign moderators to that account.");
    }
    const communityId = req.params.id as string;
    const assignment = await prisma.communityModerator.upsert({
      where: { communityId_userId: { communityId, userId } },
      update: {},
      create: { communityId, userId },
    });
    await recordAudit({
      actorId: req.user!.id,
      action: "community.moderator_assigned",
      entityType: "Community",
      entityId: req.params.id,
      metadata: { userId },
    });
    return created(res, assignment);
  }),
);

communitiesRouter.delete(
  "/:id",
  requireModerator,
  asyncHandler(async (req, res) => {
    const community = await prisma.community.update({
      where: { id: req.params.id },
      data: { isArchived: true },
    });
    await recordAudit({
      actorId: req.user!.id,
      action: "community.archive",
      entityType: "Community",
      entityId: community.id,
    });
    return ok(res, { archived: true, id: community.id });
  }),
);
