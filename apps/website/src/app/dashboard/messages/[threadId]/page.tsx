"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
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
import { api, ApiClientError, type ChatMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/**
 * Member ↔ specialist conversation.
 *
 * Transport is polling rather than sockets: the API has no realtime dependency,
 * and a 3-second refetch while the tab is open is enough for a conversation that
 * is not simultaneous by nature. The `after` cursor means each poll transfers only
 * new messages.
 *
 * Polling stops when the tab is hidden so a forgotten background tab does not
 * generate requests indefinitely.
 */
const POLL_MS = 3000;

function toView(m: ChatMessage): ChatMessageView {
  return {
    id: m.id,
    body: m.body,
    senderName: m.senderName,
    mine: m.mine,
    createdAt: m.createdAt,
  };
}

export default function ThreadPage() {
  const params = useParams<{ threadId: string }>();
  const threadId = params?.threadId ?? "";
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, token, loading } = useAuth();
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  const [visible, setVisible] = React.useState(true);
  React.useEffect(() => {
    const onVisibility = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const threads = useQuery({
    queryKey: ["threads"],
    queryFn: () => api.threads(token!),
    enabled: Boolean(token && threadId),
  });
  const thread = threads.data?.data.find((t) => t.id === threadId);

  const messages = useQuery({
    queryKey: ["thread-messages", threadId],
    queryFn: () => api.threadMessages(token!, threadId),
    enabled: Boolean(token && threadId),
    refetchInterval: visible ? POLL_MS : false,
    // Polling already keeps this fresh; refetching on every focus is redundant.
    refetchOnWindowFocus: false,
  });

  // Marking read is cheap and idempotent, so it rides along with each successful
  // poll rather than needing its own trigger.
  React.useEffect(() => {
    if (!token || !threadId || !messages.data) return;
    const hasUnread = (messages.data.data ?? []).some((m) => !m.mine && !m.readAt);
    if (hasUnread) {
      void api.markThreadRead(token, threadId).then(() => {
        void queryClient.invalidateQueries({ queryKey: ["threads"] });
      });
    }
  }, [messages.data, token, threadId, queryClient]);

  const send = useMutation({
    mutationFn: (body: string) => api.sendThreadMessage(token!, threadId, body),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["thread-messages", threadId] });
      void queryClient.invalidateQueries({ queryKey: ["threads"] });
    },
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "That message did not send."),
  });

  const items = React.useMemo(
    () => (messages.data?.data ?? []).map(toView),
    [messages.data],
  );
  const scrollRef = useStickToBottom(items.length);

  const closed = thread?.closed ?? false;

  if (loading || messages.isLoading || threads.isLoading) {
    return (
      <div className="aura-section py-10">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-6 h-64 w-full" />
      </div>
    );
  }

  if (messages.isError) {
    return (
      <div className="aura-section py-10">
        <Alert tone="error">
          {messages.error instanceof ApiClientError
            ? messages.error.message
            : "This conversation is not available."}
        </Alert>
        <Link href="/dashboard/appointments" className="aura-link mt-4 inline-block text-sm">
          Back to your sessions
        </Link>
      </div>
    );
  }

  return (
    <div className="aura-section py-8">
      <Link
        href="/dashboard/appointments"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        Your sessions
      </Link>

      <Card className="mt-4 flex min-h-[70vh] flex-col">
        <ThreadHeader
          counterpartName={thread?.counterpartName ?? "Your specialist"}
          sessionAt={thread?.sessionAt}
          closesAt={thread?.closesAt}
          closed={closed}
        />

        <div ref={scrollRef} className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
          {items.length === 0 && (
            <div className="py-14 text-center">
              <p className="text-sm font-medium text-foreground">No messages yet</p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                You can ask a question before your session, or follow up afterwards. Your specialist
                sees the same conversation.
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
              closed
                ? "This conversation has closed. You can book another session to keep talking."
                : undefined
            }
            busy={send.isPending}
          />
        </div>
      </Card>
    </div>
  );
}
