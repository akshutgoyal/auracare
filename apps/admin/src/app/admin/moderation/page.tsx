"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  Field,
  REPORT_CATEGORY_LABEL,
  STATUS_LABEL,
  Select,
  Skeleton,
  Textarea,
  formatDateTime,
  relativeTime,
} from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { AlertTriangle, Check, ShieldAlert, ShieldCheck, X, ArrowUpRight } from "lucide-react";

const STATUS_TONE: Record<string, "warning" | "lavender" | "success" | "danger" | "neutral"> = {
  pending: "warning",
  under_review: "lavender",
  resolved: "success",
  escalated: "danger",
  dismissed: "neutral",
};

export default function ModerationPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = React.useState("pending");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [action, setAction] = React.useState("none");
  const [notes, setNotes] = React.useState("");
  const [outcome, setOutcome] = React.useState("resolved");
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  const queue = useQuery({
    queryKey: ["moderation", statusFilter],
    queryFn: () => api.moderationQueue(token!, { status: statusFilter }),
    enabled: Boolean(token),
  });

  const detail = useQuery({
    queryKey: ["report", selectedId],
    queryFn: () => api.reportDetail(token!, selectedId!),
    enabled: Boolean(token && selectedId),
  });

  const chain = useQuery({
    queryKey: ["chain"],
    queryFn: () => api.chainVerify(token!),
    enabled: Boolean(token),
  });

  const decide = useMutation({
    mutationFn: (payload: { reportId: string; action: string; notes: string; status: string }) =>
      api.moderate(token!, payload),
    onSuccess: (res) => {
      setSuccess(`Decision recorded. Audit hash ${res.data.auditHash.slice(0, 16)}…`);
      setSelectedId(null);
      setNotes("");
      setAction("none");
      setOutcome("resolved");
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["moderation"] });
      void queryClient.invalidateQueries({ queryKey: ["chain"] });
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : "Could not record the decision.");
    },
  });

  const report = detail.data?.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.7rem]">Moderation</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review reports and record decisions. Every decision is hash-chained and tamper-evident.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="!py-2 text-xs">
            <option value="pending">Pending</option>
            <option value="escalated">Escalated</option>
            <option value="under_review">In review</option>
            <option value="resolved">Resolved</option>
            <option value="dismissed">Dismissed</option>
            <option value="all">All reports</option>
          </Select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Chain integrity</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
            {chain.isLoading ? (
              "Checking…"
            ) : chain.data?.data.intact ? (
              <>
                <ShieldCheck className="h-4 w-4 text-sky-strong" /> Intact
              </>
            ) : (
              <>
                <ShieldAlert className="h-4 w-4 text-destructive" /> Broken
              </>
            )}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {chain.data?.data.entries ?? 0} decisions recorded
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">In this view</p>
          <p className="mt-1 text-sm font-semibold text-foreground">{queue.data?.data.items.length ?? 0} reports</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {queue.data?.data.meta.total ?? 0} total matching filter
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Policy</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Private journals are never accessible here. Escalated safeguarding cases require Super
            Admin follow-up.
          </p>
        </Card>
      </div>

      {success && (
        <div className="flex items-start gap-2 rounded-md border border-sky-strong/25 bg-sky-soft/60 px-4 py-3 text-sm text-muted-foreground">
          <Check className="mt-0.5 h-4 w-4 text-sky-strong" />
          {success}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
        {/* Queue */}
        <Card className="!p-0">
          <div className="border-b border-border px-5 py-4">
            <h2 className="font-display text-base font-semibold text-foreground">Report queue</h2>
          </div>
          <div className="max-h-[640px] divide-y divide-border overflow-y-auto">
            {queue.isLoading &&
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="p-4">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="mt-2 h-4 w-full" />
                </div>
              ))}

            {queue.data?.data.items.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setSelectedId(r.id);
                  setError(null);
                  setSuccess(null);
                }}
                className={`w-full px-5 py-4 text-left transition-colors ${
                  selectedId === r.id ? "bg-lavender-soft" : "hover:bg-aura-soft/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-accent-foreground">
                    {REPORT_CATEGORY_LABEL[r.category] ?? r.category}
                  </span>
                  <Badge tone={STATUS_TONE[r.status] ?? "neutral"}>{STATUS_LABEL[r.status] ?? r.status}</Badge>
                </div>
                <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">{r.reason}</p>
                <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
                  <span>{r.targetType}</span>
                  <span>·</span>
                  <span>by {r.reporterName}</span>
                  <span>·</span>
                  <span>{relativeTime(r.createdAt)}</span>
                </div>
              </button>
            ))}

            {queue.data?.data.items.length === 0 && (
              <div className="px-5 py-12 text-center">
                <ShieldCheck className="mx-auto h-8 w-8 text-sky-strong/60" />
                <p className="mt-2 text-sm font-medium text-foreground">Nothing waiting</p>
                <p className="mt-1 text-xs text-muted-foreground">The queue is clear for this filter.</p>
              </div>
            )}
          </div>
        </Card>

        {/* Detail */}
        <Card className="!p-0">
          <div className="border-b border-border px-5 py-4">
            <h2 className="font-display text-base font-semibold text-foreground">Case detail</h2>
          </div>

          {!selectedId && (
            <div className="px-5 py-16 text-center">
              <AlertTriangle className="mx-auto h-7 w-7 text-lavender-400" />
              <p className="mt-2 text-sm text-muted-foreground">Select a report to review it.</p>
            </div>
          )}

          {selectedId && detail.isLoading && (
            <div className="space-y-3 p-5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          )}

          {report && (
            <div className="p-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={STATUS_TONE[report.status] ?? "neutral"}>
                  {STATUS_LABEL[report.status] ?? report.status}
                </Badge>
                <Badge tone="lavender">{REPORT_CATEGORY_LABEL[report.category] ?? report.category}</Badge>
                <span className="text-[11px] text-muted-foreground">{formatDateTime(report.createdAt)}</span>
              </div>

              <div className="mt-4 rounded-md bg-lavender-soft/60 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                  Reporter&apos;s reason
                </p>
                <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{report.reason}</p>
                <p className="mt-2 text-[11px] text-muted-foreground">Reported by {report.reporter.displayName}</p>
              </div>

              <div className="mt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                  Reported {report.target.type}
                </p>
                <div className="mt-2 rounded-md border border-border p-4">
                  {report.target.title && (
                    <p className="text-sm font-semibold text-foreground">{report.target.title}</p>
                  )}
                  {report.target.postTitle && (
                    <p className="text-xs text-muted-foreground">In reply to: {report.target.postTitle}</p>
                  )}
                  {report.target.communityName && (
                    <p className="text-[11px] text-accent-foreground">{report.target.communityName}</p>
                  )}
                  <p className="mt-2 whitespace-pre-wrap text-[13px] leading-6 text-muted-foreground/80">
                    {report.target.body ?? "Content unavailable or already removed."}
                  </p>
                  {report.target.authorName && (
                    <p className="mt-2 text-[11px] text-muted-foreground">Author: {report.target.authorName}</p>
                  )}
                </div>
              </div>

              {report.history.length > 0 && (
                <div className="mt-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                    Decision history
                  </p>
                  <ul className="mt-2 space-y-2">
                    {report.history.map((h) => (
                      <li key={h.id} className="rounded-md border border-border p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-foreground">{h.moderatorName}</span>
                          <span className="text-muted-foreground">{formatDateTime(h.createdAt)}</span>
                        </div>
                        <p className="mt-1 text-muted-foreground">{h.notes}</p>
                        <p className="mt-1.5 font-mono text-[10px] text-muted-foreground">
                          hash {h.auditHash.slice(0, 20)}…
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {["pending", "under_review", "escalated"].includes(report.status) && (
                <div className="mt-5 space-y-3 border-t border-border pt-5">
                  {error && (
                    <div role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                      {error}
                    </div>
                  )}

                  <Field label="Action" htmlFor="action">
                    <Select id="action" value={action} onChange={(e) => setAction(e.target.value)}>
                      <option value="none">No content or account action</option>
                      <option value="content_removed">Remove reported content</option>
                      <option value="account_restricted">Restrict the account</option>
                      <option value="account_suspended">Suspend the account</option>
                      <option value="escalated_safeguarding">Escalate safeguarding concern</option>
                    </Select>
                  </Field>

                  <Field label="Outcome" htmlFor="outcome">
                    <Select id="outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
                      <option value="resolved">Resolved</option>
                      <option value="dismissed">Dismissed — no violation</option>
                      <option value="escalated">Escalated to safeguarding lead</option>
                      <option value="under_review">Keep in review</option>
                    </Select>
                  </Field>

                  <Field label="Moderator notes" htmlFor="notes" hint="Recorded permanently. Be specific and factual." required>
                    <Textarea
                      id="notes"
                      rows={4}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="What did you review, and why are you taking this action?"
                    />
                  </Field>

                  <Button
                    className="w-full"
                    loading={decide.isPending}
                    disabled={notes.trim().length < 5}
                    onClick={() => {
                      if (!report) return;
                      if (action === "escalated_safeguarding" && outcome === "resolved") {
                        setOutcome("escalated");
                      }
                      decide.mutate({
                        reportId: report.id,
                        action,
                        notes,
                        status: action === "escalated_safeguarding" ? "escalated" : outcome,
                      });
                    }}
                  >
                    <ShieldAlert className="h-4 w-4" />
                    Record decision
                  </Button>

                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    Decisions cannot be deleted. Blocking or restricting an account does not remove
                    their access to reporting and safety tools.
                  </p>
                </div>
              )}

              {["resolved", "dismissed"].includes(report.status) && (
                <div className="mt-5 flex items-start gap-2 rounded-md bg-sky-soft/60 px-4 py-3">
                  <Check className="mt-0.5 h-4 w-4 text-sky-strong" />
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    This report is closed. Its decision is permanently recorded in the audit chain.
                  </p>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
