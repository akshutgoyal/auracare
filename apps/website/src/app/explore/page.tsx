import type { Metadata } from "next";
import Link from "next/link";
import { AuraBlob, AuraIconTile, Badge, Button, Card } from "@auracare/ui";
import { PageHero } from "@/components/page-hero";
import {
  ArrowRight,
  BookOpenText,
  Ear,
  Lock,
  MessageCircleHeart,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
} from "lucide-react";

export const metadata: Metadata = { title: "Explore AuraCare" };

const MODULES = [
  {
    id: "auracircles",
    icon: Users,
    eyebrow: "AuraCircles",
    title: "Topic-based peer support",
    tone: "lavender" as const,
    body: [
      "Communities built around what you're actually dealing with: academic pressure, friendships, career uncertainty, personal growth, student life, and everyday challenges.",
      "Every circle has written guidelines, an assigned moderator, and an age-appropriate membership. Adults and minors are never placed in the same space.",
      "You can join only communities that match your age group, and you must join before you can post.",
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
    title: "Tell people how to respond",
    tone: "sky" as const,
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
    title: "Private reflection, never assessment",
    tone: "accent" as const,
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
    title: "Recognition that can't be gamed",
    tone: "lavender" as const,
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
    title: "More, when you want more",
    tone: "sky" as const,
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

      <div className="aura-section space-y-6 pb-16">
        {MODULES.map((mod, index) => (
          <section
            key={mod.id}
            id={mod.id}
            className="relative scroll-mt-24 overflow-hidden rounded-card border border-border bg-card p-7 shadow-card sm:p-10"
          >
            {index % 2 === 1 && (
              <AuraBlob className="-right-24 -top-24 size-72 bg-sky opacity-30" />
            )}
            <div className="relative grid gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-12">
              <div>
                <AuraIconTile tone={mod.tone}>
                  <mod.icon className="size-6" />
                </AuraIconTile>
                <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                  {mod.eyebrow}
                </p>
                <h2 className="mt-2 font-display text-2xl font-semibold leading-tight tracking-tight text-foreground sm:text-3xl">
                  {mod.title}
                </h2>
              </div>

              <div>
                <div className="space-y-3 text-[15px] leading-relaxed text-muted-foreground">
                  {mod.body.map((para) => (
                    <p key={para.slice(0, 24)}>{para}</p>
                  ))}
                </div>
                <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                  {mod.points.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2.5 rounded-md border border-border/70 bg-lavender-soft/50 px-3.5 py-2.5 text-[13px] font-medium text-foreground/80"
                    >
                      <svg viewBox="0 0 24 24" className="mt-0.5 size-3.5 shrink-0 text-primary" fill="none" stroke="currentColor" strokeWidth="2.6">
                        <path d="M4.5 12.5l5 5 10-11" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {point}
                    </li>
                  ))}
                </ul>

                {mod.id === "support-mode" && (
                  <div className="mt-6 grid gap-2.5 sm:grid-cols-3">
                    {SUPPORT_MODES.map((s) => (
                      <div
                        key={s.label}
                        className="rounded-md border border-border bg-aura-soft p-3.5"
                      >
                        <Badge tone={s.tone}>{s.label}</Badge>
                        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                          {s.text}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        ))}
      </div>

      <section className="relative overflow-hidden py-16">
        <AuraBlob className="-left-32 top-0 size-[26rem] bg-lavender opacity-50" />
        <div className="aura-section relative">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { icon: ShieldCheck, title: "Free safety", text: "Reporting, blocking and moderation are free forever." },
              { icon: Lock, title: "Private by default", text: "Journals are encrypted and never shared." },
              { icon: BookOpenText, title: "Honest scope", text: "Peer support — not diagnosis or emergency care." },
            ].map((item) => (
              <Card key={item.title} className="p-5">
                <item.icon className="size-5 text-primary" />
                <h3 className="mt-3 font-display text-base font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{item.text}</p>
              </Card>
            ))}
          </div>

          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/signup">
                Create an account
                <ArrowRight className="size-4" />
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
