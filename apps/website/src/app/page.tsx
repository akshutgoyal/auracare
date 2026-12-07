import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Compass,
  Ear,
  Heart,
  Layers,
  Lock,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Sprout,
  Star,
  Users,
} from "lucide-react";
import {
  AuraBlob,
  AuraEyebrow,
  AuraIconTile,
  Button,
  Card,
  Reveal,
  SectionHeading,
  StepCard,
} from "@auracare/ui";
import { api } from "@/lib/api";

const features = [
  {
    tag: "AuraCircles",
    title: "Find your people",
    body: "Topic-based communities where you can talk openly with people who understand the same everyday pressures.",
    tone: "lavender" as const,
    href: "/explore",
    icon: Users,
  },
  {
    tag: "Support Mode",
    title: "Support that fits",
    body: "Say what you need before you share — to be heard, to get ideas, or to find resources. People respond accordingly.",
    tone: "sky" as const,
    href: "/explore#support-mode",
    icon: MessageCircle,
  },
  {
    tag: "Pause, reflect, understand",
    title: "AuraCheck",
    body: "Private daily check-ins and gentle guided reflection to help you understand your day. For your eyes only.",
    tone: "accent" as const,
    href: "/explore#auracheck",
    icon: Sprout,
  },
  {
    tag: "Celebrate kindness",
    title: "AuraPoints",
    body: "Recognition for supportive replies and constructive contribution — never for oversharing or time spent online.",
    tone: "lavender" as const,
    href: "/explore#aurapoints",
    icon: Star,
  },
  {
    tag: "Make your experience personal",
    title: "AuraPlus",
    body: "An optional premium membership with extra guided resources, workshops and specialist access.",
    tone: "sky" as const,
    href: "/auraplus",
    icon: Sparkles,
  },
];

const steps = [
  {
    step: "01",
    title: "Find your space",
    body: "Explore AuraCircles and choose a topic that feels relevant to you.",
  },
  {
    step: "02",
    title: "Share your thoughts",
    body: "Express yourself at your own pace and select the kind of support you prefer.",
  },
  {
    step: "03",
    title: "Connect and grow",
    body: "Engage respectfully, learn from others and discover new perspectives.",
  },
];

const values = [
  {
    icon: Heart,
    title: "Empathy",
    body: "Every person deserves understanding and respect.",
  },
  {
    icon: Layers,
    title: "Connection",
    body: "Shared experiences can help people feel less alone.",
  },
  {
    icon: ShieldCheck,
    title: "Safety",
    body: "A supportive community begins with trust, privacy and responsible participation.",
  },
];

const fallbackFaqs = [
  {
    q: "Is AuraCare therapy?",
    a: "No. AuraCare is a peer-support and wellbeing platform. We do not diagnose, treat or replace professional mental health care. AuraCheck is a private reflection tool, not a clinical assessment.",
  },
  {
    q: "Who can see my journal entries?",
    a: "Only you. Journal entries are encrypted, excluded from every analytics surface, and never visible to moderators or administrators.",
  },
  {
    q: "How do you keep younger members safe?",
    a: "Communities are separated by age band, so minors are never placed in shared spaces with unknown adults. Under-13 accounts require verifiable guardian consent, and reporting and blocking are available to everyone from day one.",
  },
  {
    q: "What happens when I report something?",
    a: "A moderator reviews the report with the author's support preference in mind. Every decision is written to a tamper-evident audit chain, and serious safeguarding concerns are escalated through a documented process.",
  },
  {
    q: "Is AuraPlus required?",
    a: "No. Essential safety features — reporting, blocking, guidance and community access — remain free. AuraPlus is optional and adds guided resources and specialist access.",
  },
];

/**
 * FAQs are managed in the admin panel, so the homepage reads them from the
 * API rather than keeping its own copy — otherwise editing a question would
 * change the Safety page but not this one. The list above is only a fallback
 * for when the API is unreachable, so the page still renders its content.
 */
