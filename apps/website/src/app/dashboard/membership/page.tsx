"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, Skeleton, formatDate } from "@auracare/ui";
import { api, apiRequest, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Check, Sparkles } from "lucide-react";

export default function MembershipPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const membership = useQuery({
    queryKey: ["membership"],
    queryFn: () => api.membership(token!),
    enabled: Boolean(token) });

  const plans = useQuery({ queryKey: ["plans"], queryFn: () => api.plans() });

  const cancel = useMutation({
    mutationFn: () =>
      apiRequest<{ success: true; data: { message: string; cancelAtPeriodEnd: boolean; currentPeriodEnd: string | null } }>(
        "/api/memberships/me/cancel",
        { method: "POST", body: {}, token },
      ),
    onSuccess: (res) => {
      setMessage(res.data.message);
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["membership"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Could not cancel") });

  const resume = useMutation({
    mutationFn: () =>
      apiRequest<{ success: true; data: { cancelAtPeriodEnd: boolean } }>("/api/memberships/me/resume", {
        method: "POST",
        body: {},
        token }),
    onSuccess: () => {
      setMessage("Your renewal has been resumed.");
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["membership"] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Could not resume") });

  const mem = membership.data?.data;
  const isPlus = mem?.tier === "plus";
  const comparison = plans.data?.data.comparison ?? [];

  return (
    <div>

        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
          Your membership
        </h1>

        {message && (
          <div className="mt-5 rounded-md border border-sky-strong/25 bg-sky-soft/60 px-4 py-3 text-sm text-muted-foreground">
            {message}
          </div>
        )}
        {error && (
          <div role="alert" className="mt-5 rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Current plan</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-foreground">
                  {isPlus ? "AuraCare Plus" : "AuraCare Free"}
                </h2>
              </div>
              <Badge tone={isPlus ? "lavender" : "neutral"}>
                {isPlus && <Sparkles className="h-3 w-3" />}
                {isPlus ? "Plus" : "Free"}
              </Badge>
            </div>

            {membership.isLoading ? (
              <Skeleton className="mt-4 h-24" />
            ) : (
              <>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {isPlus
                    ? "You have access to guided activities, workshops and specialist booking when sessions open."
                    : "All essential safety features are included, permanently. AuraPlus adds guided activities and specialist access."}
                </p>

                <dl className="mt-5 grid grid-cols-2 gap-3 rounded-md bg-lavender-soft/60 p-4 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Status</dt>
                    <dd className="mt-0.5 font-medium text-foreground">{mem?.status ?? "active"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Renews / ends</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {mem?.currentPeriodEnd ? formatDate(mem.currentPeriodEnd) : "—"}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-muted-foreground">Pricing</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {mem?.pricingLabel ?? "Pricing to be announced"}
                    </dd>
                  </div>
                </dl>

                {mem?.cancelAtPeriodEnd ? (
                  <div className="mt-5 space-y-3">
                    <p className="rounded-md border border-border bg-secondary/50 px-4 py-3 text-xs leading-5 text-muted-foreground/80">
                      Your renewal is cancelled. You keep Plus access until the end of the current
                      period. All safety features remain free.
                    </p>
                    <Button variant="secondary" className="w-full" loading={resume.isPending} onClick={() => resume.mutate()}>
                      Resume renewal
                    </Button>
                  </div>
                ) : isPlus ? (
                  <Button variant="secondary" className="mt-5 w-full" loading={cancel.isPending} onClick={() => cancel.mutate()}>
                    Cancel renewal
                  </Button>
                ) : (
                  <Link href="/auraplus" className="mt-5 block">
                    <Button className="w-full">See AuraPlus</Button>
                  </Link>
                )}
              </>
            )}
          </Card>

          <Card>
            <h2 className="text-sm font-semibold text-foreground">What&apos;s included</h2>
            <p className="mt-1 text-xs text-muted-foreground">{plans.data?.data.pricingLabel ?? "Pricing to be announced"}</p>

            {plans.isLoading ? (
              <Skeleton className="mt-4 h-40" />
            ) : (
              <ul className="mt-4 space-y-2.5">
                {comparison.map((row) => (
                  <li key={row.key} className="flex items-start gap-2.5 text-sm">
                    {isPlus ? (
                      row.plus ? (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-sky-strong" />
                      ) : (
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted/40" />
                      )
                    ) : row.free ? (
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-sky-strong" />
                    ) : (
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted/40" />
                    )}
                    <span className={isPlus ? (row.plus ? "text-muted-foreground" : "text-muted-foreground line-through") : row.free ? "text-muted-foreground" : "text-muted-foreground"}>
                      {row.label}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <p className="mt-5 border-t border-border pt-4 text-[11px] leading-5 text-muted-foreground">
              Payments are not yet connected, so no charges can be made. Prices will be published
              openly before any payment is taken.
            </p>
          </Card>
        </div>
      </div>
    );
}
