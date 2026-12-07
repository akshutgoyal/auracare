import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass, HeartHandshake, Lock, Quote, Sprout, Users } from "lucide-react";
import { AuraBlob, AuraEyebrow, Button, Card, Reveal, SectionHeading } from "@auracare/ui";
import { PageHero } from "@/components/page-hero";

export const metadata: Metadata = { title: "About Us" };

const principles = [
  {
    icon: HeartHandshake,
    title: "Peer support, not performance",
    text: "No streaks that punish you, no leaderboards that reward overuse, no engagement scoring of personal disclosures.",
  },
  {
    icon: Lock,
    title: "Privacy by default",
    text: "Your journal is encrypted at rest and readable only by you. It never appears in analytics or advertising.",
  },
  {
    icon: Users,
    title: "Age-appropriate by design",
    text: "Adults and minors never share a community. Younger members get smaller, more closely moderated spaces.",
  },
  {
    icon: Compass,
    title: "Honest about status",
    text: "Demonstration profiles say so. Unannounced pricing says so. Revenue is only reported when payments actually exist.",
  },
  {
    icon: Sprout,
    title: "Small steps count",
    text: "AuraPoints recognise kindness and constructive contribution — never disclosure or usage volume.",
  },
];

const narratives = [
  {
    heading: "What we are",
    body: "AuraCare is a peer-support and wellbeing platform. We build calm, moderated spaces where people can be heard by others who understand, alongside structured reflection tools that stay entirely private.",
  },
  {
    heading: "What we are not",
    body: "AuraCare is not a therapy service, not a diagnosis tool, and not an emergency service. We do not score your mental health or make clinical decisions from your reflections. If you are in immediate danger, please contact your local emergency number.",
  },
  {
    heading: "How we think about safety",
    body: "Safety is not a feature we added later. It shapes the architecture: journals are encrypted and unreadable by staff, minors are placed in separate moderated communities, every moderation action is recorded in a tamper-evident log, and all essential safety tools are free on every plan.",
  },
  {
    heading: "Where we are headed",
    body: "Specialist support will open only after professionals complete credential verification and onboarding. Until then, every specialist profile you see is clearly labelled as a demonstration example. AuraPlus pricing will be announced openly — we will not invent a price to look established.",
  },
];

/**
 * The founding team, in role order.
 *
 * `role` is the short designation people actually use, and `title` is the formal
 * expansion. They are kept apart so the card can lead with the designation
 * without the full title wrapping awkwardly on a narrow grid column.
 */
const team = [
  { name: "Sneha", designation: "CEO", title: "Chief Executive Officer", initial: "S" },
  { name: "Sakshi", designation: "CFO", title: "Chief Finance Officer", initial: "S" },
  { name: "Manroop", designation: "CMO", title: "Chief Marketing Officer", initial: "M" },
  { name: "Nidhi", designation: "COO", title: "Chief Operating Officer", initial: "N" },
  { name: "Sundram", designation: "CRSO & HR", title: "Human Resources Lead", initial: "S" },
];

const tones = [
  "bg-lavender text-accent-foreground",
  "bg-sky text-secondary-foreground",
  "bg-accent text-accent-foreground",
  "bg-lavender-soft text-accent-foreground",
  "bg-sky-soft text-sky-strong",
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About us"
        title="The idea behind"
        emphasis="AuraCare."
        description="AuraCare began with a simple observation: young people experience many everyday challenges, but not everyone feels comfortable expressing them."
      />

      {/* ── Narrative + initiative panel ───────────────────── */}
      <section>
        <div className="aura-section grid gap-6 pb-16 lg:grid-cols-[1.15fr_0.85fr] lg:gap-8">
          <Reveal>
            <Card className="h-full">
              <span className="flex size-11 items-center justify-center rounded-xl bg-lavender-soft text-accent-foreground">
                <Compass className="size-5" aria-hidden />
              </span>
              <div className="mt-5 space-y-5">
                {narratives.map((item) => (
                  <div key={item.heading}>
                    <h2 className="font-display text-base font-semibold text-foreground">
                      {item.heading}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {item.body}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          </Reveal>

          <Reveal delay={90}>
            <div className="aura-panel-ink flex h-full flex-col justify-center p-8 sm:p-10">
              <AuraBlob className="-right-16 -top-20 size-[18rem] bg-lavender opacity-25" />
              <div className="relative">
                <span className="inline-flex rounded-full bg-ink-foreground/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-foreground/75">
                  Neeev Project
                </span>
                <p className="mt-5 font-display text-xl font-semibold leading-snug text-ink-foreground sm:text-2xl">
                  AuraCare is a student entrepreneurship initiative developed as part of the NEEEV
                  project.
                </p>
                <p className="mt-4 text-sm leading-relaxed text-ink-foreground/65">
                  We want to build a supportive digital space where young people can share
                  experiences, listen to others and feel understood.
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Principles ─────────────────────────────────────── */}
      <section className="aura-band">
        <div className="aura-section aura-block">
          <Reveal>
            <SectionHeading
              eyebrow="What guides us"
              title="Five principles we"
              emphasis="do not compromise."
            />
          </Reveal>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {principles.map((item, i) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delay={i * 60} className="h-full">
                  <Card className="h-full">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-lavender-soft text-accent-foreground">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <h3 className="mt-4 font-display text-base font-semibold text-foreground">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {item.text}
                    </p>
                  </Card>
                </Reveal>
              );
            })}

            {/* Fills the sixth cell so the grid never leaves a gap. */}
            <Reveal delay={300} className="h-full">
              <div className="aura-card-muted flex h-full flex-col justify-center gap-3 p-6">
                <p className="font-display text-base font-semibold text-accent-foreground">
                  These are not aspirations.
                </p>
                <p className="text-sm leading-relaxed text-accent-foreground/75">
                  Each one is enforced in the database and the API — not just written on a page.
                </p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── Team ───────────────────────────────────────────── */}
      <section>
        <div className="aura-section aura-block">
          <Reveal>
            <SectionHeading eyebrow="The people" title="Meet the team" />
          </Reveal>

          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {team.map((person, i) => (
              <Reveal key={person.name} delay={i * 50}>
                <div className="aura-card-flat flex flex-col items-center p-6 text-center">
                  <span
                    className={`flex size-16 items-center justify-center rounded-full font-display text-xl font-semibold ${tones[i % tones.length]}`}
                    aria-hidden
                  >
                    {person.initial}
                  </span>
                  <p className="mt-4 font-display text-sm font-semibold text-foreground">
                    {person.name}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">
                    {person.designation}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                    {person.title}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Closing statement ──────────────────────────────── */}
      <section className="pb-16">
        <div className="aura-section">
          <Reveal>
            <div className="aura-band rounded-hero px-6 py-14 text-center sm:px-12">
              <Quote className="mx-auto size-7 text-lavender" aria-hidden />
              <AuraEyebrow className="mt-5">Together, we are working towards a simple idea</AuraEyebrow>
              <h2 className="aura-heading mx-auto mt-5 max-w-2xl text-balance text-[1.6rem] leading-snug sm:text-[2.15rem]">
                A world where <em className="text-aura italic">no young person feels unheard.</em>
              </h2>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Button asChild size="lg">
                  <Link href="/signup">
                    Join AuraCare
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="secondary">
                  <Link href="/contact">Partner with us</Link>
                </Button>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
