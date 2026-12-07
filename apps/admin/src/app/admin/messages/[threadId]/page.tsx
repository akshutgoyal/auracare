"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  ChatComposer,
  MessageBubble,
  Skeleton,
  ThreadHeader,
  useStickToBottom,
  type ChatMessageView,
} from "@auracare/ui";
import { ArrowLeft } from "lucide-react";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/**
 * Specialist side of the conversation.
 *
 * Shares its components with the member-facing website so the two sides cannot
 * diverge — in particular the privacy notice above the composer, which states that
 * the safeguarding team can read the thread.
 */
const POLL_MS = 3000;

export default function SpecialistThreadPage() {
  const params = useParams<{ threadId: string }>();
  const threadId = params?.threadId ?? "";
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [error, setError] = React.useState<string | null>(null);

  const [visible, setVisible] = React.useState(true);
  React.useEffect(() => {
    const onVisibility = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const threads = useQuery({
    queryKey: ["admin-threads"],
    queryFn: () => api.threads(token!),
    enabled: Boolean(token),
  });
  const thread = threads.data?.data.find((t) => t.id === threadId);

  const messages = useQuery({
    queryKey: ["admin-thread-messages", threadId],
    queryFn: () => api.threadMessages(token!, threadId),
    enabled: Boolean(token && threadId),
    refetchInterval: visible ? POLL_MS : false,
    refetchOnWindowFocus: false,
  });

  React.useEffect(() => {
    if (!token || !threadId || !messages.data) return;
    const unread = (messages.data.data ?? []).some((m) => !m.mine && !m.readAt);
    if (unread) {
      void api.markThreadRead(token, threadId).then(() => {
        void queryClient.invalidateQueries({ queryKey: ["admin-threads"] });
      });
    }
  }, [messages.data, token, threadId, queryClient]);

  const send = useMutation({
    mutationFn: (body: string) => api.sendThreadMessage(token!, threadId, body),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-thread-messages", threadId] });
      void queryClient.invalidateQueries({ queryKey: ["admin-threads"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-appointments"] });
    },
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "That message did not send."),
  });

  const items: ChatMessageView[] = React.useMemo(
    () =>
      (messages.data?.data ?? []).map((m) => ({
        id: m.id,
        body: m.body,
        senderName: m.senderName,
        mine: m.mine,
        createdAt: m.createdAt,
      })),
    [messages.data],
  );
  const scrollRef = useStickToBottom(items.length);
  const closed = thread?.closed ?? false;

  if (messages.isLoading || threads.isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (messages.isError) {
    return (
      <div className="space-y-4">
        <Alert tone="error">
          {messages.error instanceof ApiClientError
            ? messages.error.message
            : "This conversation is not available."}
        </Alert>
        <Link href="/admin/appointments" className="aura-link text-sm">
          Back to appointments
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Link
        href="/admin/appointments"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        Appointments
      </Link>

      <Card className="flex min-h-[70vh] flex-col">
        <ThreadHeader
          counterpartName={thread?.counterpartName ?? "Member"}
          sessionAt={thread?.sessionAt}
          closesAt={thread?.closesAt}
          closed={closed}
        />

        <div ref={scrollRef} className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
          {items.length === 0 && (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-foreground">No messages yet</p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                You can message this member about the booked session. Conversations open only from
                an appointment, and are visible to the safeguarding team.
              </p>
            </div>
          )}
          {items.map((m) => (
            <MessageBubble key={m.id} message={m} />
          ))}
        </div>

        <div className="mt-4 border-t border-border pt-4">
          {error && (
            <Alert tone="error" className="mb-3">
              {error}
            </Alert>
          )}
          <ChatComposer
            onSend={async (body) => {
              await send.mutateAsync(body);
            }}
            disabled={closed}
            disabledReason={
              closed ? "This conversation has closed. The follow-up window has ended." : undefined
            }
            busy={send.isPending}
          />
        </div>
      </Card>
    </div>
  );
}
