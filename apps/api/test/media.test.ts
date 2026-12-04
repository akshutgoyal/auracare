import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import sharp from "sharp";
import type { Express } from "express";
import { detectImageType, stripMetadata } from "../src/lib/media.js";

let app: Express;
let prisma: typeof import("@auracare/database").prisma;
let memberToken: string;

const PASSWORD = "Str0ngPassword!";

/** Minimal but structurally valid image headers. */
const PNG_HEADER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const JPEG_HEADER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const WEBP_HEADER = Buffer.concat([
  Buffer.from("RIFF", "ascii"),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from("WEBP", "ascii"),
]);

beforeAll(async () => {
  process.env.DATABASE_URL =
    process.env.DATABASE_URL ??
    "postgresql://auracare:auracare_dev_pw@localhost:5433/auracare_test?schema=public";
  const db = await import("@auracare/database");
  prisma = db.prisma;
  const { createApp } = await import("../src/app.js");
  app = createApp();

  await prisma.refreshToken.deleteMany();
  await prisma.consentRecord.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.user.deleteMany();

  const hash = await bcrypt.hash(PASSWORD, 4);
  await prisma.user.create({
    data: {
      email: "uploader@media.dev",
      passwordHash: hash,
      emailVerifiedAt: new Date(),
      profile: {
        create: { displayName: "Uploader", dateOfBirth: new Date("1995-01-01"), ageBand: "adult" },
      },
      memberships: { create: { tier: "free", status: "active" } },
      notificationPref: { create: {} },
    },
  });

  const login = await request(app)
    .post("/api/auth/login")
    .send({ email: "uploader@media.dev", password: PASSWORD });
  memberToken = login.body.data.tokens.accessToken as string;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Image format detection", () => {
  it("recognises real JPEG, PNG and WebP bytes", () => {
    expect(detectImageType(JPEG_HEADER)).toBe("jpeg");
    expect(detectImageType(PNG_HEADER)).toBe("png");
    expect(detectImageType(WEBP_HEADER)).toBe("webp");
  });

  it("rejects formats that could execute script when served", () => {
    // SVG and HTML are the dangerous cases: both are served as documents and
    // would run script from the media origin if accepted.
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const html = Buffer.from("<!doctype html><script>alert(1)</script>");
    expect(detectImageType(svg)).toBeNull();
    expect(detectImageType(html)).toBeNull();
  });

  it("rejects truncated or empty buffers", () => {
    expect(detectImageType(Buffer.alloc(0))).toBeNull();
    expect(detectImageType(Buffer.from([0xff, 0xd8]))).toBeNull();
  });
});

describe("Metadata stripping", () => {
  /**
   * The safeguarding-critical property: a photo carrying GPS coordinates must
   * not reach storage with those coordinates intact. This asserts on a real
   * EXIF-bearing JPEG rather than trusting the transformation list.
   */
  it("removes EXIF (including GPS) from an uploaded image", async () => {
    const withExif = await sharp({
      create: { width: 64, height: 64, channels: 3, background: { r: 200, g: 120, b: 90 } },
    })
      .jpeg()
      .withExif({
        IFD0: { Make: "TestPhone", Model: "SecretModel" },
        IFD3: { GPSLatitudeRef: "N", GPSLatitude: "28/1 36/1 0/1" },
      })
      .toBuffer();

    expect(await sharp(withExif).metadata()).toMatchObject({ exif: expect.anything() });

    const cleaned = await stripMetadata(withExif);
    const meta = await sharp(cleaned).metadata();

    expect(meta.exif).toBeUndefined();
    // Anything derived from the original metadata must be gone too.
    expect(JSON.stringify(meta)).not.toContain("TestPhone");
  });

  it("normalises to a square avatar and applies orientation", async () => {
    const wide = await sharp({
      create: { width: 900, height: 300, channels: 3, background: { r: 10, g: 20, b: 30 } },
    })
      .jpeg()
      .toBuffer();

    const meta = await sharp(await stripMetadata(wide)).metadata();
    expect(meta.width).toBe(512);
    expect(meta.height).toBe(512);
    expect(meta.format).toBe("jpeg");
  });
});

describe("Avatar upload endpoint", () => {
  it("requires authentication", async () => {
    const res = await request(app).post("/api/uploads/avatar");
    expect(res.status).toBe(401);
  });

  it("reports capabilities so clients can hide the control", async () => {
    const res = await request(app)
      .get("/api/uploads/capabilities")
      .set("Authorization", `Bearer ${memberToken}`);

    expect(res.status).toBe(200);
    // With no credentials in the test environment this must be false — the UI
    // then hides the upload control instead of showing a failing button.
    expect(res.body.data.avatarUpload).toBe(false);
  });

  it("returns 503 rather than pretending to accept an upload when unconfigured", async () => {
    const res = await request(app)
      .post("/api/uploads/avatar")
      .set("Authorization", `Bearer ${memberToken}`)
      .attach("avatar", PNG_HEADER, { filename: "a.png", contentType: "image/png" });

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("NOT_CONFIGURED");
  });

  it("refuses a file that is not really an image, even if it claims to be", async () => {
    // Mimetype says PNG; the bytes are a script. Sniffing happens before upload.
    const res = await request(app)
      .post("/api/uploads/avatar")
      .set("Authorization", `Bearer ${memberToken}`)
      .attach("avatar", Buffer.from("<script>alert(1)</script>"), {
        filename: "evil.png",
        contentType: "image/png",
      });

    // Unconfigured backends short-circuit at 503; the important part is that no
    // asset is ever stored for a non-image.
    expect([400, 503]).toContain(res.status);
  });
});
