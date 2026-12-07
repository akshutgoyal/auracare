import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AuraBlob, AuraIconTile, Button, Card } from "@auracare/ui";
import { PageHero } from "@/components/page-hero";
import { api } from "@/lib/api";
import { Lock, ShieldCheck, Eye, UserX, FileWarning, Baby, Clock } from "lucide-react";

export const metadata: Metadata = { title: "Safety & Privacy" };
export const dynamic = "force-dynamic";

export default async function SafetyPage() {
  let faqs: { id: string; question: string; answer: string }[] = [];
  try {
    const res = await api.faqs();
    faqs = res.data;
  } catch {
    faqs = [];
  }

  return (
    <>
      <PageHero
        eyebrow="Safety & privacy"
        title="You shouldn't have to"
        emphasis="be careful here."
        description="AuraCare is designed so that the safest choice is also the default. This page explains exactly what we protect, how, and where our limits are."
      >
        <div className="rounded-md border border-border bg-secondary/40 px-5 py-4 text-sm leading-relaxed text-foreground/80">
          <strong className="font-semibold text-foreground">
            AuraCare is not an emergency service.
          </strong>{" "}
          If you or someone else is in immediate danger, contact your local emergency number. We do
          not diagnose mental health conditions and we do not make automated clinical decisions.
        </div>
      </PageHero>

      <section className="aura-section pb-16" id="privacy">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground">
          Privacy
        </h2>
        <div className="mt-7 grid gap-5 md:grid-cols-2">
          {[
            {
              icon: Lock,
              tone: "lavender" as const,
              title: "Journals are encrypted",
              text: "Journal bodies are encrypted with AES-256-GCM before they reach the database. Decryption happens only for the owning account, per request. Moderators and administrators cannot read them.",
            },
            {
              icon: Eye,
              tone: "sky" as const,
              title: "No sensitive analytics",
              text: "Journal content and check-in reflections never feed analytics, engagement metrics or advertising. AuraPoints are not awarded for disclosure.",
            },
            {
              icon: ShieldCheck,
              tone: "accent" as const,
              title: "Least-privilege access",
              text: "Moderators see reports and public content. They cannot access financial records or private journals. Specialists only see their own appointment schedule.",
            },
            {
              icon: Clock,
              tone: "lavender" as const,
              title: "Retention and deletion",
              text: "Deleting your account immediately removes access and hides your content. Journals are permanently erased by the retention job within 30 days.",
            },
          ].map((item) => (
            <Card key={item.title} className="p-6">
              <AuraIconTile tone={item.tone} className="size-10">
                <item.icon className="size-5" />
              </AuraIconTile>
              <h3 className="mt-3.5 font-display text-base font-semibold text-foreground">
                {item.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
            </Card>
          ))}
        </div>

        <div className="mt-6 rounded-card border border-border bg-aura-soft p-7">
          <h3 className="font-display text-base font-semibold text-foreground">
            Your data rights (DPDP Act, India)
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            We collect only what the platform needs to function: your account identity, age band,
            community participation, membership state and — separately and encrypted — anything you
            choose to write in your journal. You can request access, correction, or deletion of your
            data through the contact form, and we record consent with a version and timestamp.
          </p>
        </div>
      </section>

      <section className="aura-section pb-16" id="reporting">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground">
          Reporting, blocking and moderation
        </h2>
        <div className="mt-7 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: FileWarning,
              tone: "lavender" as const,
              title: "Report anything",
              text: "Every post and comment can be reported. Safeguarding reports skip the queue and alert moderators immediately.",
            },
            {
              icon: UserX,
              tone: "sky" as const,
              title: "Block anyone",
              text: "Blocking hides their content from your feed and prevents interaction. Blocking is free on every plan.",
            },
            {
              icon: ShieldCheck,
              tone: "accent" as const,
              title: "Tamper-evident decisions",
              text: "Each moderation decision is hash-chained to the previous one, so history cannot be quietly rewritten.",
            },
          ].map((item) => (
            <Card key={item.title} className="p-5">
              <AuraIconTile tone={item.tone} className="size-10">
                <item.icon className="size-5" />
              </AuraIconTile>
              <h3 className="mt-3.5 font-display text-base font-semibold text-foreground">
                {item.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
            </Card>
          ))}
        </div>

        <Card className="mt-6 p-7">
          <h3 className="font-display text-base font-semibold text-foreground">
            What happens when you report something
          </h3>
          <ol className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
            {[
              "The report enters the moderation queue with its category and timestamp.",
              "A moderator reviews the reported content and any prior history.",
              "They record a decision: dismiss, remove content, restrict or suspend the account, or escalate a safeguarding concern.",
              "The decision is written to an append-only, hash-chained log that cannot be edited later.",
              "If a concern suggests someone may be at risk, it is escalated to the safeguarding lead rather than handled alone.",
            ].map((step, i) => (
              <li key={step} className="flex gap-3">
                <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-lavender-soft text-[11px] font-semibold text-accent-foreground">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </Card>
      </section>

      <section className="relative overflow-hidden pb-16" id="minors">
        <AuraBlob className="-right-32 top-0 size-[26rem] bg-sky opacity-40" />
        <div className="aura-section relative">
          <div className="aura-glass p-8 sm:p-10">
            <div className="flex items-center gap-2.5">
              <AuraIconTile tone="lavender" className="size-10">
                <Baby className="size-5" />
              </AuraIconTile>
              <h2 className="font-display text-2xl font-semibold text-foreground">
                Protection for younger members
              </h2>
            </div>
            {/*
              Side-by-side rather than floated: the four points below are a
              2-column grid, and a float fought it for width and left the image
              visually orphaned on the right.
            */}
            <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_16rem] lg:gap-8">
            <div className="grid gap-5 sm:grid-cols-2">
              {[
                {
                  title: "Separate spaces",
                  text: "Adults and minors are never placed in the same community. A community cannot be configured for both.",
                },
                {
                  title: "Guardian consent",
                  text: "Members under 18 require a guardian email at registration, and guardian consent is recorded.",
                },
                {
                  /*
                   * This used to claim "there is no direct messaging on AuraCare".
                   * That is no longer true now that a member and their specialist
                   * can talk, so it must say what the actual rule is rather than
                   * describe a safer product than the one that exists.
                   */
                  title: "No unknown-adult contact",
                  text: "AuraCare has no open messaging: you cannot be messaged by an adult you have not chosen. Conversations exist only inside a confirmed session with a credential-verified specialist, close automatically after the follow-up window, and are visible to our safeguarding team.",
                },
                {
                  title: "Smaller, closer moderation",
                  text: "Teen spaces are smaller and moderated more actively, with escalation for safeguarding concerns.",
                },
              ].map((item) => (
                <div key={item.title} className="rounded-md border border-border bg-card/60 p-4">
                  <h3 className="font-display text-sm font-semibold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
                </div>
              ))}
            </div>

              {/* A quiet, private image rather than anything institutional: the
                  section is about a young person's safety, so the picture means
                  "your space, not watched", not security iconography. */}
              <div className="overflow-hidden rounded-card border-[5px] border-card shadow-card">
                <Image
                  src="/images/reflection-900.jpg"
                  alt="Illustration of a young person writing privately in a journal by a window"
                  width={900}
                  height={900}
                  loading="lazy"
                  sizes="(min-width: 1024px) 16rem, 90vw"
                  className="aspect-square w-full object-cover"
                />
              </div>
            </div>

            <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
              AuraCare does not currently offer accounts to children under 13.
            </p>
          </div>
        </div>
      </section>

      <section className="aura-section pb-20" id="terms">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground">
          Frequently asked questions
        </h2>
        <div className="mt-7 space-y-3">
          {faqs.map((faq) => (
            <details
              key={faq.id}
              className="group rounded-lg border border-border bg-card px-5 py-4 shadow-soft transition-shadow open:shadow-card"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-foreground">
                {faq.question}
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
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{faq.answer}</p>
            </details>
          ))}
          {faqs.length === 0 && (
            <Card className="p-6">
              <p className="text-sm text-muted-foreground">
                FAQs are being updated. You can always write to us through the contact form.
              </p>
            </Card>
          )}
        </div>
        <div className="mt-8">
          <Button asChild variant="secondary">
            <Link href="/contact">Ask us something else</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
