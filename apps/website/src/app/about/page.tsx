import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@auracare/ui";
import { HeartHandshake, Compass, Sprout, Lock, Users } from "lucide-react";

export const metadata: Metadata = { title: "About Us" };

export default function AboutPage() {
  return (
    <>
      <section className="aura-grain">
        <div className="aura-section py-16 lg:py-20">
          <p className="aura-eyebrow">About AuraCare</p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-semibold leading-tight tracking-tight text-plum sm:text-5xl">
            Built for the moments between appointments, between friends, between words.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-ink/80">
            AuraCare started with a simple observation: most people don&apos;t need to be fixed. They
            need somewhere to put what they&apos;re carrying, and someone who receives it well.
          </p>
        </div>
      </section>

      <section className="aura-section py-14">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr]">
          <div className="aura-prose max-w-2xl">
            <h2>What we are</h2>
            <p>
              AuraCare is a peer-support and wellbeing platform. We build calm, moderated spaces
              where people can be heard by others who understand, alongside structured reflection
              tools that stay entirely private.
            </p>
            <h2>What we are not</h2>
            <p>
              AuraCare is not a therapy service, not a diagnosis tool, and not an emergency
              service. We do not score your mental health or make clinical decisions from your
              reflections. If you are in immediate danger, please contact your local emergency
              number.
            </p>
            <h2>How we think about safety</h2>
            <p>
              Safety is not a feature we added later. It shapes the architecture: journals are
              encrypted and unreadable by staff, minors are placed in separate moderated
              communities, every moderation action is recorded in a tamper-evident log, and all
              essential safety tools are free on every plan.
            </p>
            <h2>Where we are headed</h2>
            <p>
              Specialist support will open only after professionals complete credential
              verification and onboarding. Until then, every specialist profile you see is clearly
              labelled as a demonstration example. AuraPlus pricing will be announced openly — we
              will not invent a price to look established.
            </p>
          </div>

          <aside className="space-y-4">
            {[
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
            ].map((item) => (
              <div key={item.title} className="rounded-3xl border border-lavender-100 bg-white p-6 shadow-soft">
                <item.icon className="h-5 w-5 text-lavender-600" />
                <h3 className="mt-3 text-sm font-semibold text-plum">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-muted">{item.text}</p>
              </div>
            ))}
          </aside>
        </div>
      </section>

      <section className="bg-lilac/60 py-16">
        <div className="aura-section flex flex-col items-start justify-between gap-6 rounded-3xl border border-lavender-100 bg-white p-8 shadow-soft sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-2xl font-semibold text-plum">Want to work with us?</h2>
            <p className="mt-2 max-w-lg text-sm leading-6 text-muted">
              We partner with educational institutions, wellbeing professionals and organisations who
              share our approach to care.
            </p>
          </div>
          <Link href="/contact">
            <Button>Start a conversation</Button>
          </Link>
        </div>
      </section>
    </>
  );
}
