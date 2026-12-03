import Link from "next/link";
import {
  AuraBlob,
  AuraEyebrow,
  AuraHeading,
  AuraIconTile,
  Badge,
  Button,
  Card,
} from "@auracare/ui";

const features = [
  {
    tag: "AuraCircles",
    title: "Find Your People",
    body: "Topic-based communities where you can talk openly with people who understand the same everyday pressures.",
    tone: "lavender" as const,
    href: "/explore",
    icon: (
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.7">
        <circle cx="9" cy="8" r="3.2" />
        <circle cx="17" cy="10" r="2.4" />
        <path d="M3.5 19a5.5 5.5 0 0 1 11 0M15 19a4 4 0 0 1 5.5-3.4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    tag: "Support Mode",
    title: "Support That Fits",
    body: "Say what you need before you post — to be heard, to get ideas, or to find resources. People respond accordingly.",
    tone: "sky" as const,
    href: "/explore#support-mode",
    icon: (
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M20 11.5a7.5 7.5 0 0 1-10.9 6.7L4 19.5l1.3-4.3A7.5 7.5 0 1 1 20 11.5Z" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    tag: "AuraCheck",
    title: "Pause. Reflect.",
    body: "Private daily check-ins and gentle guided reflection. For your eyes only — never scored, never shared, never diagnosed.",
    tone: "accent" as const,
    href: "/explore#auracheck",
    icon: (
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M12 3.5c3.4 3 5 5.7 5 8.3a5 5 0 0 1-10 0c0-2.6 1.6-5.3 5-8.3Z" strokeLinejoin="round" />
        <path d="M12 11v5M9.5 13.5h5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    tag: "AuraPoints",
    title: "Celebrate Kindness",
    body: "Earn recognition for supportive replies and constructive contribution — never for oversharing or time spent online.",
    tone: "lavender" as const,
    href: "/explore#aurapoints",
    icon: (
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M12 3.5l2.4 5 5.5.8-4 3.9.9 5.4-4.8-2.6-4.8 2.6.9-5.4-4-3.9 5.5-.8L12 3.5Z" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    tag: "AuraPlus",
    title: "Make It Personal",
    body: "Optional premium resources, guided collections and specialist sessions. Essential safety features stay free, always.",
    tone: "sky" as const,
    href: "/auraplus",
    icon: (
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M12 4l1.7 4.6 4.8 1.7-4.8 1.7L12 16.6l-1.7-4.6L5.5 10.3l4.8-1.7L12 4Z" strokeLinejoin="round" />
        <path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" strokeLinejoin="round" />
      </svg>
    ),
  },
];

const steps = [
  {
    n: "01",
    title: "Find Your Space",
    body: "Choose an AuraCircle that matches what you are carrying. Every circle is age-appropriate and moderated.",
  },
  {
    n: "02",
    title: "Share Your Thoughts",
    body: "Say what you need from the conversation first. Then share at your own pace, as much or as little as you want.",
  },
  {
    n: "03",
    title: "Connect and Grow",
    body: "Give and receive support, reflect privately in AuraCheck, and grow alongside people who get it.",
  },
];

const faqs = [
  {
    q: "Is AuraCare therapy?",
    a: "No. AuraCare is a peer-support and wellbeing platform. We do not diagnose, treat or replace professional mental health care. AuraCheck is a private reflection tool, not a clinical assessment.",
  },
  {
    q: "Who can see my journal entries?",
    a: "Only you. Journal entries are encrypted, excluded from every analytics surface, and never visible to moderators or administrators. No one at AuraCare reads them.",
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

export default function HomePage() {
  return (
    <>
      {/* ── Hero ───────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <AuraBlob className="-left-40 -top-32 size-[34rem] bg-lavender" />
        <AuraBlob className="-right-32 top-10 size-[30rem] bg-sky" />
        <AuraBlob className="bottom-0 left-1/3 size-[24rem] bg-accent opacity-60" />

        <div className="aura-section relative grid items-center gap-14 py-16 lg:grid-cols-[1.18fr_0.92fr] lg:gap-8 lg:py-24">
          <div className="animate-fade-up">
            <AuraEyebrow>Peer support &amp; wellbeing</AuraEyebrow>

            <h1 className="aura-heading mt-6 text-balance text-[2.6rem] leading-[1.05] sm:text-[3.25rem] lg:text-[3.4rem]">
              Your feelings matter.
              <br className="hidden sm:block" />{" "}
              <em className="text-aura italic">You deserve to be heard.</em>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              AuraCare is a warm, moderated space where young people can share what is really going
              on — and find others who understand. No judgement. No pressure to perform.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href="/signup">
                  Get started free
                  <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M5 12h13M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary" className="w-full sm:w-auto">
                <Link href="/explore">See how it works</Link>
              </Button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-medium text-muted-foreground">
              {["Free to join", "Age-appropriate spaces", "Report & block everywhere"].map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <svg viewBox="0 0 24 24" className="size-4 text-sky-strong" fill="none" stroke="currentColor" strokeWidth="2.4">
                    <path d="M4.5 12.5l5 5 10-11" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {t}
                </span>
              ))}
            </div>
          </div>

          {/* Floating preview stack */}
          <div className="relative mx-auto w-full max-w-md lg:mx-0">
            <div className="aura-glass animate-float relative z-10 p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-lavender-soft text-sm font-semibold text-accent-foreground">
                  QC
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">QuietComet</p>
                  <p className="text-[11px] text-muted-foreground">Academic Pressure · just now</p>
                </div>
                <Badge tone="lavender" className="ml-auto shrink-0">
                  Just listen
                </Badge>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-foreground/85">
                Exams are two weeks away and I feel like everyone else has it together except me.
                Just needed to say it somewhere.
              </p>
              <div className="mt-4 flex items-center gap-4 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 font-medium text-primary">
                  <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9Z" strokeLinejoin="round" />
                  </svg>
                  Send support
                </span>
                <span>12 replies</span>
              </div>
            </div>

            <div className="aura-card animate-float-slow relative z-20 -mt-3 -ml-3 mr-10 p-4 shadow-card sm:-ml-6 sm:mr-14">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Today&apos;s check-in
              </p>
              <div className="mt-3 flex items-center justify-between gap-1">
                {["Low", "Uneasy", "Okay", "Good", "Great"].map((m, i) => (
                  <div key={m} className="flex flex-1 flex-col items-center gap-1.5">
                    <span
                      className={`size-2.5 rounded-full ${i === 2 ? "bg-aura-primary" : "bg-muted"}`}
                      aria-hidden
                    />
                    <span className={`text-[10px] ${i === 2 ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                      {m}
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
                Private to you. Never shared, never scored.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Features ───────────────────────────────────────── */}
      <section id="features" className="relative py-20 sm:py-24">
        <div className="aura-section">
          <div className="max-w-2xl">
            <AuraEyebrow>What&apos;s inside</AuraEyebrow>
            <AuraHeading className="mt-5" emphasis="really feel.">
              Built for how you
            </AuraHeading>
            <p className="aura-prose mt-5 max-w-xl">
              Five connected spaces — each designed to support a different part of the same journey.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <Link key={f.tag} href={f.href} className="group">
                <Card interactive className="h-full">
                  <div className="flex items-start justify-between">
                    <AuraIconTile tone={f.tone}>{f.icon}</AuraIconTile>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                      {f.tag}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-xl font-semibold text-foreground">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                    Learn more
                    <svg viewBox="0 0 24 24" className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="2.4">
                      <path d="M5 12h13M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ───────────────────────────────────── */}
      <section id="how" className="relative overflow-hidden py-20 sm:py-24">
        <AuraBlob className="-left-40 top-10 size-[28rem] bg-sky opacity-50" />
        <div className="aura-section relative">
          <div className="mx-auto max-w-2xl text-center">
            <AuraEyebrow>How AuraCare works</AuraEyebrow>
            <AuraHeading className="mt-5" emphasis="on your terms.">
              Three steps,
            </AuraHeading>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {steps.map((s) => (
              <div key={s.n} className="relative">
                <div className="aura-card h-full pt-8">
                  <span className="font-display text-4xl font-semibold text-aura">{s.n}</span>
                  <h3 className="mt-3 font-display text-xl font-semibold text-foreground">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Membership ─────────────────────────────────────── */}
      <section id="membership" className="py-20 sm:py-24">
        <div className="aura-section">
          <div className="mx-auto max-w-2xl text-center">
            <AuraEyebrow>Membership</AuraEyebrow>
            <AuraHeading className="mt-5" emphasis="never locked behind payment.">
              Care stays free.
            </AuraHeading>
            <p className="aura-prose mt-5">
              AuraPlus adds optional depth. It never removes safety, reporting or blocking from
              anyone.
            </p>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-2">
            <Card className="relative flex flex-col">
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                AuraCare Free
              </span>
              <p className="mt-3 font-display text-3xl font-semibold text-foreground">Free, always</p>
              <ul className="mt-6 space-y-2.5 text-sm text-foreground/80">
                {[
                  "Selected AuraCircles communities",
                  "Post, comment and send support",
                  "Basic AuraCheck reflection",
                  "Essential wellbeing resources",
                  "All essential safety features",
                ].map((i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <svg viewBox="0 0 24 24" className="mt-0.5 size-4 shrink-0 text-sky-strong" fill="none" stroke="currentColor" strokeWidth="2.4">
                      <path d="M4.5 12.5l5 5 10-11" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {i}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-7">
                <Button asChild variant="secondary" className="w-full">
                  <Link href="/signup">Get started</Link>
                </Button>
              </div>
            </Card>

            <div className="relative overflow-hidden rounded-card bg-aura-primary p-6 text-primary-foreground shadow-glow">
              <div aria-hidden className="aura-blob -right-16 -top-16 size-64 bg-sky opacity-30" />
              <div className="relative flex flex-col">
                <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-primary-foreground/75">
                  AuraPlus
                  <span className="rounded-full bg-ink-foreground/15 px-2 py-0.5 text-[9px]">Premium</span>
                </span>
                <p className="mt-3 font-display text-3xl font-semibold">Deepen your journey</p>
                <p className="mt-2 text-sm text-primary-foreground/80">
                  Pricing to be announced.
                </p>
                <ul className="mt-6 space-y-2.5 text-sm text-primary-foreground/90">
                  {[
                    "Everything in Free",
                    "Guided reflection collections",
                    "Qualified specialist access",
                    "Expert-led group workshops",
                    "Premium wellbeing resources",
                  ].map((i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <svg viewBox="0 0 24 24" className="mt-0.5 size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.4">
                        <path d="M4.5 12.5l5 5 10-11" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {i}
                    </li>
                  ))}
                </ul>
                <div className="pt-7">
                  <Link
                    href="/auraplus"
                    className="aura-btn h-11 w-full bg-primary-foreground/15 text-primary-foreground backdrop-blur hover:bg-primary-foreground/25"
                  >
                    Discover AuraPlus
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Safety ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden py-20 sm:py-24">
        <AuraBlob className="-right-40 top-0 size-[30rem] bg-lavender opacity-50" />
        <div className="aura-section relative">
          <div className="aura-glass overflow-hidden p-8 sm:p-12">
            <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-center">
              <div>
                <AuraEyebrow>Safety &amp; privacy</AuraEyebrow>
                <AuraHeading className="mt-5" size="sm" emphasis="comes first.">
                  Your safety
                </AuraHeading>
                <p className="aura-prose mt-4">
                  Moderation is never an afterthought. Every circle has defined support preferences,
                  every report reaches a human, and every decision is recorded.
                </p>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2">
                {[
                  { t: "Age-separated spaces", d: "Minors never share circles with unknown adults." },
                  { t: "Private by default", d: "Journals are encrypted and staff never read them." },
                  { t: "Human moderation", d: "Reports are reviewed by trained moderators." },
                  { t: "Audit trail", d: "Decisions are written to a tamper-evident chain." },
                ].map((i) => (
                  <li key={i.t} className="rounded-md border border-border bg-card/60 p-4">
                    <p className="text-sm font-semibold text-foreground">{i.t}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{i.d}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ── FAQ ────────────────────────────────────────────── */}
      <section id="faq" className="py-20 sm:py-24">
        <div className="aura-section grid gap-12 lg:grid-cols-[0.9fr_1.4fr]">
          <div>
            <AuraEyebrow>Questions</AuraEyebrow>
            <AuraHeading className="mt-5" size="sm" emphasis="answered honestly.">
              Common questions,
            </AuraHeading>
            <p className="aura-prose mt-4">
              Still unsure about something?{" "}
              <Link href="/contact" className="font-semibold text-primary underline-offset-4 hover:underline">
                Talk to us
              </Link>
              .
            </p>
          </div>

          <div className="space-y-3">
            {faqs.map((f) => (
              <details
                key={f.q}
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
                  >
                    <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── Closing CTA ────────────────────────────────────── */}
      <section className="pb-8">
        <div className="aura-section">
          <div className="relative overflow-hidden rounded-hero bg-aura-ink px-6 py-16 text-center text-ink-foreground sm:px-12">
            <div aria-hidden className="aura-blob -left-20 -top-24 size-[24rem] bg-lavender opacity-40" />
            <div aria-hidden className="aura-blob -bottom-28 -right-16 size-[26rem] bg-sky opacity-30" />
            <div className="relative mx-auto max-w-2xl">
              <h2 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">
                You do not have to carry it alone.
              </h2>
              <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-ink-foreground/70 sm:text-base">
                Join a space where being honest about how you feel is the whole point.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Button asChild size="lg">
                  <Link href="/signup">Create your account</Link>
                </Button>
                <Link
                  href="/login"
                  className="aura-btn h-12 rounded-full border border-ink-foreground/25 px-6 text-sm text-ink-foreground transition-colors hover:bg-ink-foreground/10"
                >
                  I already have one
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
