import type { Metadata } from "next";
import Link from "next/link";
import { Button, Badge } from "@auracare/ui";
import { api } from "@/lib/api";
import { CalendarClock, GraduationCap, Languages, ShieldAlert } from "lucide-react";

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
      <section className="aura-grain">
        <div className="aura-section py-16 lg:py-20">
          <p className="aura-eyebrow">Specialist support</p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-semibold leading-tight tracking-tight text-plum sm:text-5xl">
            Professional care, clearly labelled.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-ink/80">
            AuraCare will connect members to credential-verified specialists. We would rather open
            this slowly than represent sample profiles as real professionals.
          </p>
        </div>
      </section>

      <section className="aura-section pb-6">
        <div className="flex items-start gap-3 rounded-3xl border border-warning/25 bg-warning/5 p-5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
          <div>
            <p className="text-sm font-semibold text-plum">
              {bookingsEnabled ? "Booking is available" : "Appointments are not open yet"}
            </p>
            <p className="mt-1 text-sm leading-6 text-ink/75">{bookingNotice}</p>
          </div>
        </div>
      </section>

      <section className="aura-section pb-16">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold text-plum">Directory</h2>
          <p className="text-xs text-muted">
            {specialists.length} {specialists.length === 1 ? "profile" : "profiles"}
            {loadError ? " · couldn't reach the API" : ""}
          </p>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {specialists.map((s) => (
            <article
              key={s.id}
              className="flex flex-col rounded-3xl border border-lavender-100 bg-white p-6 shadow-soft transition-shadow hover:shadow-lift"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-lavender-100 font-semibold text-lavender-700">
                    {s.displayName.slice(0, 1)}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-plum">{s.displayName}</h3>
                    <p className="text-xs text-muted">{s.headline}</p>
                  </div>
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

              <div className="mt-4 space-y-2 text-xs text-muted">
                <p className="flex items-center gap-1.5">
                  <GraduationCap className="h-3.5 w-3.5 text-lavender-500" />
                  {s.expertise.join(" · ")}
                </p>
                <p className="flex items-center gap-1.5">
                  <Languages className="h-3.5 w-3.5 text-lavender-500" />
                  {s.languages.join(", ")}
                </p>
                <p className="flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5 text-lavender-500" />
                  {s.nextAvailableAt
                    ? `Next opening ${new Date(s.nextAvailableAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
                    : "No published availability"}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-lavender-100 pt-4">
                <span className="text-xs text-muted">
                  {s.sessionFeeInr !== null
                    ? `₹${s.sessionFeeInr.toLocaleString("en-IN")} / session`
                    : "Fee not published"}
                </span>
                <Link href={`/specialists/${s.id}`}>
                  <Button variant="secondary" size="sm">
                    View profile
                  </Button>
                </Link>
              </div>
            </article>
          ))}
        </div>

        {specialists.length === 0 && !loadError && (
          <div className="mt-6 rounded-3xl border border-dashed border-lavender-200 bg-lilac/40 px-6 py-14 text-center">
            <p className="text-sm font-medium text-plum">No profiles published yet</p>
            <p className="mt-2 text-sm text-muted">
              Specialist profiles will appear here as verification completes.
            </p>
          </div>
        )}

        <div className="mt-12 grid gap-5 rounded-3xl border border-lavender-100 bg-white p-8 shadow-soft sm:grid-cols-3">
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
            <div key={item.title}>
              <h3 className="text-sm font-semibold text-plum">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-6 text-muted">{item.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-3xl bg-plum p-8 text-white">
          <h2 className="font-display text-2xl font-semibold">Are you a wellbeing professional?</h2>
          <p className="mt-2 max-w-xl text-sm leading-7 text-white/70">
            We are opening a careful onboarding process for counsellors, psychologists and clinical
            social workers. Credential verification is required before any profile is live.
          </p>
          <Link href="/contact?topic=specialist_onboarding" className="mt-6 inline-block">
            <Button className="bg-white text-plum hover:bg-white/90">Register your interest</Button>
          </Link>
        </div>
      </section>
    </>
  );
}
