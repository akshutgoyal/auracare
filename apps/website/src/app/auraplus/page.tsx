import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@auracare/ui";
import { api } from "@/lib/api";
import { Check, Minus, Sparkles } from "lucide-react";

export const metadata: Metadata = { title: "AuraPlus" };
export const dynamic = "force-dynamic";

export default async function AuraPlusPage() {
  let plans:
    | {
        pricingLabel: string;
        paymentsEnabled: boolean;
        plans: { tier: string; name: string; description: string; features: string[] }[];
        comparison: { key: string; label: string; free: boolean; plus: boolean }[];
      }
    | null = null;
  let error: string | null = null;

  try {
    const res = await api.plans();
    plans = res.data;
  } catch {
    error = "We couldn't load the latest plan details. The information below reflects our published policy.";
  }

  // Honest fallback — never invent prices or connectivity
  const pricingLabel = plans?.pricingLabel ?? "Pricing to be announced";
  const comparison =
    plans?.comparison ?? [
      { key: "c1", label: "Selected AuraCircles communities", free: true, plus: true },
      { key: "c2", label: "Basic community participation", free: true, plus: true },
      { key: "c3", label: "Basic AuraCheck and private journal", free: true, plus: true },
      { key: "c4", label: "Essential wellbeing resources", free: true, plus: true },
      { key: "c5", label: "All essential safety features", free: true, plus: true },
      { key: "c6", label: "Additional guided activities", free: false, plus: true },
      { key: "c7", label: "Qualified specialist access", free: false, plus: true },
      { key: "c8", label: "Expert-led group workshops", free: false, plus: true },
      { key: "c9", label: "Premium resource library", free: false, plus: true },
    ];

  return (
    <>
      <section className="aura-grain">
        <div className="aura-section py-16 lg:py-20">
          <span className="aura-chip bg-white text-lavender-700 ring-1 ring-lavender-200">
            <Sparkles className="h-3.5 w-3.5" />
            AuraPlus
          </span>
          <h1 className="mt-5 max-w-3xl font-display text-4xl font-semibold leading-tight tracking-tight text-plum sm:text-5xl">
            More depth, without paying for safety.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-ink/80">
            AuraPlus adds guided activities, expert-led workshops and access to qualified specialist
            sessions. Every essential safety feature stays free.
          </p>
          <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-plum shadow-soft">
            <span className="h-1.5 w-1.5 rounded-full bg-warning" />
            {pricingLabel}
          </p>
          {error && <p className="mt-4 text-xs text-muted">{error}</p>}
        </div>
      </section>

      <section className="aura-section py-14">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-3xl border border-lavender-100 bg-white p-8 shadow-soft">
            <h2 className="font-display text-2xl font-semibold text-plum">AuraCare Free</h2>
            <p className="mt-1 text-sm text-muted">Everything essential, permanently.</p>
            <p className="mt-6 font-display text-3xl font-semibold text-plum">₹0</p>
            <p className="mt-1 text-xs text-muted">No card required, now or later.</p>
            <ul className="mt-6 space-y-2.5 text-sm text-ink/80">
              {comparison
                .filter((c) => c.free)
                .map((c) => (
                  <li key={c.key} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    {c.label}
                  </li>
                ))}
            </ul>
            <Link href="/signup" className="mt-7 block">
              <Button variant="secondary" className="w-full">
                Start free
              </Button>
            </Link>
          </div>

          <div className="relative overflow-hidden rounded-3xl border border-lavender-300 bg-gradient-to-br from-lavender-700 via-lavender-600 to-lavender-700 p-8 text-white shadow-lift">
            <div aria-hidden className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
            <div className="relative">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-semibold">AuraCare Plus</h2>
                <span className="aura-chip bg-white/15 text-white">Coming soon</span>
              </div>
              <p className="mt-1 text-sm text-white/80">Guided growth, with professional access.</p>
              <p className="mt-6 font-display text-xl font-semibold">{pricingLabel}</p>
              <p className="mt-1 text-xs text-white/70">
                We will publish the price openly before any payments are taken.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-white/90">
                {comparison.map((c) => (
                  <li key={c.key} className="flex items-start gap-2.5">
                    {c.plus ? (
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                    ) : (
                      <Minus className="mt-0.5 h-4 w-4 shrink-0 text-white/40" />
                    )}
                    <span className={c.plus ? "" : "text-white/50 line-through"}>{c.label}</span>
                  </li>
                ))}
              </ul>
              <Link href="/contact" className="mt-7 block">
                <Button className="w-full bg-white text-lavender-800 hover:bg-white/90">
                  Get notified when it opens
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="aura-section pb-16">
        <div className="rounded-3xl border border-lavender-100 bg-lilac/60 p-8">
          <h2 className="font-display text-xl font-semibold text-plum">Our commitments</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            {[
              {
                title: "Safety is never paywalled",
                text: "Reporting, blocking, moderation, AuraCheck and core community participation stay free.",
              },
              {
                title: "No invented pricing",
                text: "We publish 'Pricing to be announced' rather than guess. No payments are processed until pricing is approved.",
              },
              {
                title: "Cancel without friction",
                text: "When subscriptions open, cancelling will be self-service and take effect at period end.",
              },
              {
                title: "Specialists must be verified",
                text: "Professional sessions open only after credential verification. Demonstration profiles are labelled.",
              },
            ].map((item) => (
              <div key={item.title}>
                <h3 className="text-sm font-semibold text-plum">{item.title}</h3>
                <p className="mt-1 text-sm leading-6 text-muted">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
