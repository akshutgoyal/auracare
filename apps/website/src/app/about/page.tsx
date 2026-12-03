import type { Metadata } from "next";
import Link from "next/link";
import { AuraBlob, AuraHeading, AuraIconTile, Button, Card } from "@auracare/ui";
import { PageHero } from "@/components/page-hero";
import { HeartHandshake, Compass, Sprout, Lock, Users } from "lucide-react";

export const metadata: Metadata = { title: "About Us" };

const principles = [
  {
    icon: HeartHandshake,
    title: "Peer support, not performance",
    text: "No streaks that punish you, no leaderboards that reward overuse, no engagement scoring of personal disclosures.",
    tone: "lavender" as const,
  },
  {
    icon: Lock,
    title: "Privacy by default",
    text: "Your journal is encrypted at rest and readable only by you. It never appears in analytics or advertising.",
    tone: "sky" as const,
  },
  {
    icon: Users,
    title: "Age-appropriate by design",
    text: "Adults and minors never share a community. Younger members get smaller, more closely moderated spaces.",
    tone: "accent" as const,
  },
  {
    icon: Compass,
    title: "Honest about status",
    text: "Demonstration profiles say so. Unannounced pricing says so. Revenue is only reported when payments actually exist.",
    tone: "lavender" as const,
  },
  {
    icon: Sprout,
    title: "Small steps count",
    text: "AuraPoints recognise kindness and constructive contribution — never disclosure or usage volume.",
    tone: "sky" as const,
  },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About AuraCare"
        title="Built for the moments between appointments, between friends,"
        emphasis="between words."
        description="AuraCare started with a simple observation: most people don't need to be fixed. They need somewhere to put what they're carrying, and someone who receives it well."
      />

      <section className="aura-section pb-20">
        <div className="grid gap-12 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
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
            {principles.map((item) => (
              <Card key={item.title} className="p-5" interactive>
                <AuraIconTile tone={item.tone} className="size-10">
                  <item.icon className="size-5" />
                </AuraIconTile>
                <h3 className="mt-3 font-display text-base font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
              </Card>
            ))}
          </aside>
        </div>
      </section>

      <section className="relative overflow-hidden py-20">
        <AuraBlob className="-right-32 top-0 size-[28rem] bg-sky opacity-50" />
        <div className="aura-section relative">
          <div className="aura-glass flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center sm:p-10">
            <div>
              <AuraHeading as="h2" size="sm">
                Want to work with us?
              </AuraHeading>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
                We partner with educational institutions, wellbeing professionals and organisations
                who share our approach to care.
              </p>
            </div>
            <Button asChild>
              <Link href="/contact">Start a conversation</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
