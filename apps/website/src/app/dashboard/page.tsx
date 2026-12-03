"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Avatar, Badge, Button, Card, Skeleton, SUPPORT_PREFERENCE_SHORT, relativeTime } from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  Bell,
  CalendarClock,
  Ear,
  MessageCircle,
  Sparkles,
  Sun,
  Users,
  ArrowRight,
} from "lucide-react";

function useSessionGuard() {
  const router = useRouter();
  const { user, token, loading } = useAuth();
  React.useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);
  return { user, token, loading };
}

export default function DashboardPage() {
  const { user, token, loading } = useSessionGuard();

  const dashboard = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api.dashboard(token!),
    enabled: Boolean(token),
  });

  const feed = useQuery({
    queryKey: ["feed", 1],
    queryFn: () => api.feed(token!, { pageSize: 6 }),
    enabled: Boolean(token),
  });

  if (loading || !user) {
    return (
      <div className="aura-section py-16">
        <Skeleton className="h-10 w-64" />
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      </div>
    );
  }

  const data = dashboard.data?.data;
  const isPlus = data?.membership.tier === "plus";

  return (
    <div className="bg-lilac/30">
      <div className="aura-section py-12">
        {/* Welcome */}
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <Avatar name={user.displayName} src={user.avatarUrl} size="lg" />
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-lavender-600">
                {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
              </p>
              <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-plum">
                Welcome back, {user.displayName.split(" ")[0]}
              </h1>
              <p className="mt-1 text-sm text-muted">
                {data?.auraCheck.checkedInToday
                  ? "You've already checked in today. No rush — you can return anytime."
                  : "Whenever you're ready, your circles are here."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href="/dashboard/notifications">
              <Button variant="secondary" size="sm">
                <Bell className="h-4 w-4" />
                {data?.unreadNotifications ? `${data.unreadNotifications} new` : "Notifications"}
              </Button>
            </Link>
            <Link href="/dashboard/checkin">
              <Button size="sm">
                <Sun className="h-4 w-4" />
                Check in
              </Button>
            </Link>
          </div>
        </div>

        {dashboard.error instanceof ApiClientError && (
          <div className="mt-6 rounded-2xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
            {dashboard.error.message}
          </div>
        )}

        {/* Stat row */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="!p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-lavender-100 text-lavender-700">
                <Users className="h-4 w-4" />
              </span>
              <span className="text-xs text-muted">Circles</span>
            </div>
            <p className="mt-4 font-display text-3xl font-semibold text-plum">
              {data?.circlesJoined ?? 0}
            </p>
            <p className="text-xs text-muted">communities joined</p>
          </Card>

          <Card className="!p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-lavender-100 text-lavender-700">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="text-xs text-muted">AuraPoints</span>
            </div>
            <p className="mt-4 font-display text-3xl font-semibold text-plum">
              {data?.auraPoints ?? 0}
            </p>
            <p className="text-xs text-muted">earned for kindness</p>
          </Card>

          <Card className="!p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-lavender-100 text-lavender-700">
                <CalendarClock className="h-4 w-4" />
              </span>
              <span className="text-xs text-muted">Sessions</span>
            </div>
            <p className="mt-4 font-display text-3xl font-semibold text-plum">
              {data?.appointments.upcomingCount ?? 0}
            </p>
            <p className="text-xs text-muted">upcoming appointments</p>
          </Card>

          <Card className="!p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-lavender-100 text-lavender-700">
                <Sun className="h-4 w-4" />
              </span>
              <span className="text-xs text-muted">AuraCheck</span>
            </div>
            <p className="mt-4 font-display text-3xl font-semibold text-plum">
              {data?.auraCheck.checkedInToday ? "Done" : "—"}
            </p>
            <p className="text-xs text-muted">
              {data?.auraCheck.lastCheckInAt
                ? `last ${relativeTime(data.auraCheck.lastCheckInAt)}`
                : "no check-ins yet"}
            </p>
          </Card>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          {/* Feed */}
          <Card className="!p-0">
            <div className="flex items-center justify-between border-b border-lavender-100 px-6 py-4">
              <h2 className="text-sm font-semibold text-plum">Recent in your circles</h2>
              <Link href="/dashboard/circles" className="text-xs font-medium text-lavender-700 hover:underline">
                Browse circles
              </Link>
            </div>

            <div className="divide-y divide-lavender-100">
              {feed.isLoading &&
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="px-6 py-5">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="mt-3 h-5 w-64" />
                    <Skeleton className="mt-2 h-4 w-full" />
                  </div>
                ))}

              {feed.data?.data.items.map((post) => (
                <article key={post.id} className="px-6 py-5 transition-colors hover:bg-lilac/40">
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <span className="font-medium text-lavender-700">{post.communityName}</span>
                    <span>·</span>
                    <span>{relativeTime(post.createdAt)}</span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-semibold text-plum">{post.title}</h3>
                  <p className="mt-1 line-clamp-2 text-[13px] leading-6 text-ink/70">{post.body}</p>
                  <div className="mt-3 flex items-center gap-4 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Ear className="h-3.5 w-3.5" />
                      {SUPPORT_PREFERENCE_SHORT[post.supportPreference]}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="h-3.5 w-3.5" />
                      {post.commentCount}
                    </span>
                    <span>{post.likeCount} appreciations</span>
                  </div>
                </article>
              ))}

              {feed.data?.data.items.length === 0 && (
                <div className="px-6 py-12 text-center">
                  <p className="text-sm font-medium text-plum">Your feed is quiet</p>
                  <p className="mt-1 text-sm text-muted">
                    Join a circle to see what people are sharing.
                  </p>
                  <Link href="/dashboard/circles" className="mt-4 inline-block">
                    <Button variant="secondary" size="sm">
                      Find a circle
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          </Card>

          {/* Side */}
          <div className="space-y-6">
            <Card>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-plum">Membership</h2>
                <Badge tone={isPlus ? "lavender" : "neutral"}>{isPlus ? "AuraPlus" : "Free"}</Badge>
              </div>
              <p className="mt-3 text-sm leading-6 text-muted">
                {isPlus
                  ? "You have access to guided activities, workshops and specialist booking when it opens."
                  : "All essential safety features are included. AuraPlus adds guided activities and specialist access."}
              </p>
              <p className="mt-3 text-xs text-muted">{data?.membership.pricingLabel}</p>
              <Link href="/dashboard/membership" className="mt-4 block">
                <Button variant="secondary" size="sm" className="w-full">
                  Manage membership
                </Button>
              </Link>
            </Card>

            <Card>
              <h2 className="text-sm font-semibold text-plum">Your circles</h2>
              <ul className="mt-3 space-y-2">
                {data?.circles.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/dashboard/circles/${c.slug}`}
                      className="flex items-center justify-between rounded-2xl px-3 py-2 text-sm text-ink/80 transition-colors hover:bg-lavender-50"
                    >
                      <span>{c.name}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-lavender-400" />
                    </Link>
                  </li>
                ))}
                {!data?.circles.length && (
                  <li className="text-sm text-muted">You haven&apos;t joined a circle yet.</li>
                )}
              </ul>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-plum">Private journal</h2>
                <Badge tone="neutral">Encrypted</Badge>
              </div>
              <p className="mt-3 text-sm leading-6 text-muted">
                Only you can read what you write. Not moderators, not administrators.
              </p>
              <Link href="/dashboard/journal" className="mt-4 block">
                <Button variant="secondary" size="sm" className="w-full">
                  Open journal
                </Button>
              </Link>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
