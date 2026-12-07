import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenText,
  Check,
  Ear,
  Lock,
  MessageCircleHeart,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
} from "lucide-react";
import { AuraBlob, AuraIconTile, Badge, Button, Card, Reveal, SectionHeading } from "@auracare/ui";
import { PageHero } from "@/components/page-hero";

export const metadata: Metadata = { title: "Explore AuraCare" };

const MODULES = [
  {
    id: "auracircles",
    icon: Users,
    eyebrow: "AuraCircles",
    title: "Find your people",
    tone: "lavender" as const,
    lead: "Topic-based communities where young people can connect with others who share similar everyday experiences.",
    body: [
      "Communities built around what you're actually dealing with: academic pressure, friendships, career uncertainty, personal growth, student life, and everyday challenges.",
      "Every circle has written guidelines, an assigned moderator, and an age-appropriate membership. Adults and minors are never placed in the same space.",
    ],
    points: [
      "View, join and leave circles",
      "Text posts, comments and appreciation",
      "Report content and block members",
      "Moderator controls with a tamper-evident decision log",
    ],
  },
  {
    id: "support-mode",
    icon: Ear,
    eyebrow: "Support Mode",
    title: "Support that feels right for you",
    tone: "sky" as const,
    lead: "Everyone needs a different kind of support. Before sharing your thoughts, choose what you need from the conversation.",
    body: [
      "Before publishing, you choose what kind of support you want. That choice travels with your post and is shown to everyone who replies.",
      "It removes the guesswork that makes peer support feel risky — and it protects you from advice you didn't ask for.",
    ],
    points: [
      "I just want someone to listen",
      "I would appreciate practical suggestions",
      "I am looking for useful resources",
    ],
  },
  {
    id: "auracheck",
    icon: Sun,
    eyebrow: "AuraCheck",
    title: "Pause. Reflect. Understand.",
    tone: "accent" as const,
    lead: "Take a moment for yourself with gentle wellbeing check-ins and guided reflection activities.",
    body: [
      "Daily and weekly check-ins with guided prompts, a private journal, and a personal progress view.",
      "Your entries are encrypted at rest and are not visible to moderators, administrators or other members. We do not compute a wellbeing score, and we do not use your reflections for engagement or advertising.",
    ],
    points: [
      "Daily and weekly check-ins",
      "Guided reflection prompts",
      "Encrypted private journaling",
      "Your own trend view — clearly labelled as self-reported",
    ],
  },
  {
    id: "aurapoints",
    icon: Sparkles,
    eyebrow: "AuraPoints",
    title: "Celebrate kindness",
    tone: "lavender" as const,
    lead: "Small acts of kindness can make a meaningful difference. AuraPoints encourages positive participation through supportive responses and constructive engagement.",
    body: [
      "AuraPoints recognise kindness, constructive contribution and community appreciation.",
      "They are never awarded for disclosing something personal, for journaling, or for spending more time on the platform. There is no streak you can lose.",
    ],
    points: [
      "Kindness badges",
      "Constructive contribution badges",
      "Community appreciation",
      "Participation milestones — time-independent",
    ],
  },
  {
    id: "auraplus",
    icon: MessageCircleHeart,
    eyebrow: "AuraPlus",
    title: "Make your experience personal",
    tone: "sky" as const,
    lead: "An optional premium membership offering additional personalisation and reflection tools.",
    body: [
      "AuraPlus adds guided activities, expert-led workshops, premium resources and access to qualified specialist sessions.",
      "Pricing is not yet announced. Essential safety features — reporting, blocking, moderated communities — remain free on every plan.",
    ],
    points: [
      "Additional guided activities",
      "Qualified specialist access",
      "Expert-led group workshops",
      "Premium reflection resources",
    ],
  },
];

