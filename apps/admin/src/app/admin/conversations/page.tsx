"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Badge, Card, Skeleton, relativeTime } from "@auracare/ui";
import { MessageCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/**
 * Every specialist ↔ member conversation, for the safeguarding team.
 *
 * This list is what makes the disclosure in the chat composer truthful. Opening a
 * transcript is audited server-side (`thread.admin_viewed`), which is deliberate:
 * reading a member's messages should be a visible act, not a silent one.
 */
export default function AdminThreadsPage() {
  const { token } = useAuth();

  const threads = useQuery({
    queryKey: ["admin-all-threads"],
    queryFn: () => api.adminThreads(token!),
    enabled: Boolean(token),
  });

  if (threads.isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  const items = threads.data?.data ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
          Conversations
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Specialist and member conversations. Every transcript you open is recorded in the audit
          log.
        </p>
      </div>

      <Card className="!p-0">
        <div className="divide-y divide-border">
          {items.map((t) => (
            <Link
              key={t.id}
              href={`/admin/conversations/${t.id}`}
              className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-lavender-soft/40"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-medium text-foreground">
                    {t.memberName} &middot; {t.specialistName}
                  </p>
                  <Badge tone="neutral">{t.appointmentStatus}</Badge>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {t.lastMessageAt
                    ? `Last message ${relativeTime(t.lastMessageAt)}`
                    : "No messages yet"}
                  {" · closes "}
                  {new Date(t.closesAt).toLocaleDateString()}
                </p>
              </div>
              <MessageCircle className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
          {items.length === 0 && (
            <div className="px-5 py-14 text-center">
              <p className="text-sm font-medium text-foreground">No conversations yet</p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                Conversations appear after a specialist confirms a session and either side sends a
                message.
              </p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
