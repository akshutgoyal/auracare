import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@auracare/ui";
import { api } from "@/lib/api";
import { BookingPanel } from "./booking-panel";
import { ArrowLeft, CalendarClock, GraduationCap, Languages, ShieldAlert } from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const res = await api.specialist(id);
    return { title: res.data.displayName };
  } catch {
    return { title: "Specialist profile" };
  }
}

export default async function SpecialistDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let specialist: Awaited<ReturnType<typeof api.specialist>>["data"];
  try {
    const res = await api.specialist(id);
    specialist = res.data;
  } catch {
    notFound();
  }

  return (
    <div className="aura-section py-14">
      <Link href="/specialists" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />
        All specialists
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-lavender-soft font-display text-xl font-semibold text-accent-foreground">
              {specialist.displayName.slice(0, 1)}
            </span>
            <div>
              <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
                {specialist.displayName}
              </h1>
              <p className="text-sm text-muted-foreground">{specialist.headline}</p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {specialist.isDemo ? (
              <Badge tone="warning">Demonstration profile — not bookable</Badge>
            ) : specialist.status === "verified" ? (
              <Badge tone="success">Credentials verified</Badge>
            ) : (
              <Badge tone="neutral">Verification pending</Badge>
            )}
          </div>

          <div className="mt-8 rounded-card border border-border bg-card p-7 shadow-soft">
            <h2 className="font-display text-xl font-semibold text-foreground">About</h2>
            <p className="mt-3 text-[15px] leading-7 text-muted-foreground/80">{specialist.bio}</p>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">Expertise</p>
                <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground/80">
                  {specialist.expertise.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">Languages</p>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground/80">
                  <Languages className="h-3.5 w-3.5 text-primary" />
                  {specialist.languages.join(", ")}
                </p>
                {specialist.yearsExperience !== null && (
                  <p className="mt-2 text-sm text-muted-foreground/80">{specialist.yearsExperience} years of experience</p>
                )}
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-card border border-border bg-card p-7 shadow-soft">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-foreground">
              <GraduationCap className="h-5 w-5 text-primary" />
              Qualifications
            </h2>
            <ul className="mt-4 space-y-3">
              {specialist.qualifications.map((q) => (
                <li key={q.id} className="rounded-md border border-border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-foreground">{q.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {q.institution}
                        {q.year ? ` · ${q.year}` : ""}
                      </p>
                    </div>
                    <Badge
                      tone={q.verificationStatus === "verified" ? "success" : q.verificationStatus === "rejected" ? "danger" : "neutral"}
                    >
                      {q.verificationStatus === "verified"
                        ? "Verified"
                        : q.verificationStatus === "rejected"
                          ? "Rejected"
                          : "Pending review"}
                    </Badge>
                  </div>
                </li>
              ))}
              {specialist.qualifications.length === 0 && (
                <li className="text-sm text-muted-foreground">No qualifications published.</li>
              )}
            </ul>
          </div>
        </div>

        <aside className="space-y-5">
          <div className="rounded-card border border-border bg-secondary/50 p-5">
            <ShieldAlert className="h-5 w-5 text-secondary-foreground" />
            <p className="mt-3 text-sm font-semibold text-foreground">Booking status</p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground/75">{specialist.bookingNotice}</p>
          </div>

          <div className="rounded-card border border-border bg-card p-6 shadow-soft">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <CalendarClock className="h-4 w-4 text-primary" />
              Availability
            </h2>
            {/*
              When booking is open the BookingPanel below owns slot selection, so the
              list here would duplicate it. It is only shown as information when the
              member cannot book yet.
            */}
            {!specialist.bookingsEnabled && (
              <ul className="mt-4 space-y-2">
                {specialist.availability.map((slot) => (
                  <li
                    key={slot.id}
                    className="flex items-center justify-between rounded-md bg-lavender-soft/60 px-4 py-2.5 text-sm"
                  >
                    <span className="text-muted-foreground/80">
                      {new Date(slot.startsAt).toLocaleString("en-IN", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </span>
                    <span className="text-xs text-muted-foreground">{slot.mode}</span>
                  </li>
                ))}
                {specialist.availability.length === 0 && (
                  <li className="text-sm text-muted-foreground">
                    No published availability right now.
                  </li>
                )}
              </ul>
            )}

            <div className="mt-5 border-t border-border pt-4">
              <p className="text-xs text-muted-foreground">Session fee</p>
              <p className="text-lg font-semibold text-foreground">
                {specialist.sessionFeeInr !== null
                  ? `₹${specialist.sessionFeeInr.toLocaleString("en-IN")}`
                  : "Not published"}
              </p>
            </div>

            <div className="mt-5">
              <BookingPanel
                specialistId={specialist.id}
                specialistName={specialist.displayName}
                feeInr={specialist.sessionFeeInr}
                isDemo={specialist.isDemo}
                bookingsEnabled={specialist.bookingsEnabled}
                availability={specialist.availability}
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
