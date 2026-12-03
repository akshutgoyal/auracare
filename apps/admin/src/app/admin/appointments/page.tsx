"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, STATUS_LABEL, Skeleton, formatDateTime } from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CalendarClock, CheckCircle2, Plus } from "lucide-react";

const STATUS_TONE: Record<string, "warning" | "success" | "neutral" | "danger"> = {
  requested: "warning",
  confirmed: "success",
  completed: "neutral",
  cancelled_by_user: "danger",
  cancelled_by_specialist: "danger",
  no_show: "danger",
};

export default function AppointmentsPage() {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();
  const isSpecialist = user?.role === "specialist";
  const [error, setError] = React.useState<string | null>(null);
  const [slotStart, setSlotStart] = React.useState("");
  const [slotDuration, setSlotDuration] = React.useState("45");

  const appointments = useQuery({
    queryKey: ["admin-appointments", isSpecialist],
    queryFn: () => api.specialistAppointments(token!),
    enabled: Boolean(token),
  });

  const profile = useQuery({
    queryKey: ["my-specialist-profile"],
    queryFn: () => api.mySpecialistProfile(token!),
    enabled: Boolean(token && isSpecialist),
  });

  const confirm = useMutation({
    mutationFn: (id: string) => api.confirmAppointment(token!, id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin-appointments"] }),
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Failed"),
  });

  const complete = useMutation({
    mutationFn: (id: string) => api.completeAppointment(token!, id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin-appointments"] }),
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Failed"),
  });

  const addSlot = useMutation({
    mutationFn: () => {
      const start = new Date(slotStart);
      const end = new Date(start.getTime() + Number(slotDuration) * 60_000);
      return api.addAvailability(token!, {
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
        mode: "video",
      });
    },
    onSuccess: () => {
      setSlotStart("");
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["my-specialist-profile"] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Failed"),
  });

  const items = appointments.data?.data ?? [];
  const upcoming = items.filter((a) => ["requested", "confirmed"].includes(a.status));
  const past = items.filter((a) => !["requested", "confirmed"].includes(a.status));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.7rem]">Appointments</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isSpecialist
            ? "Your own schedule only. You cannot view other specialists' appointments."
            : "Specialist session records across the platform."}
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {isSpecialist && (
        <Card>
          <h2 className="font-display text-base font-semibold text-foreground">Publish availability</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            New slots appear in the public specialist directory immediately.
          </p>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="slot" className="aura-label">
                Start time
              </label>
              <input
                id="slot"
                type="datetime-local"
                value={slotStart}
                onChange={(e) => setSlotStart(e.target.value)}
                className="aura-input"
              />
            </div>
            <div>
              <label htmlFor="dur" className="aura-label">
                Duration
              </label>
              <select
                id="dur"
                value={slotDuration}
                onChange={(e) => setSlotDuration(e.target.value)}
                className="aura-input"
              >
                <option value="30">30 minutes</option>
                <option value="45">45 minutes</option>
                <option value="60">60 minutes</option>
              </select>
            </div>
            <Button disabled={!slotStart} loading={addSlot.isPending} onClick={() => addSlot.mutate()}>
              <Plus className="h-4 w-4" />
              Add slot
            </Button>
          </div>

          {profile.data && (
            <div className="mt-5 border-t border-border pt-4">
              <p className="text-xs font-medium text-foreground">Current availability</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {profile.data.data.availability.slice(0, 12).map((a) => (
                  <span
                    key={a.id}
                    className={`rounded-full px-3 py-1 text-[11px] ${
                      a.isBooked ? "bg-lavender-soft text-lavender-800" : "bg-aura-soft text-muted-foreground"
                    }`}
                  >
                    {formatDateTime(a.startsAt)}
                    {a.isBooked ? " · booked" : ""}
                  </span>
                ))}
                {profile.data.data.availability.length === 0 && (
                  <p className="text-xs text-muted-foreground">No slots published yet.</p>
                )}
              </div>
            </div>
          )}
        </Card>
      )}

      <Card className="!p-0">
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-display text-base font-semibold text-foreground">Upcoming</h2>
        </div>
        <div className="divide-y divide-border">
          {appointments.isLoading &&
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="p-4">
                <Skeleton className="h-10 w-full" />
              </div>
            ))}

          {upcoming.map((a) => (
            <div key={a.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone={STATUS_TONE[a.status] ?? "neutral"}>{STATUS_LABEL[a.status] ?? a.status}</Badge>
                  <span className="text-[11px] text-muted-foreground">{a.mode}</span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-foreground">
                  {isSpecialist ? a.userName : a.specialistName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(a.startsAt)} · {a.feeInr !== null ? `₹${a.feeInr}` : "Fee not set"} · payment{" "}
                  {a.paymentStatus}
                </p>
                {a.notes && <p className="mt-1 text-xs italic text-muted-foreground">“{a.notes}”</p>}
              </div>

              {isSpecialist && a.status === "requested" && (
                <Button size="sm" loading={confirm.isPending} onClick={() => confirm.mutate(a.id)}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Confirm
                </Button>
              )}
              {isSpecialist && a.status === "confirmed" && (
                <Button variant="secondary" size="sm" loading={complete.isPending} onClick={() => complete.mutate(a.id)}>
                  Mark complete
                </Button>
              )}
            </div>
          ))}

          {upcoming.length === 0 && !appointments.isLoading && (
            <div className="px-5 py-12 text-center">
              <CalendarClock className="mx-auto h-7 w-7 text-lavender-400" />
              <p className="mt-2 text-sm font-medium text-foreground">No upcoming appointments</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Specialists see bookings here once members request sessions.
              </p>
            </div>
          )}
        </div>
      </Card>

      {past.length > 0 && (
        <Card className="!p-0">
          <div className="border-b border-border px-5 py-4">
            <h2 className="font-display text-base font-semibold text-foreground">History</h2>
          </div>
          <div className="divide-y divide-border">
            {past.map((a) => (
              <div key={a.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="text-sm text-foreground">{isSpecialist ? a.userName : a.specialistName}</p>
                  <p className="text-[11px] text-muted-foreground">{formatDateTime(a.startsAt)}</p>
                </div>
                <Badge tone={STATUS_TONE[a.status] ?? "neutral"}>{STATUS_LABEL[a.status] ?? a.status}</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