async function loadFaqs(): Promise<{ q: string; a: string }[]> {
  try {
    const res = await api.faqs();
    if (res.data.length === 0) return fallbackFaqs;
    return res.data.map((f) => ({ q: f.question, a: f.answer }));
  } catch {
    return fallbackFaqs;
  }
}

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const faqs = await loadFaqs();

  return (
    <>
      {/* ── Hero ───────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <AuraBlob className="-left-40 -top-40 size-[36rem] bg-lavender" />
        <AuraBlob className="-right-32 top-0 size-[30rem] bg-sky opacity-70" />
        <AuraBlob className="bottom-0 left-1/3 size-[22rem] bg-accent opacity-60" />

        <div className="aura-section relative grid items-center gap-12 pb-14 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:pb-20 lg:pt-16">
          <div className="animate-fade-up">
            <AuraEyebrow>You deserve to be heard</AuraEyebrow>

            <h1 className="aura-heading mt-6 max-w-[34rem] text-balance text-[2.4rem] leading-[1.06] sm:text-[3rem] lg:text-[3.15rem]">
              Your feelings matter.
              <br />
              <em className="text-aura italic">Your voice deserves space.</em>
            </h1>

            <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-muted-foreground sm:text-base">
              AuraCare is a warm, moderated space where young people can share what is really
              going on — and find others who truly understand. No judgement, no pressure.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg">
                <Link href="/signup">
                  Get started free
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/explore">Explore AuraCare</Link>
              </Button>
            </div>

            <p className="mt-7 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Sprout className="size-4 text-sky-strong" aria-hidden />
              A supportive community. A space to be a person, not a project.
            </p>
          </div>

          {/* Hero illustration with the Support Mode idea floating over it */}
          <div className="relative mx-auto w-full max-w-[30rem] lg:mx-0">
            <div className="relative overflow-hidden rounded-hero border-[6px] border-card shadow-card">
              <Image
                src="/images/hero-circle.jpg"
                alt="Illustration of a group of young people sitting together in a circle, listening to one another"
                width={1280}
                height={1024}
                /* Above the fold on every viewport, so it must not lazy-load. */
                priority
                sizes="(min-width: 1024px) 30rem, (min-width: 640px) 28rem, 90vw"
                className="aspect-[5/4] w-full object-cover"
              />
            </div>

            {/* Floating idea card: the product's central promise, not decoration. */}
            <div className="aura-glass absolute -bottom-6 -left-2 flex max-w-[16rem] items-start gap-3 p-3.5 shadow-card sm:-left-6">
              <span
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lavender-soft text-accent-foreground"
                aria-hidden
              >
                <Ear className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="aura-label-sm">Support Mode · Just listen</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
                  &ldquo;Thank you for sharing. You&apos;re not alone.&rdquo;
                </p>
              </div>
            </div>

            <div className="aura-glass absolute -right-2 -top-4 flex items-center gap-2 rounded-full px-3.5 py-2 shadow-card sm:-right-4">
              <Star className="size-4 fill-lavender text-primary" aria-hidden />
              <span className="text-[11px] font-semibold text-foreground">
                +5 AuraPoints for kindness
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Welcome band ───────────────────────────────────── */}
      <section className="aura-band">
        <div className="aura-section aura-block-tight">
          <Reveal>
            <div className="mx-auto max-w-2xl text-center">
              <AuraEyebrow>Welcome to AuraCare</AuraEyebrow>
              <h2 className="aura-heading mt-5 text-balance text-[1.6rem] leading-snug sm:text-[2.1rem]">
                Sometimes, all we need is{" "}
                <em className="text-aura italic">someone who listens.</em>
              </h2>
              <p className="aura-lead mx-auto mt-4 max-w-xl">
                AuraCare brings young people together in a supportive environment where they can
                express themselves, share experiences and find comfort in knowing they are not
                alone.
              </p>
              <p className="mt-5 font-display text-sm italic text-accent-foreground">
                We believe that every voice matters and every feeling deserves to be acknowledged.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Features ───────────────────────────────────────── */}
      <section id="features">
        <div className="aura-section aura-block">
          <Reveal>
            <SectionHeading
              eyebrow="Our features"
              title="Gentle tools for"
              emphasis="everyday wellbeing"
              description="Everything in AuraCare is designed to help you feel heard, supported and understood — at your own pace."
            />
          </Reveal>

          <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => {
              const Icon = f.icon;
              return (
                <Reveal key={f.tag} delay={i * 60} className="h-full">
                  <Link href={f.href} className="group block h-full">
                    <Card interactive className="h-full">
                      <AuraIconTile tone={f.tone}>
                        <Icon className="size-5" aria-hidden />
                      </AuraIconTile>
                      <p className="aura-label-sm mt-5">{f.tag}</p>
                      <h3 className="mt-1.5 font-display text-lg font-semibold text-foreground">
                        {f.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                      <span className="aura-link mt-5">
                        Learn more
                        <ArrowRight className="size-3.5" strokeWidth={2.5} aria-hidden />
                      </span>
                    </Card>
                  </Link>
                </Reveal>
              );
            })}

            {/* Fills the 6th cell so the grid never leaves a hole. */}
            <Reveal delay={300} className="h-full">
              <div className="aura-card-muted flex h-full flex-col justify-between gap-4">
                <div>
                  <p className="aura-label-sm text-accent-foreground">Always free</p>
                  <h3 className="mt-1.5 font-display text-lg font-semibold text-accent-foreground">
                    Safety is never a paid feature
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-accent-foreground/75">
                    Reporting, blocking, guidance and community access stay available to everyone,
                    on every plan.
                  </p>
                </div>
                <Link
                  href="/safety"
                  className="aura-link text-accent-foreground"
                >
                  Read our safety approach
                  <ArrowRight className="size-3.5" strokeWidth={2.5} aria-hidden />
                </Link>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── How it works ───────────────────────────────────── */}
      <section id="how" className="aura-band">
        <div className="aura-section aura-block">
          <Reveal>
            <SectionHeading eyebrow="How AuraCare works" title="Three simple steps" />
          </Reveal>

          <Reveal delay={80}>
            <ul className="mt-16 grid gap-6 md:grid-cols-3">
              {steps.map((s, i) => (
                <StepCard
                  key={s.step}
                  step={s.step}
                  title={s.title}
                  description={s.body}
                  last={i === steps.length - 1}
                />
              ))}
            </ul>
          </Reveal>

          <Reveal delay={140}>
            <p className="mt-12 text-center font-display text-sm italic text-accent-foreground">
              You do not have to have everything figured out to begin.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ── Why AuraCare ───────────────────────────────────── */}
      <section>
        <div className="aura-section aura-block grid gap-10 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-14">
          <Reveal>
            <AuraEyebrow>Why AuraCare</AuraEyebrow>
            <h2 className="aura-heading mt-5 text-balance text-[1.75rem] leading-[1.1] sm:text-[2.3rem]">
              More than a platform.
              <br />
              <em className="text-aura italic">A space to be heard.</em>
            </h2>
            <p className="aura-lead mt-4 max-w-md">
              AuraCare is built around three values, and we want to make everyday peer support more
              accessible, approachable and meaningful for young people.
            </p>
          </Reveal>

          <ul className="space-y-3">
            {values.map((v, i) => {
              const Icon = v.icon;
              return (
                <Reveal key={v.title} as="li" delay={i * 70}>
                  <div className="aura-value">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-lavender-soft text-accent-foreground">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-base font-semibold text-foreground">
                        {v.title}
                      </p>
                      <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                        {v.body}
                      </p>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ── AuraPlus band ──────────────────────────────────── */}
      <section className="pb-4">
        <div className="aura-section">
          <Reveal>
            <div className="aura-panel-ink">
              <AuraBlob className="-left-16 -top-24 size-[22rem] bg-lavender opacity-25" />
              <AuraBlob className="-bottom-24 -right-12 size-[20rem] bg-sky opacity-20" />
              <div className="relative flex flex-col gap-6 px-7 py-9 sm:flex-row sm:items-center sm:justify-between sm:px-10 sm:py-11">
                <div className="max-w-xl">
                  <p className="inline-flex items-center gap-2 rounded-full bg-ink-foreground/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-foreground/80">
                    <Sparkles className="size-3" aria-hidden />
                    AuraPlus · Optional
                  </p>
                  <h2 className="mt-4 font-display text-2xl font-semibold leading-snug sm:text-[1.75rem]">
                    Choose your experience
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-foreground/70">
                    Start free, or explore AuraPlus for extra guided resources and specialist
                    access. Essential safety features remain free for everyone.
                  </p>
                </div>
                <Button asChild size="lg" variant="secondary" className="shrink-0">
                  <Link href="/auraplus">
                    Compare plans
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </Button>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Safety ─────────────────────────────────────────── */}
      <section id="safety">
        <div className="aura-section aura-block">
          <Reveal>
            <div className="aura-glass overflow-hidden p-7 sm:p-10">
              <div className="grid gap-9 lg:grid-cols-[1fr_1.1fr] lg:items-center">
                <div>
                  <AuraEyebrow>Safety &amp; privacy</AuraEyebrow>
                  <h2 className="aura-heading mt-5 text-balance text-2xl leading-snug sm:text-[1.9rem]">
                    Your safety <em className="text-aura italic">comes first.</em>
                  </h2>
                  <p className="aura-prose mt-4 max-w-md">
                    Moderation is never an afterthought. Every circle has a defined support
                    preference, every report reaches a human, and every decision is recorded.
                  </p>
                  <Link href="/safety" className="aura-link mt-5">
                    Read our safety approach
                    <ArrowRight className="size-3.5" strokeWidth={2.5} aria-hidden />
                  </Link>
                </div>

                <ul className="grid gap-3 sm:grid-cols-2">
                  {[
                    { t: "Age-separated spaces", d: "Minors never share circles with unknown adults.", icon: Lock },
                    { t: "Private by default", d: "Journals are encrypted and staff never read them.", icon: ShieldCheck },
                    { t: "Human moderation", d: "Reports are reviewed by trained moderators.", icon: Users },
                    { t: "Audit trail", d: "Decisions are written to a tamper-evident chain.", icon: Compass },
                  ].map((i) => {
                    const Icon = i.icon;
                    return (
                      <li key={i.t} className="rounded-lg border border-border bg-card/70 p-4">
                        <Icon className="size-4 text-primary" aria-hidden />
                        <p className="mt-2 text-sm font-semibold text-foreground">{i.t}</p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{i.d}</p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── FAQ ────────────────────────────────────────────── */}
      <section id="faq" className="aura-band">
        <div className="aura-section aura-block grid gap-10 lg:grid-cols-[0.85fr_1.3fr] lg:gap-14">
          <Reveal>
            <AuraEyebrow>Questions</AuraEyebrow>
            <h2 className="aura-heading mt-5 text-balance text-[1.6rem] leading-snug sm:text-[2rem]">
              Common questions, <em className="text-aura italic">answered honestly.</em>
            </h2>
            <p className="aura-prose mt-4">
              Still unsure about something?{" "}
              <Link
                href="/contact"
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                Talk to us
              </Link>
              .
            </p>
          </Reveal>

          <Reveal delay={80}>
            <div className="space-y-2.5">
              {faqs.map((f, i) => (
                <details
                  key={`${i}-${f.q}`}
                  className="group rounded-lg border border-border bg-card px-5 py-4 shadow-soft transition-shadow open:shadow-card"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-foreground">
                    {f.q}
                    <svg
                      viewBox="0 0 24 24"
                      className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 group-open:rotate-180"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      aria-hidden
                    >
                      <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Closing CTA ────────────────────────────────────── */}
      <section className="pb-14">
        <div className="aura-section">
          <Reveal>
            <div className="aura-panel-ink px-7 py-14 text-center sm:px-12 sm:py-16">
              <AuraBlob className="-left-20 -top-24 size-[24rem] bg-lavender opacity-25" />
              <AuraBlob className="-bottom-28 -right-16 size-[26rem] bg-sky opacity-20" />
              <div className="relative mx-auto max-w-xl">
                <h2 className="font-display text-[1.6rem] font-semibold leading-tight sm:text-[2rem]">
                  You do not have to carry it alone.
                </h2>
                <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-foreground/70">
                  Join a space where being honest about how you feel is the whole point.
                </p>
                <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                  <Button asChild size="lg" variant="secondary">
                    <Link href="/signup">
                      Create your account
                      <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  </Button>
                  <Link href="/login" className="aura-btn-on-ink h-12 text-sm">
                    I already have one
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
