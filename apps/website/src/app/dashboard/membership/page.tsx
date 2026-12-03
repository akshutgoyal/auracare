"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, Skeleton, formatDate } from "@auracare/ui";
import { api, apiRequest, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ArrowLeft, Check, Sparkles } from "lucide-react";

export default function MembershipPage() {
  const router = useRouter();
  const { user, token, loading } = useAuth();
  const queryClient = useQueryClient();
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  const membership = useQuery({
    queryKey: ["membership"],
    queryFn: () => api.membership(token!),
    enabled: Boolean(token),
  });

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
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Could not cancel"),
  });

  const resume = useMutation({
    mutationFn: () =>
      apiRequest<{ success: true; data: { cancelAtPeriodEnd: boolean } }>("/api/memberships/me/resume", {
        method: "POST",
        body: {},
        token,
      }),
    onSuccess: () => {
      setMessage("Your renewal has been resumed.");
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["membership"] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Could not resume"),
  });

  const mem = membership.data?.data;
  const isPlus = mem?.tier === "plus";
  const comparison = plans.data?.data.comparison ?? [];

  return (
    <div className="bg-lilac/30">
      <div className="aura-section py-12">
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-plum">
          <ArrowLeft className="h-4 w-4" />
          Dashboard
        </Link>

        <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight text-plum">
          Your membership
        </h1>

        {message && (
          <div className="mt-5 rounded-2xl border border-success/20 bg-success/5 px-4 py-3 text-sm text-ink">
            {message}
          </div>
        )}
        {error && (
          <div role="alert" className="mt-5 rounded-2xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
            {error}
          </div>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted">Current plan</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-plum">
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
                <p className="mt-3 text-sm leading-6 text-muted">
                  {isPlus
                    ? "You have access to guided activities, workshops and specialist booking when sessions open."
                    : "All essential safety features are included, permanently. AuraPlus adds guided activities and specialist access."}
                </p>

                <dl className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-lilac/60 p-4 text-xs">
                  <div>
                    <dt className="text-muted">Status</dt>
                    <dd className="mt-0.5 font-medium text-plum">{mem?.status ?? "active"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Renews / ends</dt>
                    <dd className="mt-0.5 font-medium text-plum">
                      {mem?.currentPeriodEnd ? formatDate(mem.currentPeriodEnd) : "—"}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-muted">Pricing</dt>
                    <dd className="mt-0.5 font-medium text-plum">
                      {mem?.pricingLabel ?? "Pricing to be announced"}
                    </dd>
                  </div>
                </dl>

                {mem?.cancelAtPeriodEnd ? (
                  <div className="mt-5 space-y-3">
                    <p className="rounded-2xl border border-warning/25 bg-warning/5 px-4 py-3 text-xs leading-5 text-ink/80">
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
            <h2 className="text-sm font-semibold text-plum">What&apos;s included</h2>
            <p className="mt-1 text-xs text-muted">{plans.data?.data.pricingLabel ?? "Pricing to be announced"}</p>

            {plans.isLoading ? (
              <Skeleton className="mt-4 h-40" />
            ) : (
              <ul className="mt-4 space-y-2.5">
                {comparison.map((row) => (
                  <li key={row.key} className="flex items-start gap-2.5 text-sm">
                    {isPlus ? (
                      row.plus ? (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      ) : (
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted/40" />
                      )
                    ) : row.free ? (
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    ) : (
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted/40" />
                    )}
                    <span className={isPlus ? (row.plus ? "text-ink" : "text-muted line-through") : row.free ? "text-ink" : "text-muted"}>
                      {row.label}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <p className="mt-5 border-t border-lavender-100 pt-4 text-[11px] leading-5 text-muted">
              Payments are not yet connected, so no charges can be made. Prices will be published
              openly before any payment is taken.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
