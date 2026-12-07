"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Badge, Card, EmptyState, Skeleton, relativeTime } from "@auracare/ui";
import { MessageCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/** Every conversation the member has, newest activity first. */
export default function MessagesPage() {
  const router = useRouter();
  const { user, token, loading } = useAuth();
  React.useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  const threads = useQuery({
    queryKey: ["threads"],
    queryFn: () => api.threads(token!),
    enabled: Boolean(token),
    refetchInterval: 15000,
  });

  if (loading || threads.isLoading) {
    return (
      <div className="aura-section py-10">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-6 h-48 w-full" />
      </div>
    );
  }

  const items = threads.data?.data ?? [];

  return (
    <div className="aura-section py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            Messages
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Conversations with your specialists about booked sessions.
          </p>
        </div>
        <Link href="/dashboard/appointments" className="aura-link text-sm">
          Your sessions
        </Link>
      </div>

      <Card className="mt-6 !p-0">
        <div className="divide-y divide-border">
          {items.map((t) => (
            <Link
              key={t.id}
              href={`/dashboard/messages/${t.id}`}
              className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-lavender-soft/40"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-medium text-foreground">{t.counterpartName}</p>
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
                Messages open once a specialist confirms your session request.
              </p>
            </div>
          )}
        </div>
      </Card>

      {items.length === 0 && (
        <div className="mt-6">
          <EmptyState
            title="Nothing here yet"
            description="Book a session and your conversation with the specialist will appear here."
          />
        </div>
      )}
    </div>
  );
}
