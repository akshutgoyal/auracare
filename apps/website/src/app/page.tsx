import Link from "next/link";
import {
  ArrowRight,
  BookOpenText,
  CalendarClock,
  Ear,
  HeartHandshake,
  Lock,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
} from "lucide-react";
import { Button } from "@auracare/ui";

const FEATURES = [
  {
    icon: Users,
    label: "AuraCircles",
    title: "Communities that actually fit",
    description:
      "Topic-based peer support for academic pressure, friendships, career uncertainty and the ordinary hard days. Age-appropriate spaces, moderated with care.",
  },
  {
    icon: Ear,
    label: "Support Mode",
    title: "Say what kind of support you need",
    description:
      "Before you post, choose whether you want someone to listen, practical suggestions, or useful resources. Everyone who replies sees your choice.",
  },
  {
    icon: Sun,
    label: "AuraCheck",
    title: "A quiet space to check in",
    description:
      "Daily and weekly reflections, guided prompts and private journaling. Yours alone — never scored, never diagnosed, never shared.",
  },
  {
    icon: Sparkles,
    label: "AuraPoints",
    title: "Recognition for kindness",
    description:
      "Badges for listening well and contributing constructively. Never for disclosing something personal, and never for how much time you spend here.",
  },
  {
    icon: CalendarClock,
    label: "Specialist Support",
    title: "Professional care, clearly labelled",
    description:
      "A directory of specialist profiles and availability. Demonstration profiles today; real bookings only after professionals are credential-verified.",
  },
];

const STEPS = [
  {
    number: "01",
    title: "Find Your Space",
    description:
      "Choose a circle that matches what you're carrying. Every space is moderated and age-appropriate.",
  },
  {
    number: "02",
    title: "Share Your Thoughts",
    description:
      "Post, reflect privately, or simply read. Set your support preference so people know how to respond.",
  },
  {
    number: "03",
    title: "Connect and Grow",
    description:
      "Build small, steady progress with people who understand — and access guided resources when you want more.",
  },
];

