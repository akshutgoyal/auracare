"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Alert, Badge, Button, Card, formatDateTime } from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { AuthShell } from "@/components/auth-shell";
import { CalendarClock, ShieldCheck, Lock } from "lucide-react";

/**
 * The guardian's view of their child's sessions.
 *
 * Deliberately metadata only. The page states what it cannot show — conversations
 * and journals — rather than leaving a guardian to assume they are seeing
 * everything. A parent who believes they have full visibility but does not is worse
 * off than one who understands the boundary.
 */
const STATUS_LABEL: Record<string, string> = {
  requested: "Requested",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled_by_user: "Cancelled by member",
  cancelled_by_specialist: "Cancelled by specialist",
  no_show: "Did not attend",
};

function GuardianInner() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";

  const [state, setState] = React.useState<"loading" | "ready" | "failed">("loading");
  const [message, setMessage] = React.useState("");
  const [data, setData] = React.useState<Awaited<
    ReturnType<typeof api.guardianSessions>
  >["data"] | null>(null);

  const started = React.useRef(false);

  React.useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!token) {
      setState("failed");
      setMessage("This link is missing its access token.");
      return;
    }
    api
      .guardianSessions(token)
      .then((res) => {
        setData(res.data);
        setState("ready");
      })
      .catch((err) => {
        setState("failed");
        setMessage(
          err instanceof ApiClientError
            ? err.message
            : "We couldn't open this guardian link. It may have expired.",
        );
      });
  }, [token]);

  if (state === "loading") {
    return (
      <div className="space-y-3" aria-live="polite">
        <div className="h-16 animate-pulse rounded-md bg-lavender-soft" />
        <p className="text-sm text-muted-foreground">Opening session updates…</p>
      </div>
    );
  }

  if (state === "failed") {
    return (
      <div className="space-y-4">
        <Alert tone="error">{message}</Alert>
        <Link href="/contact">
          <Button variant="secondary" className="w-full">
            Contact us
          </Button>
        </Link>
      </div>
    );
  }

  if (!data) return null;

  const upcoming = data.sessions.filter((s) => ["requested", "confirmed"].includes(s.status));
  const past = data.sessions.filter((s) => !["requested", "confirmed"].includes(s.status));

  return (
    <div className="space-y-5" aria-live="polite">
      <div className="rounded-md border border-border bg-card px-4 py-4">
        <p className="text-sm text-foreground">
          Sessions for <strong>{data.memberName}</strong>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Consent {data.consentRecorded ? "recorded" : "still pending"} ·{" "}
          {data.sessions.length} session{data.sessions.length === 1 ? "" : "s"}
        </p>
      </div>

      {/* The boundary, stated before the list rather than after it. */}
      <div className="flex items-start gap-2.5 rounded-md border border-sky-strong/25 bg-sky-soft/60 px-4 py-3">
        <Lock className="mt-0.5 size-4 shrink-0 text-sky-strong" />
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{data.disclosure}</p>
      </div>

      <div className="space-y-3">
        <h2 className="font-display text-sm font-semibold text-foreground">Upcoming</h2>
        {upcoming.length === 0 && (
          <p className="text-sm text-muted-foreground">No upcoming sessions.</p>
        )}
        {upcoming.map((s) => (
          <div key={s.id} className="rounded-md border border-border bg-card px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={s.status === "confirmed" ? "success" : "warning"}>
                {STATUS_LABEL[s.status] ?? s.status}
              </Badge>
              {s.hasConversation && <Badge tone="neutral">Conversation open</Badge>}
              {s.isFreeSession && <Badge tone="sky">Free session</Badge>}
            </div>
            <p className="mt-1.5 text-sm font-medium text-foreground">{s.specialistName}</p>
            <p className="text-xs text-muted-foreground">{formatDateTime(s.startsAt)}</p>
          </div>
        ))}
      </div>

      {past.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-sm font-semibold text-foreground">Previous</h2>
          {past.map((s) => (
            <div key={s.id} className="rounded-md border border-border bg-secondary/30 px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="neutral">{STATUS_LABEL[s.status] ?? s.status}</Badge>
              </div>
              <p className="mt-1.5 text-sm font-medium text-foreground">{s.specialistName}</p>
              <p className="text-xs text-muted-foreground">{formatDateTime(s.startsAt)}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-start gap-2.5 rounded-md border border-border bg-secondary/40 px-4 py-3">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-secondary-foreground" />
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">
          Worried about something you see here, or something you do not?{" "}
          <Link href="/contact" className="text-primary underline-offset-2 hover:underline">
            Contact our safeguarding team
          </Link>{" "}
          and we will act on it.
        </p>
      </div>
    </div>
  );
}

export default function GuardianPage() {
  return (
    <AuthShell
      title="Session updates"
      subtitle="Read-only visibility of the specialist sessions booked for your child."
      footer={
        <Link href="/safety" className="font-medium text-accent-foreground hover:underline">
          How AuraCare keeps young people safe
        </Link>
      }
    >
      <Suspense fallback={<div className="h-40 animate-pulse rounded-md bg-lavender-soft" />}>
        <GuardianInner />
      </Suspense>
    </AuthShell>
  );
}
