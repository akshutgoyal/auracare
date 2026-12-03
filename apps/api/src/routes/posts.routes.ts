import { Router } from "express";
import { prisma } from "@auracare/database";
import {
  createPostSchema,
  updatePostSchema,
  feedQuerySchema,
  createCommentSchema,
} from "@auracare/validation";
import type { SupportPreference } from "@auracare/shared-types";
import { authenticate, requireActive } from "../middleware/auth.js";
import { validate, validateQuery } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, created, noContent, paginated } from "../lib/http.js";
import { ageRestricted, forbidden, notFound } from "../lib/errors.js";
import { canAccessCommunity } from "../lib/age.js";
import { recordAudit } from "../lib/auditLog.js";
import { writeLimiter } from "../middleware/rateLimit.js";

export const postsRouter: Router = Router();

postsRouter.use(authenticate);

/** Users never see posts by people they blocked, or who blocked them. */
async function blockedIds(userId: string): Promise<string[]> {
  const rows = await prisma.userBlock.findMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
    select: { blockerId: true, blockedId: true },
  });
  const set = new Set<string>();
  for (const r of rows) {
    set.add(r.blockerId === userId ? r.blockedId : r.blockerId);
  }
  return [...set];
}

function serializePost(
  post: {
    id: string;
    communityId: string;
    authorId: string;
    title: string;
    body: string;
    supportPreference: string;
    isRemoved: boolean;
    createdAt: Date;
    updatedAt: Date;
    community: { name: string; slug: string };
    author: { profile: { displayName: string; avatarUrl: string | null } | null };
    _count?: { comments: number; reactions: number };
    reactions?: { id: string }[];
  },
) {
  return {
    id: post.id,
    communityId: post.communityId,
    communityName: post.community.name,
    communitySlug: post.community.slug,
    authorId: post.authorId,
    authorName: post.author.profile?.displayName ?? "AuraCare member",
    authorAvatarUrl: post.author.profile?.avatarUrl ?? null,
    title: post.title,
    body: post.body,
    supportPreference: post.supportPreference as SupportPreference,
    likeCount: post._count?.reactions ?? 0,
    commentCount: post._count?.comments ?? 0,
    hasLiked: (post.reactions?.length ?? 0) > 0,
    isRemoved: post.isRemoved,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
  };
}

postsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = validateQuery(feedQuerySchema, req.query);
    const user = req.user!;
    const excluded = await blockedIds(user.id);

    // Only communities the user's age band may access are ever queried
    const communities = await prisma.community.findMany({
      where: { isArchived: false, ...(query.communityId ? { id: query.communityId } : {}) },
      select: { id: true, ageBands: true },
    });
    const allowed = communities.filter((c) => canAccessCommunity(user.ageBand, c.ageBands)).map((c) => c.id);

    const where = {
      communityId: { in: allowed },
      isRemoved: false,
      authorId: { notIn: excluded },
      ...(query.supportPreference ? { supportPreference: query.supportPreference } : {}),
    };

    const [total, posts] = await Promise.all([
      prisma.post.count({ where }),
      prisma.post.findMany({
        where,
        include: {
          community: { select: { name: true, slug: true } },
          author: { include: { profile: true } },
          _count: { select: { comments: { where: { isRemoved: false } }, reactions: true } },
          reactions: { where: { userId: user.id }, select: { id: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);

    return ok(res, paginated(posts.map(serializePost), total, query.page, query.pageSize), 200, {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    });
  }),
);

postsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const post = await prisma.post.findUnique({
      where: { id: req.params.id },
      include: {
        community: { select: { name: true, slug: true, ageBands: true } },
        author: { include: { profile: true } },
        _count: { select: { comments: { where: { isRemoved: false } }, reactions: true } },
        reactions: { where: { userId: req.user!.id }, select: { id: true } },
      },
    });
    if (!post || post.isRemoved) throw notFound("That post is no longer available.");
    if (!canAccessCommunity(req.user!.ageBand, post.community.ageBands)) {
      throw ageRestricted();
    }
    return ok(res, serializePost(post));
  }),
);

postsRouter.post(
  "/",
  writeLimiter,
  requireActive,
  validate(createPostSchema),
  asyncHandler(async (req, res) => {
    const community = await prisma.community.findUnique({ where: { id: req.body.communityId } });
    if (!community || community.isArchived) throw notFound("That community does not exist.");
    if (!canAccessCommunity(req.user!.ageBand, community.ageBands)) {
      throw ageRestricted("This community is not available for your age group.");
    }

    // Posting requires joining the community
    const membership = await prisma.communityMembership.findUnique({
      where: { communityId_userId: { communityId: community.id, userId: req.user!.id } },
    });
    if (!membership) throw forbidden("Join this community before posting.");

    const post = await prisma.post.create({
      data: {
        communityId: community.id,
        authorId: req.user!.id,
        title: req.body.title,
        body: req.body.body,
        supportPreference: req.body.supportPreference,
      },
      include: {
        community: { select: { name: true, slug: true } },
        author: { include: { profile: true } },
        _count: { select: { comments: true, reactions: true } },
      },
    });

    await recordAudit({
      actorId: req.user!.id,
      action: "post.create",
      entityType: "Post",
      entityId: post.id,
      metadata: { communityId: community.id, supportPreference: post.supportPreference },
    });

    return created(res, serializePost(post));
  }),
);