export default function HomePage() {
  return (
    <>
      {/* ── Hero ───────────────────────────────────────────── */}
      <section className="relative overflow-hidden aura-grain">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-32 -top-32 h-[520px] w-[520px] rounded-full bg-lavender-200/40 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -left-24 top-40 h-72 w-72 rounded-full bg-lavender-100/60 blur-3xl"
        />

        <div className="aura-section relative grid gap-14 py-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-28">
          <div className="animate-fade-up">
            <span className="aura-chip bg-white/80 text-lavender-700 ring-1 ring-lavender-200">
              <span className="h-1.5 w-1.5 rounded-full bg-success" />
              Peer support · Private by design
            </span>

            <h1 className="mt-6 font-display text-[2.75rem] leading-[1.08] tracking-tight text-plum sm:text-6xl">
              You deserve
              <br />
              to be <span className="aura-text-gradient">heard.</span>
            </h1>

            <p className="mt-6 max-w-xl text-lg leading-8 text-ink/80">
              AuraCare is a calmer kind of wellbeing platform. Find a community that fits, put words
              to what you&apos;re carrying, and grow alongside people who understand.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link href="/signup">
                <Button size="lg">
                  Get started
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/explore">
                <Button variant="secondary" size="lg">
                  Explore AuraCare
                </Button>
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-lavender-500" />
                Moderated communities
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-lavender-500" />
                Encrypted private journals
              </span>
              <span className="inline-flex items-center gap-1.5">
                <HeartHandshake className="h-4 w-4 text-lavender-500" />
                Free safety features, always
              </span>
            </div>
          </div>

          {/* Preview card — reflects the real product surface */}
          <div className="relative animate-fade-up [animation-delay:120ms]">
            <div className="rounded-[2rem] border border-lavender-100 bg-white/90 p-5 shadow-lift backdrop-blur">
              <div className="flex items-center justify-between border-b border-lavender-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-lavender-100 font-semibold text-lavender-700">
                    A
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-plum">AuraCircles</p>
                    <p className="text-[11px] text-muted">Academic Pressure · today</p>
                  </div>
                </div>
                <span className="aura-chip bg-lavender-50 text-lavender-700">Listening</span>
              </div>

              <div className="space-y-3 pt-4">
                <article className="rounded-2xl bg-lilac/70 p-4">
                  <p className="text-sm font-medium text-plum">
                    Everyone else seems to be coping better
                  </p>
                  <p className="mt-1.5 text-[13px] leading-6 text-ink/75">
                    Exams are in three weeks and I keep freezing at my desk…
                  </p>
                  <div className="mt-3 flex items-center gap-3 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Ear className="h-3.5 w-3.5" />
                      Just want someone to listen
                    </span>
                    <span>·</span>
                    <span>12 appreciations</span>
                  </div>
                </article>

                <div className="rounded-2xl border border-lavender-100 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-lavender-600">
                    Reply preview
                  </p>
                  <p className="mt-1.5 text-[13px] leading-6 text-ink/75">
                    No advice, just here. Those three weeks always feel like a fog. You&apos;re not behind.
                  </p>
                </div>

                <div className="flex items-center justify-between rounded-2xl bg-plum px-4 py-3 text-white">
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-white/60">Today&apos;s check-in</p>
                    <p className="text-sm font-medium">A quiet day. A little tired.</p>
                  </div>
                  <span className="text-2xl" aria-hidden>
                    🌤️
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── How it works ───────────────────────────────────── */}
      <section className="aura-section py-20" id="how-it-works">
        <div className="max-w-2xl">
          <p className="aura-eyebrow">How AuraCare works</p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-plum sm:text-4xl">
            Three steps. No performance required.
          </h2>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <div
              key={step.number}
              className="group relative overflow-hidden rounded-3xl border border-lavender-100 bg-white p-7 shadow-soft transition-shadow hover:shadow-lift"
            >
              <span
                aria-hidden
                className="absolute -right-3 -top-5 font-display text-[5rem] font-semibold leading-none text-lavender-50 transition-colors group-hover:text-lavender-100"
              >
                {step.number}
              </span>
              <div className="relative">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-lavender-100 text-sm font-semibold text-lavender-700">
                  {index + 1}
                </span>
                <h3 className="mt-5 font-display text-xl font-semibold text-plum">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{step.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Features ───────────────────────────────────────── */}
      <section className="bg-lilac/50 py-20" id="features">
        <div className="aura-section">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <p className="aura-eyebrow">What&apos;s inside</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-plum sm:text-4xl">
                Five parts that hold together
              </h2>
            </div>
            <Link href="/explore" className="text-sm font-medium text-lavender-700 hover:text-lavender-800">
              See everything →
            </Link>
          </div>

          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {FEATURES.slice(0, 3).map((feature) => (
              <article
                key={feature.label}
                className="rounded-3xl border border-lavender-100 bg-white p-7 shadow-soft transition-transform duration-300 hover:-translate-y-1"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-lavender-100 text-lavender-700">
                  <feature.icon className="h-5 w-5" />
                </span>
                <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-lavender-600">
                  {feature.label}
                </p>
                <h3 className="mt-2 font-display text-xl font-semibold text-plum">{feature.title}</h3>
                <p className="mt-2.5 text-sm leading-6 text-muted">{feature.description}</p>
              </article>
            ))}
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            {FEATURES.slice(3).map((feature) => (
              <article
                key={feature.label}
                className="flex gap-5 rounded-3xl border border-lavender-100 bg-white p-7 shadow-soft transition-transform duration-300 hover:-translate-y-1"
              >
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-lavender-100 text-lavender-700">
                  <feature.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-lavender-600">
                    {feature.label}
                  </p>
                  <h3 className="mt-2 font-display text-xl font-semibold text-plum">{feature.title}</h3>
                  <p className="mt-2.5 text-sm leading-6 text-muted">{feature.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── Membership ─────────────────────────────────────── */}
      <section className="aura-section py-20" id="membership">
        <div className="max-w-2xl">
          <p className="aura-eyebrow">Membership</p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-plum sm:text-4xl">
            Free where it matters. Plus when you want more.
          </h2>
          <p className="mt-4 text-sm leading-6 text-muted">
            Every essential safety feature — reporting, blocking, moderated communities — is free and
            will stay free.
          </p>
        </div>

        <div className="mt-12 grid gap-5 lg:grid-cols-2">
          <div className="rounded-3xl border border-lavender-100 bg-white p-8 shadow-soft">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-2xl font-semibold text-plum">AuraCare Free</h3>
              <span className="aura-chip bg-lavender-50 text-lavender-700">Always free</span>
            </div>
            <p className="mt-2 text-sm text-muted">Everything essential, including all safety tools.</p>
            <ul className="mt-6 space-y-2.5 text-sm text-ink/80">
              {[
                "Selected AuraCircles communities",
                "Basic community participation",
                "Basic AuraCheck and private journal",
                "Essential wellbeing resources",
                "All essential safety features",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-success" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative overflow-hidden rounded-3xl border border-lavender-300 bg-gradient-to-br from-lavender-700 via-lavender-600 to-lavender-700 p-8 text-white shadow-lift">
            <div aria-hidden className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
            <div className="relative">
              <div className="flex items-baseline justify-between">
                <h3 className="font-display text-2xl font-semibold">AuraCare Plus</h3>
                <span className="aura-chip bg-white/15 text-white">Pricing to be announced</span>
              </div>
              <p className="mt-2 text-sm text-white/80">
                Guided activities, workshops and qualified specialist access.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-white/90">
                {[
                  "Everything in Free",
                  "Additional guided activities",
                  "Qualified specialist access",
                  "Expert-led group workshops",
                  "Premium resource library",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-white/80" />
                    {item}
                  </li>
                ))}
              </ul>
              <Link href="/auraplus" className="mt-7 inline-block">
                <Button className="bg-white text-lavender-800 hover:bg-white/90">Learn about AuraPlus</Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Safety ─────────────────────────────────────────── */}
      <section className="bg-plum py-20 text-white" id="safety">
        <div className="aura-section grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-lavender-300">
              Safety & privacy
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Built so you don&apos;t have to be careful.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-7 text-white/70">
              Your journal is encrypted and readable only by you. Moderators never see it. Young
              members get their own moderated spaces. Every report reaches a real person.
            </p>
            <Link href="/safety" className="mt-7 inline-block">
              <Button variant="secondary" className="border-white/30 bg-transparent text-white hover:bg-white/10">
                Read our safety approach
              </Button>
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              {
                icon: Lock,
                title: "Encrypted journals",
                text: "AES-256 at rest. Not visible to staff, moderators or other members.",
              },
              {
                icon: ShieldCheck,
                title: "Age-appropriate spaces",
                text: "Minors and adults are never placed in the same community.",
              },
              {
                icon: BookOpenText,
                title: "No dark patterns",
                text: "No streaks that punish you, no engagement scoring, no hidden pricing.",
              },
              {
                icon: HeartHandshake,
                title: "Real moderation",
                text: "A tamper-evident record of every removal and escalation.",
              },
            ].map((item) => (
              <div key={item.title} className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
                <item.icon className="h-5 w-5 text-lavender-300" />
                <h3 className="mt-4 text-sm font-semibold text-white">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-5 text-white/60">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Closing ────────────────────────────────────────── */}
      <section className="aura-section py-20">
        <div className="relative overflow-hidden rounded-[2.5rem] border border-lavender-200 bg-gradient-to-br from-lavender-50 via-white to-lavender-100 px-8 py-16 text-center sm:px-16">
          <div aria-hidden className="absolute -left-20 -top-20 h-64 w-64 rounded-full bg-lavender-200/50 blur-3xl" />
          <div aria-hidden className="absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-lavender-200/40 blur-3xl" />
          <div className="relative">
            <h2 className="mx-auto max-w-2xl font-display text-3xl font-semibold tracking-tight text-plum sm:text-4xl">
              You don&apos;t need a reason to need somewhere to put this.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-muted">
              Start with a circle, a check-in, or just reading. AuraCare works at whatever pace you
              arrive with.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/signup">
                <Button size="lg">
                  Create your account
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/contact">
                <Button variant="secondary" size="lg">
                  Talk to us
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
