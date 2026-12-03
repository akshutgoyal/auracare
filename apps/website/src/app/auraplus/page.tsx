import type { Metadata } from "next";
import Link from "next/link";
import { AuraBlob, AuraIconTile, Badge, Button, Card } from "@auracare/ui";
import { PageHero } from "@/components/page-hero";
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

  // Honest fallback — never invent prices or connectivity.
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
      <PageHero
        eyebrow="AuraPlus"
        title="More depth, without"
        emphasis="paying for safety."
        description="AuraPlus adds guided activities, expert-led workshops and access to qualified specialist sessions. Every essential safety feature stays free."
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-4 py-2 text-sm font-semibold text-foreground shadow-soft backdrop-blur">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden />
            {pricingLabel}
          </span>
          <Badge tone="sky">Optional membership</Badge>
        </div>
        {error && <p className="mt-4 text-xs text-muted-foreground">{error}</p>}
      </PageHero>

      <section className="aura-section pb-16">
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Free */}
          <Card className="flex flex-col p-8">
            <h2 className="font-display text-2xl font-semibold text-foreground">AuraCare Free</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Everything essential, permanently.
            </p>
            <p className="mt-6 font-display text-3xl font-semibold text-foreground">Free</p>
            <p className="mt-1 text-xs text-muted-foreground">No card required, now or later.</p>
            <ul className="mt-6 space-y-2.5 text-sm text-foreground/80">
              {comparison
                .filter((c) => c.free)
                .map((c) => (
                  <li key={c.key} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-sky-strong" />
                    {c.label}
                  </li>
                ))}
            </ul>
            <div className="mt-auto pt-7">
              <Button asChild variant="secondary" className="w-full">
                <Link href="/signup">Start free</Link>
              </Button>
            </div>
          </Card>

          {/* Plus */}
          <div className="relative flex flex-col overflow-hidden rounded-card bg-aura-primary p-8 text-primary-foreground shadow-glow">
            <div aria-hidden className="aura-blob -right-20 -top-20 size-64 bg-sky opacity-30" />
            <div className="relative flex h-full flex-col">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-semibold">AuraCare Plus</h2>
                  <p className="mt-1.5 text-sm text-primary-foreground/80">
                    Guided growth, with professional access.
                  </p>
                </div>
                <span className="aura-chip shrink-0 bg-primary-foreground/20 text-[11px]">
                  Coming soon
                </span>
              </div>

              <p className="mt-6 flex items-center gap-2 font-display text-xl font-semibold">
                <Sparkles className="size-4" />
                {pricingLabel}
              </p>
              <p className="mt-1 text-xs text-primary-foreground/70">
                We will publish the price openly before any payments are taken.
              </p>

              <ul className="mt-6 space-y-2.5 text-sm text-primary-foreground/90">
                {comparison.map((c) => (
                  <li key={c.key} className="flex items-start gap-2.5">
                    {c.plus ? (
                      <Check className="mt-0.5 size-4 shrink-0" />
                    ) : (
                      <Minus className="mt-0.5 size-4 shrink-0 opacity-40" />
                    )}
                    <span className={c.plus ? "" : "text-primary-foreground/50 line-through"}>
                      {c.label}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-7">
                <Button
                  asChild
                  className="w-full bg-primary-foreground text-accent-foreground hover:bg-primary-foreground/90"
                >
                  <Link href="/contact">Get notified when it opens</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden py-16">
        <AuraBlob className="-left-32 top-0 size-[26rem] bg-lavender opacity-40" />
        <div className="aura-section relative">
          <div className="aura-glass p-8 sm:p-10">
            <h2 className="font-display text-xl font-semibold text-foreground">Our commitments</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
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
                <div key={item.title} className="rounded-md border border-border bg-card/60 p-4">
                  <h3 className="font-display text-sm font-semibold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {item.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
