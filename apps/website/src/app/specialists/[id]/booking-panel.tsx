"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Alert, Badge, Button } from "@auracare/ui";
import { CalendarClock, Check } from "lucide-react";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/**
 * Booking control for a specialist profile.
 *
 * Kept as its own client component because the profile page is server-rendered:
 * it needs the session token, per-slot selection and mutation state, none of which
 * belong in a server component.
 *
 * The button is only enabled when booking is genuinely possible, and each disabled
 * reason is stated rather than left to a greyed-out control — "not signed in" and
 * "membership required" are different problems with different fixes.
 */
export function BookingPanel({
  specialistId,
  specialistName,
  feeInr,
  isDemo,
  bookingsEnabled,
  availability,
}: {
  specialistId: string;
  specialistName: string;
  feeInr: number | null;
  isDemo: boolean;
  bookingsEnabled: boolean;
  availability: { id: string; startsAt: string; endsAt: string; isBooked: boolean; mode: string }[];
}) {
  const router = useRouter();
  const { user, token, loading } = useAuth();
  const [selected, setSelected] = React.useState<string | null>(null);
  const [notes, setNotes] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [booked, setBooked] = React.useState(false);

  /*
   * The profile page is server-rendered and its API call carries no token, so the
   * free allowance has to be fetched here with the member's own session. Without
   * this the panel showed the list fee to someone whose session would be free.
   */
  const allowance = useQuery({
    queryKey: ["free-allowance", specialistId],
    queryFn: () => api.specialist(specialistId, token),
    enabled: Boolean(token),
    staleTime: 30_000,
  });
  const freeSessionsRemaining = allowance.data?.data.freeSessionsRemaining ?? 0;

  const book = useMutation({
    mutationFn: () =>
      api.bookAppointment(token!, {
        specialistId,
        availabilityId: selected!,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      }),
    onSuccess: () => {
      setError(null);
      setBooked(true);
      // Give the confirmation a beat to register before navigating.
      setTimeout(() => router.push("/dashboard/appointments"), 1200);
    },
    onError: (err) => {
      if (err instanceof ApiClientError) {
        setError(err.message);
        // A taken slot invalidates what is on screen; refresh to show reality.
        if (err.code === "CONFLICT") router.refresh();
      } else {
        setError("That booking did not go through. Please try again.");
      }
    },
  });

  const openSlots = availability.filter((s) => !s.isBooked);

  if (booked) {
    return (
      <div className="rounded-card border border-sky-strong/25 bg-sky-soft/60 p-5">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-full bg-aura-primary text-primary-foreground">
            <Check className="size-4" strokeWidth={3} />
          </span>
          <p className="text-sm font-semibold text-foreground">Request sent</p>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {specialistName} will confirm shortly. Taking you to your sessions…
        </p>
      </div>
    );
  }

  // Not signed in yet: bookmarks the intent rather than dead-ending the page.
  if (!loading && !user) {
    return (
      <div className="space-y-3">
        <Button asChild className="w-full" size="lg">
          <Link href="/signup">Create an account to book</Link>
        </Button>
        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          Already have an account?{" "}
          <Link href="/login" className="text-primary underline-offset-2 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    );
  }

  if (isDemo) {
    return (
      <div className="rounded-md border border-border bg-secondary/50 px-4 py-3 text-sm text-muted-foreground">
        This is a demonstration profile. Real bookings open once a professional completes
        credential verification.
      </div>
    );
  }

  if (!bookingsEnabled || openSlots.length === 0) {
    return (
      <div className="rounded-md border border-border bg-secondary/50 px-4 py-3 text-sm text-muted-foreground">
        No open times right now. {specialistName} publishes availability from their profile, so check
        back shortly.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/*
        Pricing lives here rather than in the server-rendered aside: only this
        component knows the member's remaining allowance, and a list price shown
        next to "this one is free" reads as a contradiction.
      */}
      <div className="border-t border-border pt-4">
        <p className="text-xs text-muted-foreground">Session fee</p>
        {freeSessionsRemaining > 0 ? (
          <p className="text-lg font-semibold text-foreground">
            Free
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              then{" "}
              {feeInr !== null ? `₹${feeInr.toLocaleString("en-IN")}` : "fee not published"}
            </span>
          </p>
        ) : (
          <p className="text-lg font-semibold text-foreground">
            {feeInr !== null ? `₹${feeInr.toLocaleString("en-IN")}` : "Not published"}
          </p>
        )}
      </div>

      <div>
        <p className="aura-label-sm">Choose a time</p>
        <div className="mt-2 space-y-1.5">
          {openSlots.map((slot) => {
            const active = selected === slot.id;
            return (
              <button
                key={slot.id}
                type="button"
                onClick={() => setSelected(active ? null : slot.id)}
                aria-pressed={active}
                className={`flex w-full items-center justify-between rounded-md border px-4 py-2.5 text-left text-sm transition-colors ${
                  active
                    ? "border-primary/50 bg-lavender-soft/80"
                    : "border-border bg-card hover:bg-lavender-soft/40"
                }`}
              >
                <span className="flex items-center gap-2">
                  {active && <Check className="size-3.5 text-primary" strokeWidth={3} />}
                  <CalendarClock className="size-3.5 text-muted-foreground" />
                  {new Date(slot.startsAt).toLocaleString("en-IN", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
                <span className="text-[11px] text-muted-foreground">{slot.mode}</span>
              </button>
            );
          })}
        </div>
      </div>

      {selected && (
        <div>
          <label htmlFor="booking-notes" className="aura-label">
            Anything you want them to know? (optional)
          </label>
          <textarea
            id="booking-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="You can keep this brief — you will also be able to message them after booking."
            className="aura-input mt-2 resize-none"
          />
          <p className="mt-1 text-[11px] text-muted-foreground">{notes.length}/1000</p>
        </div>
      )}

      {error && <Alert tone="error">{error}</Alert>}

      <Button
        className="w-full"
        size="lg"
        disabled={!selected}
        loading={book.isPending}
        onClick={() => book.mutate()}
      >
        {selected
          ? freeSessionsRemaining > 0
            ? `Book free session · ${freeSessionsRemaining} left`
            : `Request session${feeInr !== null ? ` · ₹${feeInr.toLocaleString("en-IN")}` : ""}`
          : freeSessionsRemaining > 0
            ? "Select a time — this one is free"
            : "Select a time to continue"}
      </Button>

      <p className="text-center text-xs leading-5 text-muted-foreground">
        {freeSessionsRemaining > 0
          ? `Your first ${freeSessionsRemaining === 1 ? "session is" : `${freeSessionsRemaining} sessions are`} free — no membership needed. After that, sessions are included with AuraPlus.`
          : "Sessions are included with AuraPlus."}{" "}
        You can message {specialistName.split(" ").slice(-1)[0]} before and after, and cancel free
        of charge.
      </p>

      {user && user.ageBand && user.ageBand !== "adult" && (
        <Badge tone="neutral" className="mx-auto block w-fit">
          Your guardian may be able to see that you booked a session
        </Badge>
      )}
    </div>
  );
}
