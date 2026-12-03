import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@auracare/ui";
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

export default function ExplorePage() {
  return (
    <>
      <section className="aura-grain">
        <div className="aura-section py-16 lg:py-20">
          <p className="aura-eyebrow">Explore AuraCare</p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-semibold leading-tight tracking-tight text-plum sm:text-5xl">
            Five parts, one quiet system.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-ink/80">
            Each module works on its own. Together they cover the distance between needing to say
            something and getting real support.
          </p>
        </div>
      </section>

      <section className="aura-section pb-8">
        <nav aria-label="Modules" className="flex flex-wrap gap-2">
          {MODULES.map((m) => (
            <a
              key={m.id}
              href={`#${m.id}`}
              className="rounded-full border border-lavender-200 bg-white px-4 py-2 text-xs font-medium text-ink transition-colors hover:border-lavender-300 hover:bg-lavender-50"
            >
              {m.eyebrow}
            </a>
          ))}
        </nav>
      </section>

      <div className="aura-section space-y-8 pb-16">
        {MODULES.map((mod, index) => (
          <section
            key={mod.id}
            id={mod.id}
            className={`grid gap-8 rounded-[2rem] border border-lavender-100 p-8 shadow-soft lg:grid-cols-[1fr_1.15fr] lg:p-10 ${
              index % 2 === 0 ? "bg-white" : "bg-lilac/50"
            }`}
          >
            <div>
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-lavender-100 text-lavender-700">
                <mod.icon className="h-6 w-6" />
              </span>
              <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-lavender-600">
                {mod.eyebrow}
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-plum sm:text-3xl">
                {mod.title}
              </h2>
            </div>

            <div>
              <div className="space-y-3 text-[15px] leading-7 text-ink/80">
                {mod.body.map((para) => (
                  <p key={para.slice(0, 24)}>{para}</p>
                ))}
              </div>
              <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                {mod.points.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2 rounded-2xl bg-white/70 px-3 py-2 text-[13px] text-ink/80"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-lavender-500" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ))}
      </div>

      <section className="aura-section pb-16">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { icon: ShieldCheck, title: "Free safety", text: "Reporting, blocking and moderation are free forever." },
            { icon: Lock, title: "Private by default", text: "Journals are encrypted and never shared." },
            { icon: BookOpenText, title: "Honest scope", text: "Peer support — not diagnosis or emergency care." },
          ].map((item) => (
            <div key={item.title} className="rounded-3xl border border-lavender-100 bg-white p-6">
              <item.icon className="h-5 w-5 text-lavender-600" />
              <h3 className="mt-3 text-sm font-semibold text-plum">{item.title}</h3>
              <p className="mt-1 text-xs leading-5 text-muted">{item.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/signup">
            <Button size="lg">
              Create an account
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link href="/auraplus">
            <Button variant="secondary" size="lg">
              See AuraPlus
            </Button>
          </Link>
        </div>
      </section>
    </>
  );
}
