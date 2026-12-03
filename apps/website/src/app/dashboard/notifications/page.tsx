"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, EmptyState, Skeleton, relativeTime } from "@auracare/ui";
import { api, apiRequest, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Bell, Check, CheckCheck } from "lucide-react";

type NotificationRow = {
  id: string;
  title: string;
  body: string;
  type: string;
  isRead: boolean;
  createdAt: string;
};

export default function NotificationsPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  const notifications = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api.notifications(token!),
    enabled: Boolean(token),
  });

  const markRead = useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ success: true }>(`/api/notifications/${id}/read`, {
        method: "POST",
        body: {},
        token,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const markAll = useMutation({
    mutationFn: () =>
      apiRequest<{ success: true }>("/api/notifications/read-all", {
        method: "POST",
        body: {},
        token,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const items = notifications.data?.data.items ?? [];
  const unread = items.filter((n) => !n.isRead).length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Notifications
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {unread > 0 ? `${unread} unread` : "You're all caught up."}
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          loading={markAll.isPending}
          disabled={unread === 0}
          onClick={() => markAll.mutate()}
        >
          <CheckCheck className="size-4" />
          Mark all read
        </Button>
      </div>

      {notifications.error instanceof ApiClientError && (
        <p className="mt-5 rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {notifications.error.message}
        </p>
      )}

      <div className="mt-6 space-y-3">
        {notifications.isLoading &&
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20" />)}

        {(items as NotificationRow[]).map((n) => (
          <Card key={n.id} className={n.isRead ? "p-5" : "border-input bg-lavender-soft/50 p-5"}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {!n.isRead && <span className="size-1.5 rounded-full bg-primary" aria-hidden />}
                  <h2 className="font-display text-sm font-semibold text-foreground">{n.title}</h2>
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{n.body}</p>
                <p className="mt-1.5 text-[11px] capitalize text-muted-foreground">
                  {n.type.replace(/_/g, " ")} · {relativeTime(n.createdAt)}
                </p>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => markRead.mutate(n.id)}
                  aria-label="Mark as read"
                  className="shrink-0 rounded-full border border-border p-1.5 text-muted-foreground transition-colors hover:bg-lavender-soft hover:text-accent-foreground"
                >
                  <Check className="size-3.5" />
                </button>
              )}
            </div>
          </Card>
        ))}

        {items.length === 0 && !notifications.isLoading && (
          <EmptyState
            icon={<Bell className="size-8" />}
            title="Nothing new"
            description="Announcements, appointment reminders and membership updates appear here."
          />
        )}
      </div>
    </div>
  );
}
