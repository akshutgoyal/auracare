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

const CHART_COLORS = ["#8B7BD8", "#AE9AEC", "#CBBEF4", "#6B5BBF", "#E1DAF9"];
const STATUS_COLORS: Record<string, string> = {
  pending: "#D89B4A",
  under_review: "#8B7BD8",
  resolved: "#4C9A7A",
  escalated: "#C25B6B",
  dismissed: "#6E6786",
};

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
      <div className="rounded-3xl border border-lavender-100 bg-white p-8">
        <h1 className="font-display text-2xl font-semibold text-plum">Specialist workspace</h1>
        <p className="mt-2 text-sm text-muted">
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
      <div className="rounded-3xl border border-danger/20 bg-danger/5 p-6">
        <p className="text-sm font-medium text-danger">Couldn&apos;t load dashboard data.</p>
        <p className="mt-1 text-sm text-ink/70">{(stats.error as Error).message}</p>
      </div>
    );
  }

  const s = stats.data!.data;
  const a = analytics.data?.data;

  const statCards = [
    { label: "Total registered users", value: s.totalUsers, icon: Users, tone: "text-lavender-700" },
    { label: "Active (last 30 days)", value: s.activeUsersLast30d, icon: Users, tone: "text-success" },
    { label: "New registrations", value: s.newUsersLast30d, icon: Users, tone: "text-lavender-600" },
    { label: "Minor members", value: s.minorUsers, icon: ShieldCheck, tone: "text-warning" },
    { label: "Communities", value: s.totalCommunities, icon: MessageSquare, tone: "text-lavender-600" },
    { label: "Posts", value: s.totalPosts, icon: MessageSquare, tone: "text-lavender-600" },
    { label: "Pending reports", value: s.pendingReports, icon: AlertTriangle, tone: s.pendingReports > 0 ? "text-danger" : "text-success" },
    { label: "Verified specialists", value: s.verifiedSpecialists, icon: ShieldCheck, tone: "text-success" },
    { label: "Appointments", value: s.totalAppointments, icon: CalendarClock, tone: "text-lavender-600" },
    { label: "Upcoming sessions", value: s.upcomingAppointments, icon: CalendarClock, tone: "text-lavender-600" },
    { label: "Active AuraPlus", value: s.activePlusSubscriptions, icon: Sparkles, tone: "text-lavender-700" },
    // Revenue is shown only when payments genuinely exist
    {
      label: "Revenue",
      value: s.revenueInr === null ? "—" : `₹${s.revenueInr.toLocaleString("en-IN")}`,
      icon: Sparkles,
      tone: s.revenueInr === null ? "text-muted" : "text-success",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-plum">
            Platform overview
          </h1>
          <p className="mt-1 text-sm text-muted">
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
          <Card key={card.label} className="!p-5">
            <div className="flex items-start justify-between">
              <p className="text-xs font-medium text-muted">{card.label}</p>
              <card.icon className={`h-4 w-4 ${card.tone}`} />
            </div>
            <p className="mt-3 font-display text-2xl font-semibold text-plum">{card.value}</p>
          </Card>
        ))}
      </div>

      {s.revenueInr === null && (
        <div className="flex items-start gap-3 rounded-2xl border border-lavender-100 bg-white p-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-lavender-500" />
          <p className="text-xs leading-5 text-muted">
            Revenue is reported as unavailable because no payment provider is connected. AuraPlus
            pricing is still to be announced. We never display invented financial figures.
          </p>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <h2 className="text-sm font-semibold text-plum">User growth (30 days)</h2>
          <p className="mt-1 text-xs text-muted">New registrations per day</p>
          <div className="mt-5 h-64">
            {a ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={a.userGrowth}>
                  <CartesianGrid stroke="#F1EEFA" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: "#6E6786" }}
                    tickFormatter={(v: string) => v.slice(5)}
                    interval={Math.max(0, Math.floor(a.userGrowth.length / 6) - 1)}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis tick={{ fontSize: 10, fill: "#6E6786" }} allowDecimals={false} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, border: "1px solid #E1DAF9", fontSize: 12 }}
                    labelFormatter={(v) => `Date: ${v}`}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    name="New users"
                    stroke="#8B7BD8"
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
          <h2 className="text-sm font-semibold text-plum">Membership split</h2>
          <p className="mt-1 text-xs text-muted">Free vs AuraPlus accounts</p>
          <div className="mt-5 h-64">
            {a ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={a.memberships.map((m) => ({
                      name: m.tier === "plus" ? "AuraPlus" : "Free",
                      value: m.count,
                    }))}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={56}
                    outerRadius={84}
                    paddingAngle={3}
                  >
                    {a.memberships.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #E1DAF9", fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <Skeleton className="h-full" />
            )}
          </div>
        </Card>

        <Card>
          <h2 className="text-sm font-semibold text-plum">Community activity</h2>
          <p className="mt-1 text-xs text-muted">Posts and comments per community</p>
          <div className="mt-5 h-72">
            {a ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={a.communityActivity} layout="vertical" margin={{ left: 8 }}>
                  <CartesianGrid stroke="#F1EEFA" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10, fill: "#6E6786" }} allowDecimals={false} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="community"
                    width={130}
                    tick={{ fontSize: 10, fill: "#3A3350" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #E1DAF9", fontSize: 12 }} />
                  <Bar dataKey="posts" name="Posts" fill="#8B7BD8" radius={[0, 6, 6, 0]} />
                  <Bar dataKey="comments" name="Comments" fill="#CBBEF4" radius={[0, 6, 6, 0]} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <Skeleton className="h-full" />
            )}
          </div>
        </Card>

        <Card>
          <h2 className="text-sm font-semibold text-plum">Moderation status</h2>
          <p className="mt-1 text-xs text-muted">Reports by current state</p>
          <div className="mt-5 h-72">
            {a ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={a.moderation}>
                  <CartesianGrid stroke="#F1EEFA" vertical={false} />
                  <XAxis
                    dataKey="status"
                    tick={{ fontSize: 10, fill: "#6E6786" }}
                    tickFormatter={(v: string) => STATUS_LABEL[v] ?? v}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis tick={{ fontSize: 10, fill: "#6E6786" }} allowDecimals={false} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #E1DAF9", fontSize: 12 }} />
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