const SUPPORT_MODES = [
  {
    label: "Just listen",
    text: "Sometimes, you simply want someone to hear you.",
    tone: "lavender" as const,
  },
  {
    label: "Practical suggestions",
    text: "Get thoughtful ideas and perspectives from peers.",
    tone: "sky" as const,
  },
  {
    label: "Helpful resources",
    text: "Explore relevant information and trusted support resources.",
    tone: "accent" as const,
  },
];

const CHECKIN_MOODS = ["Low", "Uneasy", "Okay", "Good", "Great"];

const PROMPTS = [
  "How am I feeling today?",
  "What has been on my mind?",
  "What is one thing I am grateful for?",
  "What would help me feel supported?",
];

export default function ExplorePage() {
  return (
    <>
      <PageHero
        eyebrow="Our features"
        title="Built for how you"
        emphasis="really feel."
        description="Each module works on its own. Together they cover the distance between needing to say something and getting real support."
      >
        <nav aria-label="Jump to module" className="aura-scroll-hide flex flex-wrap gap-2">
          {MODULES.map((m) => (
            <a
              key={m.id}
              href={`#${m.id}`}
              className="rounded-full border border-border bg-card/70 px-4 py-2 text-xs font-semibold text-muted-foreground backdrop-blur transition-colors hover:border-ring hover:bg-lavender-soft hover:text-accent-foreground"
            >
              {m.eyebrow}
            </a>
          ))}
        </nav>
      </PageHero>

      {/* ── Modules ────────────────────────────────────────── */}
      <div className="aura-section space-y-5 pb-16">
        {MODULES.map((mod, index) => {
          const Icon = mod.icon;
          return (
            <Reveal key={mod.id} as="section">
              <div
                id={mod.id}
                className="relative scroll-mt-24 overflow-hidden rounded-card border border-border bg-card p-6 shadow-card sm:p-9"
              >
                {index % 2 === 1 ? (
                  <AuraBlob className="-right-24 -top-24 size-72 bg-sky opacity-25" />
                ) : null}

                <div className="relative grid gap-7 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
                  {/* Text column */}
                  <div>
                    <AuraIconTile tone={mod.tone}>
                      <Icon className="size-5" aria-hidden />
                    </AuraIconTile>
                    <p className="aura-label-sm mt-5 text-primary">{mod.eyebrow}</p>
                    <h2 className="mt-2 font-display text-[1.4rem] font-semibold leading-tight tracking-tight text-foreground sm:text-[1.7rem]">
                      {mod.title}
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      {mod.lead}
                    </p>

                    {/* The reflection illustration belongs to AuraCheck: it shows the
                        private, unhurried moment the module is meant to protect. */}
                    {mod.id === "auracheck" ? (
                      <div className="mt-6 overflow-hidden rounded-card border-[5px] border-card shadow-card">
                        <Image
                          src="/images/reflection.jpg"
                          alt="Illustration of a young person writing in a journal by a window, with a cat asleep beside them"
                          width={1024}
                          height={1024}
                          loading="lazy"
                          sizes="(min-width: 1024px) 26rem, 90vw"
                          className="aspect-square w-full object-cover"
                        />
                      </div>
                    ) : null}
                  </div>

                  {/* Detail column */}
                  <div>
                    <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
                      {mod.body.map((para) => (
                        <p key={para.slice(0, 24)}>{para}</p>
                      ))}
                    </div>

                    <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                      {mod.points.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-lavender-soft/50 px-3.5 py-2.5 text-[13px] font-medium text-foreground/80"
                        >
                          <Check className="mt-0.5 size-3.5 shrink-0 text-primary" strokeWidth={3} aria-hidden />
                          {point}
                        </li>
                      ))}
                    </ul>

                    {/* Support Mode has a real three-option visual */}
                    {mod.id === "support-mode" ? (
                      <div className="mt-6 space-y-2">
                        {SUPPORT_MODES.map((s, i) => (
                          <div
                            key={s.label}
                            className={`flex items-start gap-3 rounded-lg border p-3 ${
                              i === 0
                                ? "border-primary/35 bg-lavender-soft/70"
                                : "border-border bg-card"
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex size-5 items-center justify-center rounded-full ${
                                i === 0
                                  ? "bg-aura-primary text-primary-foreground"
                                  : "border border-border"
                              }`}
                              aria-hidden
                            >
                              {i === 0 ? <Check className="size-3" strokeWidth={3} /> : null}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-foreground">{s.label}</p>
                              <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                                {s.text}
                              </p>
                            </div>
                          </div>
                        ))}
                        <p className="pt-1 text-[11px] font-medium italic text-muted-foreground">
                          Example peer reply: “That sounds really heavy. Thank you for sharing it
                          here — you are not alone in feeling this way.”
                        </p>
                      </div>
                    ) : null}

                    {/* AuraCheck has a real mood scale visual */}
                    {mod.id === "auracheck" ? (
                      <div className="mt-6 rounded-lg border border-border bg-aura-soft p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="aura-label-sm">Today&apos;s check-in</p>
                          <Badge tone="lavender">Private to you</Badge>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-1">
                          {CHECKIN_MOODS.map((mood, i) => (
                            <div key={mood} className="flex flex-1 flex-col items-center gap-1.5">
                              <span
                                className={`size-2.5 rounded-full ${
                                  i === 2 ? "bg-aura-primary" : "bg-muted"
                                }`}
                                aria-hidden
                              />
                              <span
                                className={`text-[10px] ${
                                  i === 2
                                    ? "font-semibold text-foreground"
                                    : "text-muted-foreground"
                                }`}
                              >
                                {mood}
                              </span>
                            </div>
                          ))}
                        </div>
                        <ul className="mt-4 space-y-1.5">
                          {PROMPTS.map((prompt) => (
                            <li
                              key={prompt}
                              className="flex items-center gap-2 rounded-md border border-border/70 bg-card px-3 py-2 text-[11px] text-foreground/80"
                            >
                              <Sparkles className="size-3 shrink-0 text-primary" aria-hidden />
                              {prompt}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {/* AuraPoints shows the real award breakdown */}
                    {mod.id === "aurapoints" ? (
                      <div className="mt-6 rounded-lg border border-border bg-aura-soft p-4">
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-8 items-center justify-center rounded-full bg-aura-primary text-[11px] font-semibold text-primary-foreground">
                            AK
                          </span>
                          <p className="text-xs font-semibold text-foreground">Demo profile</p>
                          <span className="ml-auto font-display text-sm font-semibold text-primary">
                            128 AuraPoints
                          </span>
                        </div>
                        <ul className="mt-3 space-y-1.5 text-[11px]">
                          {[
                            ["Supportive response", "+5"],
                            ["Kindness challenge completed", "+10"],
                            ["Constructive community engagement", "+3"],
                          ].map(([label, value]) => (
                            <li
                              key={label}
                              className="flex items-center justify-between gap-3 rounded-md bg-card px-3 py-2"
                            >
                              <span className="text-foreground/80">{label}</span>
                              <span className="font-semibold text-sky-strong">{value}</span>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
                          Points are never awarded for sharing sensitive personal information.
                        </p>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </Reveal>
          );
        })}
      </div>

      {/* ── Closing values ─────────────────────────────────── */}
      <section className="aura-band">
        <div className="aura-section aura-block">
          <Reveal>
            <SectionHeading
              eyebrow="Always included"
              title="Three things that are"
              emphasis="never optional."
            />
          </Reveal>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                title: "Free safety",
                text: "Reporting, blocking and moderation are free forever, on every plan.",
              },
              {
                icon: Lock,
                title: "Private by default",
                text: "Journals are encrypted at rest and never shared with staff.",
              },
              {
                icon: BookOpenText,
                title: "Honest scope",
                text: "Peer support — not diagnosis, not therapy, not an emergency service.",
              },
            ].map((item, i) => {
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
          </div>

          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/signup">
                Create an account
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href="/auraplus">See AuraPlus</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
