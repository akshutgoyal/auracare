import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AuraBlob, Badge, Button, Card, EmptyState, Reveal, SectionHeading } from "@auracare/ui";
import { PageHero } from "@/components/page-hero";
import { api } from "@/lib/api";
import { CalendarClock, GraduationCap, Languages, ShieldAlert, Users } from "lucide-react";

export const metadata: Metadata = { title: "Specialist Support" };
export const dynamic = "force-dynamic";

export default async function SpecialistsPage() {
  let data: Awaited<ReturnType<typeof api.specialists>>["data"] | null = null;
  let loadError = false;

  try {
    const res = await api.specialists();
    data = res.data;
  } catch {
    loadError = true;
  }

  const specialists = data?.items ?? [];
  const bookingNotice =
    data?.bookingNotice ??
    "Specialist sessions are not yet open. Profiles are demonstration examples until credential-verified professionals are onboarded.";
  const bookingsEnabled = data?.bookingsEnabled ?? false;

  return (
    <>
      <PageHero
        eyebrow="Specialist support"
        title="Professional care,"
        emphasis="clearly labelled."
        description="AuraCare will connect members to credential-verified specialists. We would rather open this slowly than represent sample profiles as real professionals."
      />

      <section className="aura-section pb-6">
        <Reveal>
        <div
          className={`flex items-start gap-3 rounded-card border p-5 ${
            bookingsEnabled
              ? "border-sky-strong/25 bg-sky-soft/60"
              : "border-secondary-foreground/20 bg-secondary/40"
          }`}
        >
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-secondary-foreground" />
          <div>
            <p className="text-sm font-semibold text-foreground">
              {bookingsEnabled ? "Booking is available" : "Appointments are not open yet"}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{bookingNotice}</p>
          </div>
        </div>
        </Reveal>
      </section>

      {/*
        Why professional support is separate from peer support. Framed as a band
        rather than a card grid so the page has one human moment before the
        directory, which is otherwise entirely text and badges.
      */}
      <section className="aura-section pb-10">
        <Reveal>
          <div className="grid items-center gap-7 overflow-hidden rounded-card border border-border bg-card p-5 shadow-card sm:p-7 md:grid-cols-2 md:gap-10">
            <div className="order-2 md:order-1">
              <p className="aura-label-sm text-primary">Peer support, then professional care</p>
              <h2 className="mt-2 font-display text-[1.4rem] font-semibold leading-tight tracking-tight text-foreground sm:text-[1.6rem]">
                Sometimes a circle is enough. Sometimes you need more.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                AuraCircles are for everyday pressure and being heard by people who understand.
                Specialist sessions are for when you want a trained professional — a different
                kind of help, offered by a different kind of person.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Specialist booking is part of AuraPlus. Profiles are only bookable once credentials
                are verified; until then they are clearly labelled as demonstration profiles.
              </p>
            </div>
            <div className="order-1 overflow-hidden rounded-card border-[5px] border-card shadow-card md:order-2">
              <Image
                src="/images/hero-circle.jpg"
                alt="Illustration of young people sitting together and listening to one another"
                width={1280}
                height={1024}
                loading="lazy"
                /* Cropped tighter than the home hero so it reads as a different
                   moment rather than a repeat of the same panel. */
                sizes="(min-width: 768px) 24rem, 90vw"
                className="aspect-[4/3] w-full object-cover object-[60%_45%]"
              />
            </div>
          </div>
        </Reveal>
      </section>

      <section className="aura-section pb-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="aura-label-sm">Demonstration directory</p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-foreground">
              Meet the professionals
            </h2>
          </div>
          <p className="text-xs text-muted-foreground">
            {specialists.length} {specialists.length === 1 ? "profile" : "profiles"}
            {loadError ? " · couldn't reach the API" : ""}
          </p>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {specialists.map((s) => (
            <Card key={s.id} className="flex flex-col" interactive>
              <div className="flex items-center gap-3">
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-lavender-soft font-display font-semibold text-accent-foreground">
                  {s.displayName.slice(0, 1)}
                </span>
                <div className="min-w-0">
                  <h3 className="truncate font-display text-base font-semibold text-foreground">
                    {s.displayName}
                  </h3>
                  <p className="truncate text-xs text-muted-foreground">{s.headline}</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {s.isDemo ? (
                  <Badge tone="warning">Demonstration profile</Badge>
                ) : s.status === "verified" ? (
                  <Badge tone="success">Credentials verified</Badge>
                ) : (
                  <Badge tone="neutral">Verification pending</Badge>
                )}
              </div>

              <div className="mt-4 space-y-2 text-xs text-muted-foreground">
                <p className="flex items-start gap-1.5">
                  <GraduationCap className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  {s.expertise.join(" · ")}
                </p>
                <p className="flex items-start gap-1.5">
                  <Languages className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  {s.languages.join(", ")}
                </p>
                <p className="flex items-start gap-1.5">
                  <CalendarClock className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  {s.nextAvailableAt
                    ? `Next opening ${new Date(s.nextAvailableAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
                    : "No published availability"}
                </p>
              </div>

              <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-4">
                <span className="text-xs font-medium text-muted-foreground">
                  {s.sessionFeeInr !== null
                    ? `₹${s.sessionFeeInr.toLocaleString("en-IN")} / session`
                    : "Fee not published"}
                </span>
                <Button asChild variant="secondary" size="xs">
                  <Link href={`/specialists/${s.id}`}>View profile</Link>
                </Button>
              </div>
            </Card>
          ))}
        </div>

        {specialists.length === 0 && !loadError && (
          <div className="mt-6">
            <EmptyState
              icon={<Users className="size-8" />}
              title="No profiles published yet"
              description="Specialist profiles will appear here as credential verification completes."
            />
          </div>
        )}

        <div className="mt-12 grid gap-5 sm:grid-cols-3">
          {[
            {
              title: "Credential review",
              text: "Qualifications and registration are checked before a profile can be marked verified.",
            },
            {
              title: "Open availability",
              text: "Specialists publish their own times. Updated availability appears here immediately.",
            },
            {
              title: "Clear scope",
              text: "Specialist sessions are professional support, not an emergency service or diagnosis.",
            },
          ].map((item) => (
            <Card key={item.title} className="p-5">
              <h3 className="font-display text-sm font-semibold text-foreground">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="relative overflow-hidden pb-20">
        <AuraBlob className="-left-24 top-0 size-[24rem] bg-lavender opacity-40" />
        <div className="aura-section relative">
          <div className="relative overflow-hidden rounded-hero bg-aura-ink p-8 text-ink-foreground sm:p-12">
            <div aria-hidden className="aura-blob -right-16 -top-20 size-72 bg-sky opacity-30" />
            <div className="relative max-w-xl">
              <h2 className="font-display text-2xl font-semibold sm:text-3xl">
                Are you a wellbeing professional?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-foreground/70">
                We are opening a careful onboarding process for counsellors, psychologists and
                clinical social workers. Credential verification is required before any profile is
                live.
              </p>
              <Button asChild className="mt-6">
                <Link href="/contact?topic=specialist_onboarding">Register your interest</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
