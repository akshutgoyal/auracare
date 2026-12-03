import { Router } from "express";
import { prisma } from "@auracare/database";
import { createCommentSchema } from "@auracare/validation";
import { authenticate, requireActive } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, created, noContent } from "../lib/http.js";
import { forbidden, notFound } from "../lib/errors.js";
import { recordAudit } from "../lib/auditLog.js";

export const commentsRouter: Router = Router();

commentsRouter.use(authenticate);

commentsRouter.patch(
  "/:id",
  requireActive,
  validate(createCommentSchema),
  asyncHandler(async (req, res) => {
    const comment = await prisma.comment.findUnique({ where: { id: req.params.id } });
    if (!comment || comment.isRemoved) throw notFound();
    if (comment.authorId !== req.user!.id) throw forbidden("You can only edit your own comments.");
    const updated = await prisma.comment.update({
      where: { id: comment.id },
      data: { body: req.body.body },
      include: { author: { include: { profile: true } } },
    });
    return ok(res, {
      id: updated.id,
      postId: updated.postId,
      authorId: updated.authorId,
      authorName: updated.author.profile?.displayName ?? "AuraCare member",
      body: updated.body,
      isRemoved: updated.isRemoved,
      createdAt: updated.createdAt.toISOString(),
    });
  }),
);

commentsRouter.delete(
  "/:id",
  requireActive,
  asyncHandler(async (req, res) => {
    const comment = await prisma.comment.findUnique({ where: { id: req.params.id } });
    if (!comment) throw notFound();
    if (comment.authorId !== req.user!.id) throw forbidden("You can only delete your own comments.");
    await prisma.comment.update({
      where: { id: comment.id },
      data: { isRemoved: true, removedAt: new Date(), removedById: req.user!.id },
    });
    await recordAudit({
      actorId: req.user!.id,
      action: "comment.self_delete",
      entityType: "Comment",
      entityId: comment.id,
    });
    return noContent(res);
  }),
);

commentsRouter.post(
  "/:id/appreciate",
  requireActive,
  asyncHandler(async (req, res) => {
    const comment = await prisma.comment.findUnique({ where: { id: req.params.id } });
    if (!comment || comment.isRemoved) throw notFound();

    const existing = await prisma.reaction.findUnique({
      where: {
        userId_commentId_kind: { userId: req.user!.id, commentId: comment.id, kind: "appreciate" },
      },
    });
    if (existing) {
      await prisma.reaction.delete({ where: { id: existing.id } });
      return ok(res, { appreciated: false });
    }
    await prisma.reaction.create({
      data: { userId: req.user!.id, commentId: comment.id, kind: "appreciate" },
    });
    return ok(res, { appreciated: true });
  }),
);
