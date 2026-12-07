"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Alert, Badge, Card, Skeleton } from "@auracare/ui";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/**
 * Read-only transcript for the safeguarding team.
 *
 * Deliberately has no composer: moderators observe, they do not participate. The
 * server records `thread.admin_viewed` when this loads, so access is attributable.
 */
export default function TranscriptPage() {
  const params = useParams<{ threadId: string }>();
  const threadId = params?.threadId ?? "";
  const { token } = useAuth();

  const transcript = useQuery({
    queryKey: ["admin-transcript", threadId],
    queryFn: () => api.adminTranscript(token!, threadId),
    enabled: Boolean(token && threadId),
  });

  if (transcript.isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (transcript.isError) {
    return (
      <div className="space-y-4">
        <Alert tone="error">
          {transcript.error instanceof ApiClientError
            ? transcript.error.message
            : "That transcript is not available."}
        </Alert>
        <Link href="/admin/conversations" className="aura-link text-sm">
          Back to conversations
        </Link>
      </div>
    );
  }

  const t = transcript.data!.data;

  return (
    <div className="space-y-4">
      <Link
        href="/admin/conversations"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        Conversations
      </Link>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1 className="font-display text-lg font-semibold text-foreground">
              {t.memberName} &middot; {t.specialistName}
            </h1>
            <p className="text-xs text-muted-foreground">
              Opened {new Date(t.opensAt).toLocaleDateString()} · closes{" "}
              {new Date(t.closesAt).toLocaleDateString()}
            </p>
          </div>
          <Badge tone="warning">Read-only transcript</Badge>
        </div>

        <p className="mt-4 flex items-start gap-2 rounded-md border border-border bg-secondary/40 px-3.5 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
          Opening this transcript has been written to the tamper-evident audit log against your
          account.
        </p>

        <div className="mt-4 space-y-3">
          {t.messages.map((m) => {
            const fromSpecialist = m.senderRole === "specialist";
            return (
              <div
                key={m.id}
                className={`flex ${fromSpecialist ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[min(34rem,85%)] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    fromSpecialist
                      ? "rounded-br-md bg-lavender-soft text-accent-foreground"
                      : "rounded-bl-md border border-border bg-card text-foreground"
                  }`}
                >
                  <p className="mb-1 text-[11px] font-semibold opacity-70">
                    {m.senderName} · {fromSpecialist ? "specialist" : "member"}
                  </p>
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  <p className="mt-1.5 text-[10px] opacity-60">
                    {new Date(m.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
            );
          })}
          {t.messages.length === 0 && (
            <p className="py-10 text-center text-sm text-muted-foreground">
              This conversation has no messages.
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}