postsRouter.patch(
  "/:id",
  requireActive,
  validate(updatePostSchema),
  asyncHandler(async (req, res) => {
    const post = await prisma.post.findUnique({ where: { id: req.params.id } });
    if (!post || post.isRemoved) throw notFound();
    if (post.authorId !== req.user!.id) throw forbidden("You can only edit your own posts.");
    const updated = await prisma.post.update({
      where: { id: post.id },
      data: req.body,
      include: {
        community: { select: { name: true, slug: true } },
        author: { include: { profile: true } },
        _count: { select: { comments: true, reactions: true } },
      },
    });
    return ok(res, serializePost(updated));
  }),
);

postsRouter.delete(
  "/:id",
  requireActive,
  asyncHandler(async (req, res) => {
    const post = await prisma.post.findUnique({ where: { id: req.params.id } });
    if (!post) throw notFound();
    if (post.authorId !== req.user!.id) throw forbidden("You can only delete your own posts.");
    await prisma.post.update({
      where: { id: post.id },
      data: { isRemoved: true, removedAt: new Date(), removedById: req.user!.id, removalReason: "Author deleted" },
    });
    await recordAudit({
      actorId: req.user!.id,
      action: "post.self_delete",
      entityType: "Post",
      entityId: post.id,
    });
    return noContent(res);
  }),
);

postsRouter.post(
  "/:id/appreciate",
  requireActive,
  asyncHandler(async (req, res) => {
    const post = await prisma.post.findUnique({
      where: { id: req.params.id },
      include: { community: true },
    });
    if (!post || post.isRemoved) throw notFound();
    if (!canAccessCommunity(req.user!.ageBand, post.community.ageBands)) throw ageRestricted();

    const existing = await prisma.reaction.findUnique({
      where: { userId_postId_kind: { userId: req.user!.id, postId: post.id, kind: "appreciate" } },
    });

    if (existing) {
      await prisma.reaction.delete({ where: { id: existing.id } });
      return ok(res, { appreciated: false });
    }

    await prisma.reaction.create({
      data: { userId: req.user!.id, postId: post.id, kind: "appreciate" },
    });
    return ok(res, { appreciated: true });
  }),
);

// ── Comments ────────────────────────────────────────────────

postsRouter.get(
  "/:id/comments",
  asyncHandler(async (req, res) => {
    const post = await prisma.post.findUnique({
      where: { id: req.params.id },
      include: { community: { select: { ageBands: true } } },
    });
    if (!post || post.isRemoved) throw notFound();
    if (!canAccessCommunity(req.user!.ageBand, post.community.ageBands)) throw ageRestricted();

    const excluded = await blockedIds(req.user!.id);
    const comments = await prisma.comment.findMany({
      where: { postId: post.id, isRemoved: false, authorId: { notIn: excluded } },
      include: { author: { include: { profile: true } } },
      orderBy: { createdAt: "asc" },
    });

    return ok(
      res,
      comments.map((c) => ({
        id: c.id,
        postId: c.postId,
        authorId: c.authorId,
        authorName: c.author.profile?.displayName ?? "AuraCare member",
        authorAvatarUrl: c.author.profile?.avatarUrl ?? null,
        body: c.body,
        isRemoved: c.isRemoved,
        createdAt: c.createdAt.toISOString(),
      })),
    );
  }),
);

postsRouter.post(
  "/:id/comments",
  writeLimiter,
  requireActive,
  validate(createCommentSchema),
  asyncHandler(async (req, res) => {
    const post = await prisma.post.findUnique({
      where: { id: req.params.id },
      include: { community: true },
    });
    if (!post || post.isRemoved) throw notFound();
    if (!canAccessCommunity(req.user!.ageBand, post.community.ageBands)) throw ageRestricted();

    const comment = await prisma.comment.create({
      data: { postId: post.id, authorId: req.user!.id, body: req.body.body },
      include: { author: { include: { profile: true } } },
    });

    // Notify the post author (never for self-replies)
    if (post.authorId !== req.user!.id) {
      await prisma.notification.create({
        data: {
          userId: post.authorId,
          type: "system",
          title: "New reply in your circle",
          body: `${req.user!.displayName} replied to "${post.title}".`,
        },
      });
    }

    await recordAudit({
      actorId: req.user!.id,
      action: "comment.create",
      entityType: "Comment",
      entityId: comment.id,
      metadata: { postId: post.id },
    });

    return created(res, {
      id: comment.id,
      postId: comment.postId,
      authorId: comment.authorId,
      authorName: comment.author.profile?.displayName ?? "AuraCare member",
      authorAvatarUrl: comment.author.profile?.avatarUrl ?? null,
      body: comment.body,
      isRemoved: comment.isRemoved,
      createdAt: comment.createdAt.toISOString(),
    });
  }),
);
