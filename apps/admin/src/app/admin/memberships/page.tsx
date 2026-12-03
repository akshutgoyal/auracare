"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, Select, Skeleton, STATUS_LABEL, formatDate } from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Info, Sparkles } from "lucide-react";

export default function MembershipsPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [error, setError] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState("all");

  const data = useQuery({
    queryKey: ["admin-memberships"],
    queryFn: () => api.memberships(token!),
    enabled: Boolean(token),
  });

  const update = useMutation({
    mutationFn: ({ userId, tier }: { userId: string; tier: string }) =>
      api.updateMembership(token!, userId, { tier }),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-memberships"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Update failed"),
  });

  const payload = data.data?.data;
  const rows = (payload?.memberships ?? []).filter((m) => {
    if (filter === "plus") return m.tier === "plus";
    if (filter === "free") return m.tier === "free";
    if (filter === "canceling") return m.cancelAtPeriodEnd;
    return true;
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.7rem]">AuraPlus</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Membership and subscription records. Payment card data is never stored by AuraCare.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Plus subscribers", value: payload?.summary.plus ?? 0 },
          { label: "Free members", value: payload?.summary.free ?? 0 },
          { label: "Cancelling at period end", value: payload?.summary.canceling ?? 0 },
          {
            label: "Revenue",
            value:
              payload?.summary.revenueInr === null || payload?.summary.revenueInr === undefined
                ? "—"
                : `₹${payload.summary.revenueInr.toLocaleString("en-IN")}`,
          },
        ].map((card) => (
          <Card key={card.label} className="p-5">
            <p className="text-xs text-muted-foreground">{card.label}</p>
            <p className="mt-2 font-display text-2xl font-semibold text-foreground">{card.value}</p>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="!w-auto !py-2 text-xs">
          <option value="all">All memberships</option>
          <option value="plus">AuraPlus only</option>
          <option value="free">Free only</option>
          <option value="canceling">Cancelling</option>
        </Select>
        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Info className="h-3.5 w-3.5" />
          {payload?.summary.pricingLabel ?? "Pricing to be announced"} · payments{" "}
          {payload?.summary.paymentsConnected ? "connected" : "not connected"}
        </p>
      </div>

      <Card className="!p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-border bg-aura-soft/40 text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Member</th>
                <th className="px-4 py-3 font-medium">Plan</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Renews / ends</th>
                <th className="px-4 py-3 font-medium">Payments</th>
                <th className="px-4 py-3 font-medium">Change plan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.isLoading &&
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={6} className="px-4 py-3">
                      <Skeleton className="h-8 w-full" />
                    </td>
                  </tr>
                ))}
              {rows.map((m) => (
                <tr key={m.userId}>
                  <td className="px-4 py-3">
                    <p className="text-sm font-medium text-foreground">{m.displayName}</p>
                    <p className="text-[11px] text-muted-foreground">{m.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={m.tier === "plus" ? "lavender" : "neutral"}>
                      {m.tier === "plus" ? (
                        <>
                          <Sparkles className="h-3 w-3" /> Plus
                        </>
                      ) : (
                        "Free"
                      )}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {STATUS_LABEL[m.status] ?? m.status}
                    {m.cancelAtPeriodEnd && (
                      <span className="ml-1 text-[10px] text-secondary-foreground">· cancelling</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {m.currentPeriodEnd ? formatDate(m.currentPeriodEnd) : "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{m.paymentCount}</td>
                  <td className="px-4 py-3">
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={update.isPending && update.variables?.userId === m.userId}
                      onClick={() => update.mutate({ userId: m.userId, tier: m.tier === "plus" ? "free" : "plus" })}
                    >
                      {m.tier === "plus" ? "Downgrade" : "Upgrade"}
                    </Button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && !data.isLoading && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-muted-foreground">
                    No memberships match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="rounded-md border border-border bg-card p-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          <strong className="font-semibold text-foreground">Payment handling:</strong> AuraCare never
          stores raw card details. When a payment provider is connected, only provider references and
          amounts will be recorded. Refunds are tracked by status, not by card data.
        </p>
      </div>
    </div>
  );
}
