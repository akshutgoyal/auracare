"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Skeleton, relativeTime } from "@auracare/ui";
import { api, apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ArrowLeft, CheckCheck } from "lucide-react";

export default function NotificationsPage() {
  const router = useRouter();
  const { user, token, loading } = useAuth();
  const queryClient = useQueryClient();

  React.useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  const notifications = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api.notifications(token!),
    enabled: Boolean(token),
  });

  const markRead = useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ success: true }>(`/api/notifications/${id}/read`, { method: "POST", body: {}, token }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const markAll = useMutation({
    mutationFn: () =>
      apiRequest<{ success: true }>("/api/notifications/read-all", { method: "POST", body: {}, token }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  return (
    <div className="bg-lilac/30">
      <div className="aura-section max-w-3xl py-12">
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-plum">
          <ArrowLeft className="h-4 w-4" />
          Dashboard
        </Link>

        <div className="mt-5 flex items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-plum">Notifications</h1>
          <Button
            variant="secondary"
            size="sm"
            loading={markAll.isPending}
            onClick={() => markAll.mutate()}
          >
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </Button>
        </div>

        <div className="mt-8 space-y-3">
          {notifications.isLoading &&
            Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20" />)}

          {notifications.data?.data.items.map((n) => (
            <Card
              key={n.id}
              className={`!p-5 ${n.isRead ? "" : "!border-lavender-300 !bg-lavender-50/50"}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {!n.isRead && <span className="h-1.5 w-1.5 rounded-full bg-lavender-600" />}
                    <h2 className="text-sm font-semibold text-plum">{n.title}</h2>
                  </div>
                  <p className="mt-1 text-[13px] leading-6 text-ink/75">{n.body}</p>
                  <p className="mt-1.5 text-[11px] text-muted">
                    {n.type.replace(/_/g, " ")} · {relativeTime(n.createdAt)}
                  </p>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markRead.mutate(n.id)}
                    className="shrink-0 text-[11px] font-medium text-lavender-700 hover:underline"
                  >
                    Mark read
                  </button>
                )}
              </div>
            </Card>
          ))}

          {notifications.data?.data.items.length === 0 && !notifications.isLoading && (
            <Card className="text-center">
              <p className="text-sm font-medium text-plum">Nothing new</p>
              <p className="mt-1 text-sm text-muted">
                Announcements, appointment reminders and membership updates appear here.
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
