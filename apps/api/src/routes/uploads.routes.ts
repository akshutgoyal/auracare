import { Router } from "express";
import multer from "multer";
import { prisma } from "@auracare/database";
import { authenticate, requireActive } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, noContent } from "../lib/http.js";
import { badRequest, forbidden, notConfigured } from "../lib/errors.js";
import { recordAudit } from "../lib/auditLog.js";
import {
  deleteAvatar,
  detectImageType,
  isMediaConfigured,
  uploadAvatar,
  MediaNotConfiguredError,
} from "../lib/media.js";

export const uploadsRouter: Router = Router();

uploadsRouter.use(authenticate);

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * In-memory upload with a hard size cap and a single file.
 *
 * The declared mimetype is not trusted — the real format is sniffed from the
 * bytes afterwards, because an .svg or .html renamed to .png would otherwise be
 * stored and served from the media domain.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
});

uploadsRouter.post(
  "/avatar",
  requireActive,
  (req, res, next) => {
    // Fail before buffering anything if the deployment has no media account.
    if (!isMediaConfigured()) {
      next(notConfigured("Avatar uploads are not configured on this server."));
      return;
    }
    upload.single("avatar")(req, res, (error) => {
      if (!error) {
        next();
        return;
      }
      if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
        next(badRequest("That image is larger than 5 MB. Please choose a smaller file."));
        return;
      }
      next(badRequest("That upload could not be read."));
    });
  },
  asyncHandler(async (req, res) => {
    const file = req.file;
    if (!file) throw badRequest("Choose an image to upload.");

    const kind = detectImageType(file.buffer);
    if (!kind) {
      throw badRequest("Please upload a JPEG, PNG or WebP image.");
    }

    let stored;
    try {
      stored = await uploadAvatar(req.user!.id, file.buffer);
    } catch (error) {
      if (error instanceof MediaNotConfiguredError) {
        throw notConfigured("Avatar uploads are not configured on this server.");
      }
      throw error;
    }

    await prisma.userProfile.update({
      where: { userId: req.user!.id },
      data: { avatarUrl: stored.url },
    });

    await recordAudit({
      actorId: req.user!.id,
      action: "user.avatar_updated",
      entityType: "UserProfile",
      entityId: req.user!.id,
      metadata: { publicId: stored.publicId },
    });

    return ok(res, { avatarUrl: stored.url });
  }),
);

uploadsRouter.delete(
  "/avatar",
  requireActive,
  asyncHandler(async (req, res) => {
    if (!isMediaConfigured()) {
      throw notConfigured("Avatar uploads are not configured on this server.");
    }

    await deleteAvatar(req.user!.id);
    await prisma.userProfile.update({
      where: { userId: req.user!.id },
      data: { avatarUrl: null },
    });

    await recordAudit({
      actorId: req.user!.id,
      action: "user.avatar_removed",
      entityType: "UserProfile",
      entityId: req.user!.id,
    });

    return noContent(res);
  }),
);

/**
 * Whether this deployment can accept uploads. The clients use this to hide the
 * upload control entirely rather than showing a button that would 503.
 */
uploadsRouter.get(
  "/capabilities",
  asyncHandler(async (_req, res) => ok(res, { avatarUpload: isMediaConfigured() })),
);

// Staff must never be able to change a member's avatar, so moderation-style
// overrides are deliberately absent. Only the owning member can write here.
uploadsRouter.use((_req, _res, next) => next(forbidden()));
