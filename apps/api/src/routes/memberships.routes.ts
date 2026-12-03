import { Router } from "express";
import { prisma } from "@auracare/database";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/error.js";
import { ok } from "../lib/http.js";
import { seniorAdminOnly } from "./admin.helpers.js";

export const membershipsRouter: Router = Router();

const PRICING_LABEL = "Pricing to be announced";

const FEATURE_MATRIX = [
  { key: "communities_selected", label: "Selected AuraCircles communities", free: true, plus: true },
  { key: "community_participation", label: "Post, comment and appreciate", free: true, plus: true },
  { key: "auracheck_basic", label: "AuraCheck daily check-ins", free: true, plus: true },
  { key: "resources_basic", label: "Essential wellbeing resources", free: true, plus: true },
  { key: "safety_all", label: "Reporting, blocking and safety tools", free: true, plus: true },
  { key: "guided_activities", label: "Additional guided reflection activities", free: false, plus: true },
  { key: "specialist_access", label: "Qualified specialist booking access", free: false, plus: true },
  { key: "workshops", label: "Expert-led group workshops", free: false, plus: true },
  { key: "premium_resources", label: "Premium resource library", free: false, plus: true },
  { key: "all_communities", label: "Access to every eligible community", free: false, plus: true },
];

function featureRows(tier: "free" | "plus") {
  return FEATURE_MATRIX.map((f) => ({
    tier,
    key: f.key,
    label: f.label,
    included: tier === "free" ? f.free : f.plus,
  }));
}

membershipsRouter.get(
  "/plans",
  asyncHandler(async (_req, res) => {
    // No prices are invented. Payments are not connected, so this is the
    // honest public state of the product.
    return ok(res, {
      pricingLabel: PRICING_LABEL,
      paymentsEnabled: false,
      plans: [
        {
          tier: "free",
          name: "AuraCare Free",
          priceInr: null,
          description: "Everything essential, including every safety feature.",
          features: featureRows("free").filter((f) => f.included).map((f) => f.label),
        },
        {
          tier: "plus",
          name: "AuraCare Plus",
          priceInr: null,
          description: "Guided activities, workshops and qualified specialist access.",
          features: featureRows("plus").filter((f) => f.included).map((f) => f.label),
        },
      ],
      comparison: FEATURE_MATRIX.map((f) => ({
        key: f.key,
        label: f.label,
        free: f.free,
        plus: f.plus,
      })),
    });
  }),
);

membershipsRouter.use(authenticate);

membershipsRouter.get(
  "/me",
  asyncHandler(async (req, res) => {
    const membership = await prisma.membership.upsert({
      where: { userId: req.user!.id },
      update: {},
      create: { userId: req.user!.id, tier: "free", status: "active" },
    });
    return ok(res, {
      tier: membership.tier,
      status: membership.status,
      currentPeriodEnd: membership.currentPeriodEnd?.toISOString() ?? null,
      cancelAtPeriodEnd: membership.cancelAtPeriodEnd,
      pricingLabel: PRICING_LABEL,
      features: [...featureRows("free"), ...featureRows("plus")].filter(
        (f) => f.tier === membership.tier,
      ),
    });
  }),
);

membershipsRouter.post(
  "/me/cancel",
  asyncHandler(async (req, res) => {
    const membership = await prisma.membership.findUnique({ where: { userId: req.user!.id } });
    if (!membership || membership.tier !== "plus") {
      return ok(res, { message: "You are not on an active AuraPlus plan." });
    }
    const updated = await prisma.membership.update({
      where: { userId: req.user!.id },
      data: { cancelAtPeriodEnd: true },
    });
    return ok(res, {
      message:
        "Your AuraPlus renewal has been cancelled. You keep Plus access until the end of the current period. All safety features remain free.",
      cancelAtPeriodEnd: updated.cancelAtPeriodEnd,
      currentPeriodEnd: updated.currentPeriodEnd?.toISOString() ?? null,
    });
  }),
);

membershipsRouter.post(
  "/me/resume",
  asyncHandler(async (req, res) => {
    const updated = await prisma.membership.update({
      where: { userId: req.user!.id },
      data: { cancelAtPeriodEnd: false },
    });
    return ok(res, { cancelAtPeriodEnd: updated.cancelAtPeriodEnd });
  }),
);

membershipsRouter.get(
  "/me/payment-history",
  asyncHandler(async (req, res) => {
    const membership = await prisma.membership.findUnique({ where: { userId: req.user!.id } });
    if (!membership) return ok(res, []);
    const payments = await prisma.payment.findMany({
      where: { membershipId: membership.id },
      orderBy: { createdAt: "desc" },
    });
    return ok(
      res,
      payments.map((p) => ({
        id: p.id,
        amountInr: p.amountInr,
        currency: p.currency,
        status: p.status,
        provider: p.provider,
        description: p.description,
        createdAt: p.createdAt.toISOString(),
        refundedAt: p.refundedAt?.toISOString() ?? null,
      })),
    );
  }),
);

// Admin: update a member's plan. Super Admin only — financial data is isolated.
membershipsRouter.get(
  "/admin/all",
  seniorAdminOnly,
  asyncHandler(async (_req, res) => {
    const memberships = await prisma.membership.findMany({
      include: { user: { include: { profile: true } } },
      orderBy: { updatedAt: "desc" },
      take: 200,
    });
    return ok(
      res,
      memberships.map((m) => ({
        userId: m.userId,
        displayName: m.user.profile?.displayName ?? m.user.email,
        email: m.user.email,
        tier: m.tier,
        status: m.status,
        currentPeriodEnd: m.currentPeriodEnd?.toISOString() ?? null,
        cancelAtPeriodEnd: m.cancelAtPeriodEnd,
        startedAt: m.startedAt.toISOString(),
      })),
    );
  }),
);
