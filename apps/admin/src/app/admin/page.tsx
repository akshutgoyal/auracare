"use client";

import { useQuery } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  PieChart,
  Pie,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge, Card, Skeleton, formatDateTime, STATUS_LABEL } from "@auracare/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  AlertTriangle,
  CalendarClock,
  Info,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";

/* Chart palette mirrors the brand gradient: violet → lavender → sky. */
const CHART_COLORS = ["#755DC0", "#9B8AD8", "#BBACEB", "#4284C5", "#ADD7F4"];
const STATUS_COLORS: Record<string, string> = {
  pending: "#D89B4A",
  under_review: "#755DC0",
  resolved: "#3080BC",
  escalated: "#DE3A46",
  dismissed: "#60607A",
};
const AXIS = { fontSize: 10, fill: "#60607A" } as const;
const GRID = "#EFEDF8";
const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: "1px solid #E5E2F2",
  fontSize: 12,
  boxShadow: "0 12px 40px -18px rgba(117,93,192,0.35)",
} as const;

export default function AdminOverviewPage() {
  const { token, user } = useAuth();

  const stats = useQuery({
    queryKey: ["admin-stats"],
    queryFn: () => api.stats(token!),
    enabled: Boolean(token),
    refetchInterval: 60_000,
  });

  const analytics = useQuery({
    queryKey: ["admin-analytics"],
    queryFn: () => api.analytics(token!),
    enabled: Boolean(token),
  });

  // Specialists land on their own dashboard
  if (user?.role === "specialist") {
    return (
      <div className="rounded-card border border-border bg-card p-8">
        <h1 className="font-display text-2xl font-semibold text-foreground">Specialist workspace</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Use <strong>Appointments</strong> to manage your schedule and{" "}
          <strong>My Profile</strong> to update availability.
        </p>
      </div>
    );
  }

  if (stats.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  if (stats.error) {
    return (
      <div className="rounded-card border border-destructive/25 bg-destructive/5 p-6">
        <p className="text-sm font-medium text-destructive">Couldn&apos;t load dashboard data.</p>
        <p className="mt-1 text-sm text-muted-foreground">{(stats.error as Error).message}</p>
      </div>
    );
  }

  const s = stats.data!.data;
  const a = analytics.data?.data;

  const statCards = [
    { label: "Total registered users", value: s.totalUsers, icon: Users, tone: "text-accent-foreground" },
    { label: "Active (last 30 days)", value: s.activeUsersLast30d, icon: Users, tone: "text-sky-strong" },
    { label: "New registrations", value: s.newUsersLast30d, icon: Users, tone: "text-primary" },
    { label: "Minor members", value: s.minorUsers, icon: ShieldCheck, tone: "text-secondary-foreground" },
    { label: "Communities", value: s.totalCommunities, icon: MessageSquare, tone: "text-primary" },
    { label: "Posts", value: s.totalPosts, icon: MessageSquare, tone: "text-primary" },
    { label: "Pending reports", value: s.pendingReports, icon: AlertTriangle, tone: s.pendingReports > 0 ? "text-destructive" : "text-sky-strong" },
    { label: "Verified specialists", value: s.verifiedSpecialists, icon: ShieldCheck, tone: "text-sky-strong" },
    { label: "Appointments", value: s.totalAppointments, icon: CalendarClock, tone: "text-primary" },
    { label: "Upcoming sessions", value: s.upcomingAppointments, icon: CalendarClock, tone: "text-primary" },
    { label: "Active AuraPlus", value: s.activePlusSubscriptions, icon: Sparkles, tone: "text-accent-foreground" },
    // Revenue is shown only when payments genuinely exist
    {
      label: "Revenue",
      value: s.revenueInr === null ? "—" : `₹${s.revenueInr.toLocaleString("en-IN")}`,
      icon: Sparkles,
      tone: s.revenueInr === null ? "text-muted-foreground" : "text-sky-strong",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.7rem]">
            Platform overview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live figures from the database · updated {formatDateTime(s.generatedAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {s.isDemonstrationData && (
            <Badge tone="warning" className="gap-1.5">
              <Info className="h-3 w-3" />
              Demonstration data in this environment
            </Badge>
          )}
          {!s.paymentsConnected && (
            <Badge tone="neutral">Payments not connected · revenue unavailable</Badge>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => (
          <Card key={card.label} className="p-5">
            <div className="flex items-start justify-between">
              <p className="text-xs font-medium text-muted-foreground">{card.label}</p>
              <card.icon className={`h-4 w-4 ${card.tone}`} />
            </div>
            <p className="mt-3 font-display text-2xl font-semibold text-foreground">{card.value}</p>
          </Card>
        ))}
      </div>

      {s.revenueInr === null && (
        <div className="flex items-start gap-3 rounded-md border border-border bg-card p-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Revenue is reported as unavailable because no payment provider is connected. AuraPlus
            pricing is still to be announced. We never display invented financial figures.
          </p>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <h2 className="font-display text-base font-semibold text-foreground">User growth (30 days)</h2>
          <p className="mt-1 text-xs text-muted-foreground">New registrations per day</p>
          <div className="mt-5 h-64">
            {a ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={a.userGrowth}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={AXIS}
                    tickFormatter={(v: string) => v.slice(5)}
                    interval={Math.max(0, Math.floor(a.userGrowth.length / 6) - 1)}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis tick={AXIS} allowDecimals={false} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    labelFormatter={(v) => `Date: ${v}`}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    name="New users"
                    stroke="#755DC0"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <Skeleton className="h-full" />
            )}
          </div>
        </Card>

        <Card>
          <h2 className="font-display text-base font-semibold text-foreground">Membership split</h2>
          <p className="mt-1 text-xs text-muted-foreground">Free vs AuraPlus accounts</p>
          <div className="mt-5 h-64">
            {a ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart margin={{ top: 4, right: 8, bottom: 4, left: 8 }}>
                  <Pie
                    data={a.memberships.map((m) => ({
                      name: m.tier === "plus" ? "AuraPlus" : "Free",
                      value: m.count,
                    }))}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="46%"
                    innerRadius="48%"
                    outerRadius="72%"
                    paddingAngle={3}
                    stroke="none"
                  >
                    {a.memberships.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <Skeleton className="h-full" />
            )}
          </div>
        </Card>

        <Card>
          <h2 className="font-display text-base font-semibold text-foreground">Community activity</h2>
          <p className="mt-1 text-xs text-muted-foreground">Posts and comments per community</p>
          <div className="mt-5 h-72">
            {a ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={a.communityActivity} layout="vertical" margin={{ left: 8 }}>
                  <CartesianGrid stroke={GRID} horizontal={false} />
                  <XAxis type="number" tick={AXIS} allowDecimals={false} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="community"
                    width={130}
                    tick={AXIS}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="posts" name="Posts" fill="#755DC0" radius={[0, 6, 6, 0]} />
                  <Bar dataKey="comments" name="Comments" fill="#BBACEB" radius={[0, 6, 6, 0]} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <Skeleton className="h-full" />
            )}
          </div>
        </Card>

        <Card>
          <h2 className="font-display text-base font-semibold text-foreground">Moderation status</h2>
          <p className="mt-1 text-xs text-muted-foreground">Reports by current state</p>
          <div className="mt-5 h-72">
            {a ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={a.moderation}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis
                    dataKey="status"
                    tick={AXIS}
                    tickFormatter={(v: string) => STATUS_LABEL[v] ?? v}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis tick={AXIS} allowDecimals={false} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {a.moderation.map((entry, i) => (
                      <Cell key={i} fill={STATUS_COLORS[entry.status] ?? CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <Skeleton className="h-full" />
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
