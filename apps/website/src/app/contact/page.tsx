"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Button, Field, Input, Select, Textarea } from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { Building2, GraduationCap, MessageSquare, Stethoscope } from "lucide-react";

const TOPICS = [
  {
    value: "general",
    label: "General enquiry",
    description: "Questions about AuraCare, your account, or how the platform works.",
    icon: MessageSquare,
  },
  {
    value: "education_partnership",
    label: "Educational institution partnership",
    description: "Bringing AuraCare to a school, college or university wellbeing programme.",
    icon: GraduationCap,
  },
  {
    value: "specialist_onboarding",
    label: "Specialist onboarding",
    description: "Professional credential verification and joining the specialist directory.",
    icon: Stethoscope,
  },
  {
    value: "business",
    label: "Business collaboration",
    description: "Partnerships, integrations and organisational wellbeing programmes.",
    icon: Building2,
  },
] as const;

type TopicValue = (typeof TOPICS)[number]["value"];

function ContactForm() {
  const params = useSearchParams();
  const initial = (params.get("topic") as TopicValue | null) ?? "general";

  const [form, setForm] = React.useState({
    name: "",
    email: "",
    topic: TOPICS.some((t) => t.value === initial) ? initial : ("general" as TopicValue),
    message: "",
  });
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [sent, setSent] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    setLoading(true);
    try {
      await api.contact(form);
      setSent(true);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
        if (Array.isArray(err.details)) {
          const map: Record<string, string> = {};
          for (const issue of err.details as { field: string; message: string }[]) {
            map[issue.field] = issue.message;
          }
          setFieldErrors(map);
        }
      } else {
        setError("We couldn't send that. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-3xl border border-success/20 bg-success/5 p-8">
        <h2 className="font-display text-2xl font-semibold text-plum">Thank you for writing.</h2>
        <p className="mt-2 text-sm leading-7 text-ink/80">
          Your message has reached our team. If a reply is needed, we&apos;ll respond by email to{" "}
          <strong className="font-medium">{form.email}</strong>.
        </p>
        <p className="mt-4 text-xs leading-5 text-muted">
          AuraCare is not an emergency service. If you need urgent help, please contact local
          emergency services.
        </p>
        <Button variant="secondary" className="mt-6" onClick={() => setSent(false)}>
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      {error && (
        <div role="alert" className="rounded-2xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" htmlFor="name" error={fieldErrors.name} required>
          <Input
            id="name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Full name"
            maxLength={80}
          />
        </Field>
        <Field label="Email" htmlFor="email" error={fieldErrors.email} required>
          <Input
            id="email"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="you@example.com"
          />
        </Field>
      </div>

      <Field label="What is this about?" htmlFor="topic" error={fieldErrors.topic} required>
        <Select
          id="topic"
          value={form.topic}
          onChange={(e) => setForm({ ...form, topic: e.target.value as TopicValue })}
        >
          {TOPICS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Message" htmlFor="message" error={fieldErrors.message} hint="Please don't include sensitive personal information here." required>
        <Textarea
          id="message"
          required
          rows={6}
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          placeholder="Tell us what you need…"
          maxLength={3000}
        />
      </Field>

      <Button type="submit" loading={loading} size="lg">
        Send message
      </Button>

      <p className="text-xs leading-5 text-muted">
        We use this form instead of publishing personal contact details. Messages are only visible to
        authorised AuraCare staff.
      </p>
    </form>
  );
}

export default function ContactPage() {
  return (
    <>
      <section className="aura-grain">
        <div className="aura-section py-16 lg:py-20">
          <p className="aura-eyebrow">Contact</p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-semibold leading-tight tracking-tight text-plum sm:text-5xl">
            Write to us.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-ink/80">
            Whether you&apos;re a member, a school, a professional or a partner — this form reaches a
            real person on our team.
          </p>
        </div>
      </section>

      <section className="aura-section pb-16">
        <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr]">
          <div className="rounded-[2rem] border border-lavender-100 bg-white p-7 shadow-soft sm:p-9">
            <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-lavender-50" />}>
              <ContactForm />
            </Suspense>
          </div>

          <aside className="space-y-4">
            {TOPICS.map((topic) => (
              <div key={topic.value} className="rounded-3xl border border-lavender-100 bg-white p-5">
                <topic.icon className="h-5 w-5 text-lavender-600" />
                <h2 className="mt-3 text-sm font-semibold text-plum">{topic.label}</h2>
                <p className="mt-1 text-xs leading-5 text-muted">{topic.description}</p>
              </div>
            ))}

            <div className="rounded-3xl border border-warning/25 bg-warning/5 p-5">
              <h2 className="text-sm font-semibold text-plum">If someone is in danger</h2>
              <p className="mt-1 text-xs leading-5 text-ink/75">
                Contact local emergency services immediately. AuraCare is not an emergency or crisis
                service and this form is not monitored around the clock.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
