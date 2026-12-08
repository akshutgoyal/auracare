"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AuraBlob,
  AuraIconTile,
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
  SUPPORT_PREFERENCE_SHORT,
  relativeTime,
} from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { AvatarUploader } from "@/components/avatar-uploader";
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CalendarDays,
  Ear,
  Lock,
  MessageCircle,
  Sparkles,
  Sun,
  Users,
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
        <div className="mt-6 grid gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  const data = dashboard.data?.data;
  const isPlus = data?.membership.tier === "plus";

  const stats = [
    {
      label: "Circles",
      value: data?.circlesJoined ?? 0,
      hint: "communities joined",
      icon: Users,
      tone: "lavender" as const,
    },
    {
      label: "AuraPoints",
      value: data?.auraPoints ?? 0,
      hint: "earned for kindness",
      icon: Sparkles,
      tone: "sky" as const,
    },
    {
      label: "Sessions",
      value: data?.appointments.upcomingCount ?? 0,
      hint: "upcoming appointments",
      icon: CalendarClock,
      tone: "accent" as const,
    },
    {
      label: "AuraCheck",
      value: data?.auraCheck.checkedInToday ? "Done" : "—",
      hint: data?.auraCheck.lastCheckInAt
        ? `last ${relativeTime(data.auraCheck.lastCheckInAt)}`
        : "no check-ins yet",
      icon: Sun,
      tone: "lavender" as const,
    },
  ];

  return (
    <div className="relative overflow-hidden">
      <AuraBlob className="-left-40 -top-32 size-[30rem] bg-lavender opacity-40" />
      <AuraBlob className="-right-32 top-20 size-[26rem] bg-sky opacity-40" />

      <div className="aura-section relative py-12">
        {/* Welcome */}
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <AvatarUploader />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                {new Date().toLocaleDateString("en-IN", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </p>
              <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-foreground">
                Welcome back,{" "}
                <em className="text-aura italic">{user.displayName.split(" ")[0]}</em>
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {data?.auraCheck.checkedInToday
                  ? "You've already checked in today. No rush — you can return anytime."
                  : "Whenever you're ready, your circles are here."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href="/dashboard/appointments">
                <CalendarClock className="size-4" />
                Sessions
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href="/dashboard/messages">
                <MessageCircle className="size-4" />
                Messages
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href="/dashboard/workshops">
                <CalendarDays className="size-4" />
                Workshops
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href="/dashboard/notifications">
                <Bell className="size-4" />
                {data?.unreadNotifications ? `${data.unreadNotifications} new` : "Notifications"}
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/dashboard/checkin">
                <Sun className="size-4" />
                Check in
              </Link>
            </Button>
          </div>
        </div>

        {dashboard.error instanceof ApiClientError && (
          <Alert tone="error" className="mt-6">
            {dashboard.error.message}
          </Alert>
        )}

        {/* Stats */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <Card key={stat.label} className="p-5">
              <div className="flex items-center justify-between">
                <AuraIconTile tone={stat.tone} className="size-9 rounded-xl">
                  <stat.icon className="size-4" />
                </AuraIconTile>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {stat.label}
                </span>
              </div>
              <p className="mt-4 font-display text-3xl font-semibold text-foreground">
                {stat.value}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">{stat.hint}</p>
            </Card>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.45fr_1fr]">
          {/* Feed */}
          <Card className="overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <h2 className="font-display text-base font-semibold text-foreground">
                Recent in your circles
              </h2>
              <Link
                href="/dashboard/circles"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Browse circles
              </Link>
            </div>

            <div className="divide-y divide-border">
              {feed.isLoading &&
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="px-6 py-5">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="mt-3 h-5 w-64" />
                    <Skeleton className="mt-2 h-4 w-full" />
                  </div>
                ))}

              {feed.data?.data.items.map((post) => (
                <article
                  key={post.id}
                  className="px-6 py-5 transition-colors hover:bg-lavender-soft/40"
                >
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-semibold text-accent-foreground">
                      {post.communityName}
                    </span>
                    <span aria-hidden>·</span>
                    <span>{relativeTime(post.createdAt)}</span>
                  </div>
                  <h3 className="mt-1.5 font-display text-[15px] font-semibold text-foreground">
                    {post.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
                    {post.body}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1 rounded-full bg-lavender-soft px-2 py-0.5 font-semibold text-accent-foreground">
                      <Ear className="size-3" />
                      {SUPPORT_PREFERENCE_SHORT[post.supportPreference]}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="size-3.5" />
                      {post.commentCount}
                    </span>
                    <span>{post.likeCount} appreciations</span>
                  </div>
                </article>
              ))}

              {feed.data?.data.items.length === 0 && (
                <div className="px-6 py-10">
                  <EmptyState
                    title="Your feed is quiet"
                    description="Join a circle to see what people are sharing."
                    action={
                      <Button asChild variant="secondary" size="sm">
                        <Link href="/dashboard/circles">Find a circle</Link>
                      </Button>
                    }
                  />
                </div>
              )}
            </div>
          </Card>

          {/* Sidebar */}
          <div className="space-y-5">
            <Card>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-foreground">
                  Membership
                </h2>
                <Badge tone={isPlus ? "lavender" : "neutral"}>{isPlus ? "AuraPlus" : "Free"}</Badge>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {isPlus
                  ? "You have access to guided activities, workshops and specialist booking when it opens."
                  : "All essential safety features are included. AuraPlus adds guided activities and specialist access."}
              </p>
              <p className="mt-3 text-xs text-muted-foreground">{data?.membership.pricingLabel}</p>
              <Button asChild variant="secondary" size="sm" className="mt-4 w-full">
                <Link href="/dashboard/membership">Manage membership</Link>
              </Button>
            </Card>

            <Card>
              <h2 className="font-display text-base font-semibold text-foreground">
                Your circles
              </h2>
              <ul className="mt-3 space-y-1">
                {data?.circles.map((c) => (
                  <li key={c.id}>
                    <Link
                      href="/dashboard/circles"
                      className="flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm text-foreground/80 transition-colors hover:bg-lavender-soft"
                    >
                      <span className="truncate">{c.name}</span>
                      <ArrowRight className="size-3.5 shrink-0 text-primary" />
                    </Link>
                  </li>
                ))}
                {!data?.circles.length && (
                  <li className="px-3 py-2 text-sm text-muted-foreground">
                    You haven&apos;t joined a circle yet.
                  </li>
                )}
              </ul>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-foreground">
                  Private journal
                </h2>
                <Badge tone="neutral">
                  <Lock className="size-3" />
                  Encrypted
                </Badge>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Only you can read what you write. Not moderators, not administrators.
              </p>
              <Button asChild variant="secondary" size="sm" className="mt-4 w-full">
                <Link href="/dashboard/journal">Open journal</Link>
              </Button>
            </Card>

            <Card>
              <h2 className="font-display text-base font-semibold text-foreground">
                Privacy &amp; account
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Control your data and, if you ever need to, delete your account. You never
                have to explain why.
              </p>
              <Button asChild variant="secondary" size="sm" className="mt-4 w-full">
                <Link href="/dashboard/settings">Manage account</Link>
              </Button>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
