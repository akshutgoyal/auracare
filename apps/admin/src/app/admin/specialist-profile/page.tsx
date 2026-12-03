"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, Field, Input, Skeleton, Textarea, formatDateTime } from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Plus, ShieldCheck, Trash } from "lucide-react";

export default function SpecialistProfilePage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [error, setError] = React.useState<string | null>(null);
  const [slotStart, setSlotStart] = React.useState("");

  const profile = useQuery({
    queryKey: ["my-specialist-profile"],
    queryFn: () => api.mySpecialistProfile(token!),
    enabled: Boolean(token),
  });

  const addSlot = useMutation({
    mutationFn: () => {
      const start = new Date(slotStart);
      return api.addAvailability(token!, {
        startsAt: start.toISOString(),
        endsAt: new Date(start.getTime() + 45 * 60_000).toISOString(),
        mode: "video",
      });
    },
    onSuccess: () => {
      setSlotStart("");
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["my-specialist-profile"] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Could not add slot"),
  });

  const p = profile.data?.data;

  if (profile.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!p) {
    return (
      <Card>
        <p className="text-sm font-medium text-foreground">No specialist profile linked</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Your account is not connected to a specialist record. Contact a Super Admin.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.7rem]">My profile</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your professional details and published availability. You cannot view other
          specialists&apos; records or unrelated member accounts.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-foreground">{p.displayName}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{p.headline}</p>
          </div>
          <div className="flex gap-2">
            <Badge tone={p.status === "verified" ? "success" : p.status === "demo" ? "warning" : "neutral"}>
              {p.status}
            </Badge>
            {p.isDemo && <Badge tone="warning">Demonstration profile</Badge>}
          </div>
        </div>

        {p.isDemo && (
          <div className="mt-4 rounded-md border border-border bg-secondary/500 p-3 text-xs leading-relaxed text-muted-foreground">
            This is a demonstration profile. It is not verified, cannot be booked, and must be
            replaced with a credential-verified professional record before sessions open.
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">Expertise</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {p.expertise.map((e) => (
                <Badge key={e} tone="neutral">
                  {e}
                </Badge>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">Languages</p>
            <p className="mt-2 text-sm text-muted-foreground/80">{p.languages.join(", ")}</p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
          <div>
            <p className="text-[11px] text-muted-foreground">Experience</p>
            <p className="text-sm text-foreground">
              {p.yearsExperience !== null ? `${p.yearsExperience} years` : "Not set"}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Session fee</p>
            <p className="text-sm text-foreground">
              {p.sessionFeeInr !== null ? `₹${p.sessionFeeInr.toLocaleString("en-IN")}` : "Not set"}
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <h2 className="font-display text-base font-semibold text-foreground">Availability</h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Published slots appear in the public directory immediately.
        </p>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="slot" className="aura-label">
              New slot start
            </label>
            <input
              id="slot"
              type="datetime-local"
              value={slotStart}
              onChange={(e) => setSlotStart(e.target.value)}
              className="aura-input"
            />
          </div>
          <Button disabled={!slotStart} loading={addSlot.isPending} onClick={() => addSlot.mutate()}>
            <Plus className="h-4 w-4" />
            Publish 45-min slot
          </Button>
        </div>

        <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {p.availability.map((a) => (
            <div
              key={a.id}
              className={`rounded-md border px-3 py-2 text-xs ${
                a.isBooked
                  ? "border-border bg-lavender-soft text-lavender-800"
                  : "border-border bg-card text-muted-foreground"
              }`}
            >
              <p className="font-medium">{formatDateTime(a.startsAt)}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {a.mode} · {a.isBooked ? "booked" : "open"}
              </p>
            </div>
          ))}
          {p.availability.length === 0 && (
            <p className="text-xs text-muted-foreground">No availability published yet.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
