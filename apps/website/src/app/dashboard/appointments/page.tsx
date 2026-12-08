"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
  STATUS_LABEL,
  formatDateTime,
} from "@auracare/ui";
import { CalendarClock, ExternalLink, MessageCircle } from "lucide-react";
import { api, ApiClientError, type AppointmentSummary } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { GuardianAccessCard } from "./guardian-access";

/**
 * The member's sessions.
 *
 * Two things here did not exist anywhere before: joining a session, and starting
 * a conversation with the specialist. Both are nullable states rather than
 * assumed — a confirmed booking can have no link yet, and no thread until one
 * side opens it.
 */
function useSessionGuard() {
  const router = useRouter();
  const { user, token, loading } = useAuth();
  React.useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);
  return { user, token, loading };
}

const STATUS_TONE: Record<string, "neutral" | "success" | "warning" | "danger" | "sky"> = {
  requested: "warning",
  confirmed: "success",
  completed: "neutral",
  cancelled_by_user: "danger",
  cancelled_by_specialist: "danger",
};

function Row({ appointment, onOpenThread, opening }: {
  appointment: AppointmentSummary;
  onOpenThread: (a: AppointmentSummary) => void;
  opening: boolean;
}) {
  const canChat = ["confirmed", "completed"].includes(appointment.status);

  return (
    <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={STATUS_TONE[appointment.status] ?? "neutral"}>
            {STATUS_LABEL[appointment.status] ?? appointment.status}
          </Badge>
          <span className="text-[11px] text-muted-foreground">{appointment.mode}</span>
          {appointment.feeInr !== null && (
            <span className="text-[11px] text-muted-foreground">₹{appointment.feeInr}</span>
          )}
        </div>
        <p className="mt-1.5 text-sm font-medium text-foreground">{appointment.specialistName}</p>
        <p className="text-xs text-muted-foreground">{formatDateTime(appointment.startsAt)}</p>
        {appointment.notes && (
          <p className="mt-1 line-clamp-2 text-xs italic text-muted-foreground">
            &ldquo;{appointment.notes}&rdquo;
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {/*
          The join button only appears once a link exists. Showing it earlier and
          disabling it would imply the session is broken rather than not yet set up.
        */}
        {appointment.meetingUrl && ["confirmed", "completed"].includes(appointment.status) && (
          <Button asChild size="sm">
            <a href={appointment.meetingUrl} target="_blank" rel="noopener noreferrer">
              Join session
              <ExternalLink className="size-3.5" />
            </a>
          </Button>
        )}

        {canChat && (
          <Button
            size="sm"
            variant={appointment.threadId ? "secondary" : "secondary"}
            onClick={() => onOpenThread(appointment)}
            loading={opening}
          >
            <MessageCircle className="size-3.5" />
            {appointment.threadId ? "Open messages" : "Message"}
          </Button>
        )}
      </div>
    </div>
  );
}

export default function AppointmentsPage() {
  const { token, loading } = useSessionGuard();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = React.useState<string | null>(null);
  const [openingId, setOpeningId] = React.useState<string | null>(null);

  const appointments = useQuery({
    queryKey: ["appointments"],
    queryFn: () => api.appointments(token!),
    enabled: Boolean(token),
  });

  const openThread = useMutation({
    mutationFn: (appointmentId: string) => api.openThread(token!, appointmentId),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ["appointments"] });
      router.push(`/dashboard/messages/${res.data.id}`);
    },
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "Could not open messages."),
    onSettled: () => setOpeningId(null),
  });

  if (loading || appointments.isLoading) {
    return (
      <div className="aura-section py-10">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="mt-6 h-40 w-full" />
      </div>
    );
  }

  const items = appointments.data?.data ?? [];
  const upcoming = items.filter((a) => ["requested", "confirmed"].includes(a.status));
  const past = items.filter((a) => !["requested", "confirmed"].includes(a.status));

  return (
    <div className="aura-section py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            Your sessions
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Specialist sessions and the conversations around them.
          </p>
        </div>
        <Link href="/specialists" className="aura-link text-sm">
          Find a specialist
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      <Card className="mt-6 !p-0">
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-display text-base font-semibold text-foreground">Upcoming</h2>
        </div>
        <div className="divide-y divide-border">
          {upcoming.map((a) => (
            <Row
              key={a.id}
              appointment={a}
              opening={openingId === a.id}
              onOpenThread={(appt) => {
                setError(null);
                setOpeningId(appt.id);
                openThread.mutate(appt.id);
              }}
            />
          ))}
          {upcoming.length === 0 && (
            <div className="px-5 py-12 text-center">
              <CalendarClock className="mx-auto size-7 text-lavender-400" />
              <p className="mt-2 text-sm font-medium text-foreground">No upcoming sessions</p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                Specialist booking is part of AuraPlus. Once a specialist confirms your request,
                their session link and messages appear here.
              </p>
            </div>
          )}
        </div>
      </Card>

      {past.length > 0 && (
        <Card className="mt-5 !p-0">
          <div className="border-b border-border px-5 py-4">
            <h2 className="font-display text-base font-semibold text-foreground">Past</h2>
          </div>
          <div className="divide-y divide-border">
            {past.map((a) => (
              <Row
                key={a.id}
                appointment={a}
                opening={openingId === a.id}
                onOpenThread={(appt) => {
                  setError(null);
                  setOpeningId(appt.id);
                  openThread.mutate(appt.id);
                }}
              />
            ))}
          </div>
        </Card>
      )}

      <GuardianAccessCard />

      {items.length === 0 && (
        <div className="mt-6">
          <EmptyState
            title="No sessions yet"
            description="When you book with a specialist, everything about the session lives here."
          />
        </div>
      )}
    </div>
  );
}
