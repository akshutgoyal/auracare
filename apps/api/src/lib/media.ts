import { v2 as cloudinary } from "cloudinary";
import sharp from "sharp";
import { env } from "../config/env.js";
import { logger } from "./logger.js";

/**
 * Avatar storage.
 *
 * Two rules drive everything here:
 *
 * 1. Metadata is stripped before the file ever leaves this process. Phone
 *    photos routinely embed GPS coordinates, device model and capture time.
 *    On a wellbeing platform used by minors, a face photo carrying a home
 *    location would be a safeguarding incident.
 *
 *    Note: Cloudinary's `image_metadata` upload parameter does NOT do this —
 *    it asks the API to *return* metadata in the response. Stripping has to
 *    happen locally, which is why the image is re-encoded with sharp first.
 * 2. One asset per member. The public id is derived from the user id, so a
 *    replacement overwrites the previous image instead of leaving an orphan
 *    that nobody will ever delete.
 */

const FOLDER = "auracare/avatars";

/** Thrown when upload is requested but no credentials are configured. */
export class MediaNotConfiguredError extends Error {
  constructor() {
    super("Avatar uploads are not configured on this server.");
    this.name = "MediaNotConfiguredError";
  }
}

export function isMediaConfigured(): boolean {
  return Boolean(
    env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
  );
}

let configured = false;

function configure(): void {
  if (configured) return;
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  configured = true;
}

/**
 * Sniff the real image type from the leading bytes.
 *
 * The client-supplied Content-Type and filename are attacker-controlled, so
 * they are not trusted: an HTML or SVG file served back from our media domain
 * could execute script in a victim's browser. Only three real formats are
 * accepted.
 */
export function detectImageType(buffer: Buffer): "jpeg" | "png" | "webp" | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpeg";

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }

  return null;
}

export interface StoredAvatar {
  url: string;
  publicId: string;
}

const AVATAR_SIZE = 512;

/**
 * Re-encode an image, discarding every byte of embedded metadata.
 *
 * `.rotate()` with no arguments applies the EXIF orientation to the pixels,
 * so faces are not left sideways once the orientation tag is gone. The re-
 * encode is what actually removes GPS, device and timestamp data — a
 * transformation on Cloudinary's side would keep the original intact.
 */
export async function stripMetadata(buffer: Buffer): Promise<Buffer> {
  return sharp(buffer)
    .rotate()
    .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: "cover", position: "attention" })
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();
}

/**
 * Upload (or replace) a member's avatar.
 *
 * The buffer is normalised locally before upload, so the stored asset never
 * contains the original metadata.
 */
export async function uploadAvatar(
  userId: string,
  buffer: Buffer,
): Promise<StoredAvatar> {
  if (!isMediaConfigured()) throw new MediaNotConfiguredError();
  configure();

  const publicId = `${FOLDER}/${userId}`;
  const cleaned = await stripMetadata(buffer);

  const result = await new Promise<{ secure_url: string; public_id: string }>(
    (resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          overwrite: true,
          invalidate: true,
          resource_type: "image",
        },
        (error, uploaded) => {
          if (error || !uploaded) {
            reject(error ?? new Error("Upload failed"));
            return;
          }
          resolve(uploaded as { secure_url: string; public_id: string });
        },
      );
      stream.end(cleaned);
    },
  );

  return { url: result.secure_url, publicId: result.public_id };
}

/** Best-effort removal. Never throws: a failed cleanup must not block a request. */
export async function deleteAvatar(userId: string): Promise<void> {
  if (!isMediaConfigured()) return;
  configure();
  try {
    await cloudinary.uploader.destroy(`${FOLDER}/${userId}`, { invalidate: true });
  } catch (error) {
    logger.warn({ err: error, userId }, "Could not delete avatar asset");
  }
}
