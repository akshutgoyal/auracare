"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  SUPPORT_PREFERENCE_SHORT,
  Skeleton,
  relativeTime,
} from "@auracare/ui";
import { api, apiRequest, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ArrowLeft, MessageCircle, Plus } from "lucide-react";

export default function CirclesPage() {
  const router = useRouter();
  const { user, token, loading } = useAuth();
  const queryClient = useQueryClient();
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  const communities = useQuery({
    queryKey: ["communities"],
    queryFn: () => api.communities(token!),
    enabled: Boolean(token),
  });

  const feed = useQuery({
    queryKey: ["dashboard-feed"],
    queryFn: () => api.feed(token!, { pageSize: 20 }),
    enabled: Boolean(token),
  });

  const join = useMutation({
    mutationFn: (slug: string) =>
      apiRequest<{ success: true; data: unknown }>(`/api/communities/${slug}/join`, {
        method: "POST",
        body: {},
        token,
      }),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["communities"] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Could not join"),
  });

  const leave = useMutation({
    mutationFn: (slug: string) =>
      apiRequest<void>(`/api/communities/${slug}/leave`, { method: "DELETE", token }),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["communities"] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Could not leave"),
  });

  return (
    <div className="bg-aura-soft/30">
      <div className="aura-section py-12">
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          Dashboard
        </Link>

        <div className="mt-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">AuraCircles</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              You only see circles that match your age group. Every space is moderated.
            </p>
          </div>
        </div>

        {error && (
          <div role="alert" className="mt-5 rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-foreground">Available to you</h2>
            {communities.isLoading &&
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32" />)}

            {communities.data?.data.map((c) => (
              <Card key={c.id} className="!p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-foreground">{c.name}</h3>
                    <p className="text-[11px] text-accent-foreground">{c.category}</p>
                  </div>
                  {c.isMember && <Badge tone="success">Joined</Badge>}
                </div>

                <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">{c.description}</p>

                <div className="mt-3 flex items-center justify-between">
                  <span className="text-[11px] text-muted-foreground">
                    {c.memberCount} members · {c.postCount} posts
                  </span>
                  {c.isMember ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={leave.isPending && leave.variables === c.slug}
                      onClick={() => leave.mutate(c.slug)}
                    >
                      Leave
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      loading={join.isPending && join.variables === c.slug}
                      onClick={() => join.mutate(c.slug)}
                    >
                      Join
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Community feed</h2>
              <Link href="/dashboard/compose">
                <Button size="sm">
                  <Plus className="h-4 w-4" />
                  Share something
                </Button>
              </Link>
            </div>

            {feed.isLoading && <Skeleton className="h-40" />}

            {feed.data?.data.items.map((post) => (
              <Card key={post.id} className="!p-5">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="font-medium text-accent-foreground">{post.communityName}</span>
                  <span>{relativeTime(post.createdAt)}</span>
                </div>
                <h3 className="mt-1.5 text-sm font-semibold text-foreground">{post.title}</h3>
                <p className="mt-1 line-clamp-3 text-[13px] leading-6 text-muted-foreground/75">{post.body}</p>
                <div className="mt-3 flex items-center gap-4 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1 rounded-full bg-lavender-soft px-2 py-0.5 text-accent-foreground">
                    {SUPPORT_PREFERENCE_SHORT[post.supportPreference]}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="h-3.5 w-3.5" />
                    {post.commentCount}
                  </span>
                  <span>{post.likeCount} appreciations</span>
                  <span>by {post.authorName}</span>
                </div>
              </Card>
            ))}

            {feed.data?.data.items.length === 0 && !feed.isLoading && (
              <EmptyState
                title="Your feed is quiet"
                description="Join a circle on the left, then share something when you're ready."
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
