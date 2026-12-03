import type { Metadata } from "next";
import Link from "next/link";
import { Check, Info, Minus, Sparkles } from "lucide-react";
import { AuraBlob, AuraEyebrow, Badge, Button, Card, Reveal, SectionHeading } from "@auracare/ui";
import { PageHero } from "@/components/page-hero";
import { api } from "@/lib/api";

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
        wide
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-4 py-2 text-sm font-semibold text-foreground shadow-soft backdrop-blur">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden />
            {pricingLabel}
          </span>
          <Badge tone="sky">Optional membership</Badge>
        </div>
        {error ? <p className="mt-4 text-xs text-muted-foreground">{error}</p> : null}
      </PageHero>

      {/* ── Plans ──────────────────────────────────────────── */}
      <section>
        <div className="aura-section grid gap-5 pb-16 lg:grid-cols-2">
          <Reveal className="h-full">
            <Card className="flex h-full flex-col p-7 sm:p-8">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="aura-label-sm">AuraCare Free</p>
                  <h2 className="mt-1.5 font-display text-2xl font-semibold text-foreground">
                    Everything essential
                  </h2>
                </div>
                <Badge tone="neutral">Always free</Badge>
              </div>

              <p className="mt-5 font-display text-3xl font-semibold text-foreground">Free</p>
              <p className="mt-1 text-xs text-muted-foreground">No card required, now or later.</p>

              <ul className="mt-6 space-y-2.5 text-sm text-foreground/80">
                {comparison.map((c) => (
                  <li key={c.key} className="flex items-start gap-2.5">
                    {c.free ? (
                      <Check className="mt-0.5 size-4 shrink-0 text-sky-strong" aria-hidden />
                    ) : (
                      <Minus className="mt-0.5 size-4 shrink-0 text-muted-foreground/50" aria-hidden />
                    )}
                    <span className={c.free ? "" : "text-muted-foreground/70"}>{c.label}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-auto pt-7">
                <Button asChild variant="secondary" className="w-full">
                  <Link href="/signup">Start free</Link>
                </Button>
              </div>
            </Card>
          </Reveal>

          <Reveal delay={90} className="h-full">
            <div className="aura-panel-ink flex h-full flex-col p-7 sm:p-8">
              <AuraBlob className="-right-16 -top-16 size-64 bg-sky opacity-25" />
              <div className="relative flex h-full flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-lavender">
                      AuraCare Plus
                    </p>
                    <h2 className="mt-1.5 font-display text-2xl font-semibold">
                      Guided growth
                    </h2>
                  </div>
                  <span className="aura-chip shrink-0 bg-ink-foreground/15 text-[11px] text-ink-foreground/80">
                    Coming soon
                  </span>
                </div>

                <p className="mt-5 flex items-center gap-2 font-display text-2xl font-semibold">
                  <Sparkles className="size-5" aria-hidden />
                  {pricingLabel}
                </p>
                <p className="mt-1.5 text-xs text-ink-foreground/65">
                  We will publish the price openly before any payments are taken.
                </p>

                <ul className="mt-6 space-y-2.5 text-sm text-ink-foreground/90">
                  {comparison.map((c) => (
                    <li key={c.key} className="flex items-start gap-2.5">
                      {c.plus ? (
                        <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
                      ) : (
                        <Minus className="mt-0.5 size-4 shrink-0 opacity-40" aria-hidden />
                      )}
                      <span className={c.plus ? "" : "text-ink-foreground/50 line-through"}>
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
          </Reveal>
        </div>
      </section>

      {/* ── Commitments ────────────────────────────────────── */}
      <section className="aura-band">
        <div className="aura-section aura-block">
          <Reveal>
            <SectionHeading
              eyebrow="Our commitments"
              title="What we promise"
              emphasis="before you ever pay."
            />
          </Reveal>

          <div className="mt-10 grid gap-4 sm:grid-cols-2">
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
            ].map((item, i) => (
              <Reveal key={item.title} delay={i * 60} className="h-full">
                <div className="h-full rounded-lg border border-border bg-card p-5">
                  <h3 className="font-display text-sm font-semibold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {item.text}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>

          <div className="mt-8 flex items-start gap-3 rounded-lg border border-border bg-card p-4">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <p className="text-xs leading-relaxed text-muted-foreground">
              AuraPlus is optional. Nothing on this page changes what Free members can access today
              — and nothing here is a claim that a payment system is connected.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
