"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, STATUS_LABEL, Skeleton, formatDate } from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CheckCircle2, GraduationCap, ShieldAlert, XCircle } from "lucide-react";
import * as React from "react";

const STATUS_TONE: Record<string, "warning" | "success" | "danger" | "neutral"> = {
  demo: "warning",
  pending_review: "warning",
  verified: "success",
  rejected: "danger",
  suspended: "neutral",
};

export default function SpecialistsAdminPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [error, setError] = React.useState<string | null>(null);

  const specialists = useQuery({
    queryKey: ["admin-specialists"],
    queryFn: () => api.specialists(token!),
    enabled: Boolean(token),
  });

  const verify = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: "approved" | "rejected" }) =>
      api.verifySpecialist(token!, id, decision, decision === "approved" ? "Credentials checked." : "Credentials insufficient."),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-specialists"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Action failed"),
  });

  const suspend = useMutation({
    mutationFn: (id: string) => api.suspendSpecialist(token!, id),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-specialists"] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Action failed"),
  });

  const items = specialists.data?.data ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.7rem]">Specialists</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Credential review and onboarding. Demonstration profiles cannot be verified or booked.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="space-y-4">
        {specialists.isLoading &&
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-40" />)}

        {items.map((s) => (
          <Card key={s.id}>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-base font-semibold text-foreground">{s.displayName}</h2>
                  <Badge tone={STATUS_TONE[s.status] ?? "neutral"}>
                    {STATUS_LABEL[s.status] ?? s.status}
                  </Badge>
                  {s.isDemo && <Badge tone="warning">Demonstration — not bookable</Badge>}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{s.headline}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {s.email ?? "No linked account"} · {s.appointments} appointments · joined{" "}
                  {formatDate(s.createdAt)}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {s.expertise.map((e) => (
                    <Badge key={e} tone="neutral">
                      {e}
                    </Badge>
                  ))}
                </div>

                <div className="mt-4 space-y-1.5">
                  {s.credentials.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-start gap-2 rounded-xl bg-lavender-soft/60 px-3 py-2 text-xs"
                    >
                      <GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                      <div>
                        <p className="text-muted-foreground">{c.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {c.institution}
                          {c.year ? ` · ${c.year}` : ""} · {c.verificationStatus}
                        </p>
                      </div>
                    </div>
                  ))}
                  {s.credentials.length === 0 && (
                    <p className="text-xs text-muted-foreground">No credentials submitted.</p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 flex-col gap-2">
                {s.isDemo ? (
                  <div className="max-w-[220px] rounded-md border border-border bg-secondary/500 p-3 text-[11px] leading-relaxed text-muted-foreground">
                    Demonstration profiles are kept separate from verified professionals and cannot
                    be approved.
                  </div>
                ) : (
                  <>
                    <Button
                      size="sm"
                      disabled={s.status === "verified"}
                      loading={verify.isPending && verify.variables?.id === s.id}
                      onClick={() => verify.mutate({ id: s.id, decision: "approved" })}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={s.status === "rejected"}
                      onClick={() => verify.mutate({ id: s.id, decision: "rejected" })}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={s.status === "suspended"}
                      onClick={() => suspend.mutate(s.id)}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Suspend
                    </Button>
                  </>
                )}
              </div>
            </div>
          </Card>
        ))}

        {items.length === 0 && !specialists.isLoading && (
          <Card className="text-center">
            <p className="text-sm font-medium text-foreground">No specialist profiles</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Profiles appear here after application submission.
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}
