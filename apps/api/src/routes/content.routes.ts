import { Router } from "express";
import { prisma } from "@auracare/database";
import { websitePageSchema, faqSchema, contactMessageSchema } from "@auracare/validation";
import { optionalAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import { ok, created, noContent } from "../lib/http.js";
import { notFound } from "../lib/errors.js";
import { seniorAdminOnly } from "./admin.helpers.js";
import { recordAudit } from "../lib/auditLog.js";
import { reportLimiter } from "../middleware/rateLimit.js";

export const contentRouter: Router = Router();

// ── Public: published content only ──────────────────────────
contentRouter.get(
  "/pages/:slug",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const isStaff = req.user?.role === "super_admin";
    const page = await prisma.websitePage.findUnique({ where: { slug: req.params.slug } });
    if (!page) throw notFound("That page does not exist.");
    if (!isStaff && page.status !== "published") throw notFound("That page is not available.");
    return ok(res, {
      id: page.id,
      slug: page.slug,
      title: page.title,
      body: page.body,
      status: page.status,
      updatedAt: page.updatedAt.toISOString(),
      publishedAt: page.publishedAt?.toISOString() ?? null,
    });
  }),
);

contentRouter.get(
  "/faqs",
  asyncHandler(async (_req, res) => {
    const faqs = await prisma.faq.findMany({
      where: { status: "published" },
      orderBy: { order: "asc" },
    });
    return ok(
      res,
      faqs.map((f) => ({
        id: f.id,
        question: f.question,
        answer: f.answer,
        order: f.order,
        status: f.status,
        updatedAt: f.updatedAt.toISOString(),
      })),
    );
  }),
);

contentRouter.get(
  "/resources",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const resources = await prisma.educationalResource.findMany({
      where: { status: "published" },
      orderBy: { createdAt: "desc" },
    });
    // Plus-only bodies are gated server-side, not just hidden in the UI.
    let isPlus = false;
    if (req.user) {
      const m = await prisma.membership.findUnique({ where: { userId: req.user.id } });
      isPlus = m?.tier === "plus" && m.status === "active";
    }
    return ok(
      res,
      resources.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        category: r.category,
        plusOnly: r.plusOnly,
        locked: r.plusOnly && !isPlus,
        body: r.plusOnly && !isPlus ? null : r.body,
        status: r.status,
        updatedAt: r.updatedAt.toISOString(),
      })),
    );
  }),
);

contentRouter.post(
  "/contact",
  reportLimiter,
  validate(contactMessageSchema),
  asyncHandler(async (req, res) => {
    const message = await prisma.contactMessage.create({ data: req.body });
    return created(res, {
      id: message.id,
      message: "Thank you for writing to us. Our team will reply by email if a response is needed.",
    });
  }),
);

// ── Admin: content management with draft/publish workflow ───
contentRouter.get(
  "/admin/pages",
  seniorAdminOnly,
  asyncHandler(async (_req, res) => {
    const pages = await prisma.websitePage.findMany({ orderBy: { slug: "asc" } });
    return ok(
      res,
      pages.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        body: p.body,
        status: p.status,
        updatedAt: p.updatedAt.toISOString(),
        publishedAt: p.publishedAt?.toISOString() ?? null,
      })),
    );
  }),
);

contentRouter.put(
  "/admin/pages/:slug",
  seniorAdminOnly,
  validate(websitePageSchema),
  asyncHandler(async (req, res) => {
    const slug = req.params.slug as string;
    const page = await prisma.websitePage.upsert({
      where: { slug },
      update: {
        title: req.body.title,
        body: req.body.body,
        status: req.body.status,
        publishedAt: req.body.status === "published" ? new Date() : undefined,
        authorId: req.user!.id,
      },
      create: {
        slug,
        title: req.body.title,
        body: req.body.body,
        status: req.body.status,
        publishedAt: req.body.status === "published" ? new Date() : null,
        authorId: req.user!.id,
      },
    });
    await recordAudit({
      actorId: req.user!.id,
      action: "content.page_saved",
      entityType: "WebsitePage",
      entityId: page.id,
      metadata: { slug: page.slug, status: page.status },
    });
    return ok(res, {
      id: page.id,
      slug: page.slug,
      title: page.title,
      body: page.body,
      status: page.status,
      updatedAt: page.updatedAt.toISOString(),
    });
  }),
);

contentRouter.get(
  "/admin/faqs",
  seniorAdminOnly,
  asyncHandler(async (_req, res) => {
    const faqs = await prisma.faq.findMany({ orderBy: { order: "asc" } });
    return ok(res, faqs);
  }),
);

contentRouter.post(
  "/admin/faqs",
  seniorAdminOnly,
  validate(faqSchema),
  asyncHandler(async (req, res) => {
    const faq = await prisma.faq.create({ data: req.body });
    await recordAudit({
      actorId: req.user!.id,
      action: "content.faq_created",
      entityType: "Faq",
      entityId: faq.id,
    });
    return created(res, faq);
  }),
);

contentRouter.patch(
  "/admin/faqs/:id",
  seniorAdminOnly,
  validate(faqSchema.partial()),
  asyncHandler(async (req, res) => {
    const faq = await prisma.faq.update({ where: { id: req.params.id }, data: req.body });
    await recordAudit({
      actorId: req.user!.id,
      action: "content.faq_updated",
      entityType: "Faq",
      entityId: faq.id,
    });
    return ok(res, faq);
  }),
);

contentRouter.delete(
  "/admin/faqs/:id",
  seniorAdminOnly,
  asyncHandler(async (req, res) => {
    const faq = await prisma.faq.delete({ where: { id: req.params.id } });
    await recordAudit({
      actorId: req.user!.id,
      action: "content.faq_deleted",
      entityType: "Faq",
      entityId: faq.id,
    });
    return noContent(res);
  }),
);

contentRouter.get(
  "/admin/contact-messages",
  seniorAdminOnly,
  asyncHandler(async (_req, res) => {
    const messages = await prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
    return ok(
      res,
      messages.map((m) => ({
        id: m.id,
        name: m.name,
        email: m.email,
        topic: m.topic,
        message: m.message,
        status: m.status,
        createdAt: m.createdAt.toISOString(),
      })),
    );
  }),
);

contentRouter.patch(
  "/admin/contact-messages/:id",
  seniorAdminOnly,
  asyncHandler(async (req, res) => {
    const status = req.body?.status as "new" | "in_progress" | "closed" | undefined;
    if (!status || !["new", "in_progress", "closed"].includes(status)) {
      throw notFound("A valid status is required.");
    }
    const message = await prisma.contactMessage.update({
      where: { id: req.params.id },
      data: { status },
    });
    return ok(res, { id: message.id, status: message.status });
  }),
);
