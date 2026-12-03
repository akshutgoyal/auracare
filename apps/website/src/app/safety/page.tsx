import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@auracare/ui";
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
      <section className="aura-grain">
        <div className="aura-section py-16 lg:py-20">
          <p className="aura-eyebrow">Safety & privacy</p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-semibold leading-tight tracking-tight text-plum sm:text-5xl">
            You shouldn&apos;t have to be careful here.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-ink/80">
            AuraCare is designed so that the safest choice is also the default. This page explains
            exactly what we protect, how, and where our limits are.
          </p>
          <div className="mt-6 rounded-2xl border border-warning/25 bg-warning/5 px-5 py-4 text-sm leading-6 text-ink/85">
            <strong className="font-semibold text-plum">AuraCare is not an emergency service.</strong> If
            you or someone else is in immediate danger, contact your local emergency number. We do not
            diagnose mental health conditions and we do not make automated clinical decisions.
          </div>
        </div>
      </section>

      <section className="aura-section py-14" id="privacy">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-plum">Privacy</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {[
            {
              icon: Lock,
              title: "Journals are encrypted",
              text: "Journal bodies are encrypted with AES-256-GCM before they reach the database. Decryption happens only for the owning account, per request. Moderators and administrators cannot read them.",
            },
            {
              icon: Eye,
              title: "No sensitive analytics",
              text: "Journal content and check-in reflections never feed analytics, engagement metrics or advertising. AuraPoints are not awarded for disclosure.",
            },
            {
              icon: ShieldCheck,
              title: "Least-privilege access",
              text: "Moderators see reports and public content. They cannot access financial records or private journals. Specialists only see their own appointment schedule.",
            },
            {
              icon: Clock,
              title: "Retention and deletion",
              text: "Deleting your account immediately removes access and hides your content. Journals are permanently erased by the retention job within 30 days.",
            },
          ].map((item) => (
            <div key={item.title} className="rounded-3xl border border-lavender-100 bg-white p-6 shadow-soft">
              <item.icon className="h-5 w-5 text-lavender-600" />
              <h3 className="mt-3 text-sm font-semibold text-plum">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-6 text-muted">{item.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-3xl border border-lavender-100 bg-lilac/50 p-7">
          <h3 className="text-sm font-semibold text-plum">Your data rights (DPDP Act, India)</h3>
          <p className="mt-2 text-sm leading-7 text-ink/80">
            We collect only what the platform needs to function: your account identity, age band,
            community participation, membership state and — separately and encrypted — anything you
            choose to write in your journal. You can request access, correction, or deletion of your
            data through the contact form, and we record consent with a version and timestamp.
          </p>
        </div>
      </section>

      <section className="aura-section pb-14" id="reporting">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-plum">
          Reporting, blocking and moderation
        </h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: FileWarning,
              title: "Report anything",
              text: "Every post and comment can be reported. Safeguarding reports skip the queue and alert moderators immediately.",
            },
            {
              icon: UserX,
              title: "Block anyone",
              text: "Blocking hides their content from your feed and prevents interaction. Blocking is free on every plan.",
            },
            {
              icon: ShieldCheck,
              title: "Tamper-evident decisions",
              text: "Each moderation decision is hash-chained to the previous one, so history cannot be quietly rewritten.",
            },
          ].map((item) => (
            <div key={item.title} className="rounded-3xl border border-lavender-100 bg-white p-6">
              <item.icon className="h-5 w-5 text-lavender-600" />
              <h3 className="mt-3 text-sm font-semibold text-plum">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-6 text-muted">{item.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-3xl border border-lavender-200 bg-white p-7 shadow-soft">
          <h3 className="text-sm font-semibold text-plum">What happens when you report something</h3>
          <ol className="mt-4 space-y-3 text-sm leading-6 text-ink/80">
            {[
              "The report enters the moderation queue with its category and timestamp.",
              "A moderator reviews the reported content and any prior history.",
              "They record a decision: dismiss, remove content, restrict or suspend the account, or escalate a safeguarding concern.",
              "The decision is written to an append-only, hash-chained log that cannot be edited later.",
              "If a concern suggests someone may be at risk, it is escalated to the safeguarding lead rather than handled alone.",
            ].map((step, i) => (
              <li key={step} className="flex gap-3">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-lavender-100 text-[11px] font-semibold text-lavender-700">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="aura-section pb-14" id="minors">
        <div className="rounded-[2rem] border border-lavender-100 bg-lilac/60 p-8">
          <div className="flex items-center gap-2">
            <Baby className="h-5 w-5 text-lavender-600" />
            <h2 className="font-display text-2xl font-semibold text-plum">Protection for younger members</h2>
          </div>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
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
                title: "No unknown-adult contact",
                text: "There is no direct messaging on AuraCare, and specialist sessions are limited to verified professionals.",
              },
              {
                title: "Smaller, closer moderation",
                text: "Teen spaces are smaller and moderated more actively, with escalation for safeguarding concerns.",
              },
            ].map((item) => (
              <div key={item.title}>
                <h3 className="text-sm font-semibold text-plum">{item.title}</h3>
                <p className="mt-1 text-sm leading-6 text-ink/75">{item.text}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-xs leading-5 text-muted">
            AuraCare does not currently offer accounts to children under 13.
          </p>
        </div>
      </section>

      <section className="aura-section pb-14" id="terms">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-plum">
          Frequently asked questions
        </h2>
        <div className="mt-8 divide-y divide-lavender-100 rounded-3xl border border-lavender-100 bg-white">
          {faqs.map((faq) => (
            <details key={faq.id} className="group px-6 py-5">
              <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-medium text-plum marker:content-none">
                {faq.question}
                <span className="text-lavender-500 transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm leading-7 text-muted">{faq.answer}</p>
            </details>
          ))}
          {faqs.length === 0 && (
            <p className="px-6 py-8 text-sm text-muted">
              FAQs are being updated. You can always write to us through the contact form.
            </p>
          )}
        </div>
        <div className="mt-8">
          <Link href="/contact">
            <Button variant="secondary">Ask us something else</Button>
          </Link>
        </div>
      </section>
    </>
  );
}
