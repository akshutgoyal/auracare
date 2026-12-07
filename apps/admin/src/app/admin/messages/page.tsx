"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Badge, Card, Skeleton, relativeTime } from "@auracare/ui";
import { MessageCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/**
 * The specialist's own conversations.
 *
 * Scoped by the API to threads whose specialist profile belongs to this account —
 * a specialist never sees another specialist's members.
 */
export default function SpecialistMessagesPage() {
  const { token } = useAuth();

  const threads = useQuery({
    queryKey: ["admin-threads"],
    queryFn: () => api.threads(token!),
    enabled: Boolean(token),
    refetchInterval: 15000,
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
          Messages
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Conversations about your booked sessions. You only see members you have an appointment
          with.
        </p>
      </div>

      <Card className="!p-0">
        <div className="divide-y divide-border">
          {items.map((t) => (
            <Link
              key={t.id}
              href={`/admin/messages/${t.id}`}
              className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-lavender-soft/40"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-medium text-foreground">
                    {t.counterpartName}
                  </p>
                  {t.unread > 0 && <Badge tone="sky">{t.unread} new</Badge>}
                  {t.closed && <Badge tone="neutral">Closed</Badge>}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Session {new Date(t.sessionAt).toLocaleDateString()}
                  {t.lastMessageAt ? ` · last message ${relativeTime(t.lastMessageAt)}` : ""}
                </p>
              </div>
              <MessageCircle className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
          {items.length === 0 && (
            <div className="px-5 py-14 text-center">
              <p className="text-sm font-medium text-foreground">No conversations yet</p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                Open a confirmed appointment and use &ldquo;Messages&rdquo; to start the
                conversation.
              </p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
