"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, Skeleton, formatDateTime } from "@auracare/ui";
import { DashboardPage } from "@/components/dashboard-page";
import { api, apiRequest, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CalendarDays, Check, Sparkles, Users } from "lucide-react";

export default function WorkshopsPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const workshops = useQuery({
    queryKey: ["workshops"],
    queryFn: () => api.workshops(token!),
    enabled: Boolean(token),
  });

  const membership = useQuery({
    queryKey: ["membership"],
    queryFn: () => api.membership(token!),
    enabled: Boolean(token),
  });

  const isPlus = membership.data?.data.tier === "plus";

  const register = useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ success: true; data: { registered: boolean } }>(
        `/api/workshops/${id}/register`,
        { method: "POST", body: {}, token },
      ),
    onSuccess: () => {
      setMessage("Your place is reserved. It appears in your notifications too.");
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["workshops"] });
    },
    onError: (err) => {
      setMessage(null);
      setError(err instanceof ApiClientError ? err.message : "Could not join that workshop");
    },
  });

  const leave = useMutation({
    mutationFn: (id: string) =>
      apiRequest<unknown>(`/api/workshops/${id}/register`, { method: "DELETE", token }),
    onSuccess: () => {
      setMessage("You have left this workshop.");
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["workshops"] });
    },
    onError: (err) => {
      setMessage(null);
      setError(err instanceof ApiClientError ? err.message : "Could not leave that workshop");
    },
  });

  const items = workshops.data?.data ?? [];

  return (
    <DashboardPage
      title="Guided"
      emphasis="workshops"
      description="Small, hosted sessions on everyday wellbeing. Joining reserves a place — nothing is charged."
    >
      {message && (
        <div className="mb-5 rounded-md border border-sky-strong/25 bg-sky-soft/60 px-4 py-3 text-sm text-muted-foreground">
          {message}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="mb-5 rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {workshops.isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      )}

      {!workshops.isLoading && items.length === 0 && (
        <Card className="py-16 text-center">
          <CalendarDays className="mx-auto size-7 text-muted-foreground" aria-hidden />
          <p className="mt-3 text-sm font-semibold text-foreground">No workshops scheduled yet</p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
            Sessions are added by the AuraCare team. Check back soon, or explore a circle in the
            meantime.
          </p>
          <Button asChild variant="secondary" size="sm" className="mt-4">
            <Link href="/dashboard/circles">Browse circles</Link>
          </Button>
        </Card>
      )}

      <div className="space-y-3">
        {items.map((w) => {
          const full = w.attendeeCount >= w.capacity;
          const locked = w.plusOnly && !isPlus;

          return (
            <Card key={w.id}>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-base font-semibold text-foreground">
                      {w.title}
                    </h2>
                    {w.plusOnly && (
                      <Badge tone="lavender">
                        <Sparkles className="h-3 w-3" />
                        AuraPlus
                      </Badge>
                    )}
                    {w.isRegistered && <Badge tone="success">Joined</Badge>}
                    {full && !w.isRegistered && <Badge tone="warning">Full</Badge>}
                  </div>

                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {w.description}
                  </p>

                  <dl className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <CalendarDays className="size-3.5" aria-hidden />
                      <dt className="sr-only">Starts</dt>
                      <dd>{formatDateTime(w.startsAt)}</dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users className="size-3.5" aria-hidden />
                      <dt className="sr-only">Attending</dt>
                      <dd>
                        {w.attendeeCount} of {w.capacity} places taken
                      </dd>
                    </div>
                    <div>
                      <dt className="sr-only">Hosted by</dt>
                      <dd>Hosted by {w.hostName}</dd>
                    </div>
                  </dl>
                </div>

                <div className="shrink-0">
                  {w.isRegistered ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={leave.isPending}
                      onClick={() => leave.mutate(w.id)}
                    >
                      Leave
                    </Button>
                  ) : locked ? (
                    <Button asChild variant="secondary" size="sm">
                      <Link href="/auraplus">Part of AuraPlus</Link>
                    </Button>
                  ) : full ? (
                    <Button size="sm" disabled>
                      Full
                    </Button>
                  ) : (
                    <Button size="sm" loading={register.isPending} onClick={() => register.mutate(w.id)}>
                      <Check className="size-3.5" />
                      Join
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <p className="mt-6 text-[11px] leading-5 text-muted-foreground">
        Workshops are peer and facilitator-led sessions, not therapy or clinical treatment. If you
        need urgent help, contact your local emergency services.
      </p>
    </DashboardPage>
  );
}
