"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartCard,
  DataTable,
  EmptyState,
  PageHeading,
  Skeleton,
  StatCard,
  StatusDot,
  formatDateTime,
  STATUS_LABEL,
  Badge,
} from "@auracare/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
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

  // Specialists land on their own workspace rather than the platform overview.
  if (user?.role === "specialist") {
    return (
      <div className="space-y-6">
        <PageHeading
          title="Specialist workspace"
          description="Manage your professional profile, availability and booked sessions. You only ever see your own records."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <a href="/admin/appointments" className="aura-card group transition-all hover:-translate-y-1 hover:shadow-glow">
            <span className="flex size-11 items-center justify-center rounded-xl bg-lavender-soft text-accent-foreground">
              <CalendarClock className="size-5" />
            </span>
            <h2 className="mt-4 font-display text-lg font-semibold text-foreground">Appointments</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Review upcoming sessions and manage your booking schedule.
            </p>
            <span className="aura-link mt-4">
              Open schedule
              <ArrowUpRight className="size-3.5" strokeWidth={2.5} />
            </span>
          </a>
          <a href="/admin/specialist-profile" className="aura-card group transition-all hover:-translate-y-1 hover:shadow-glow">
            <span className="flex size-11 items-center justify-center rounded-xl bg-sky-soft text-sky-strong">
              <ShieldCheck className="size-5" />
            </span>
            <h2 className="mt-4 font-display text-lg font-semibold text-foreground">My profile</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Update your qualifications, expertise and weekly availability.
            </p>
            <span className="aura-link mt-4">
              Edit profile
              <ArrowUpRight className="size-3.5" strokeWidth={2.5} />
            </span>
          </a>
        </div>
      </div>
    );
  }

  if (stats.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (stats.error) {
    return (
      <div className="space-y-6">
        <PageHeading title="Platform overview" />
        <div className="rounded-card border border-destructive/25 bg-destructive/5 p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
            <div>
              <p className="text-sm font-semibold text-destructive">
                Couldn&apos;t load dashboard data
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {(stats.error as Error).message}
              </p>
              <button
                type="button"
                onClick={() => void stats.refetch()}
                className="aura-btn-secondary mt-4 h-9 px-4 text-xs"
              >
                Try again
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const s = stats.data!.data;
  const a = analytics.data?.data;

  const membership = a?.memberships ?? [];
  const plusCount = membership.find((m) => m.tier === "plus")?.count ?? 0;
  const freeCount = membership.find((m) => m.tier === "free")?.count ?? 0;

  return (
    <div className="space-y-7">
      <PageHeading
        title="Platform overview"
        description={`Live figures read from the database · generated ${formatDateTime(s.generatedAt)}`}
        actions={
          <>
            {s.isDemonstrationData ? (
              <Badge tone="warning" className="gap-1.5">
                <Info className="size-3" />
                Demonstration data
              </Badge>
            ) : null}
            {!s.paymentsConnected ? (
              <Badge tone="neutral">Payments not connected</Badge>
            ) : null}
          </>
        }
      />

      {/* ── Community health ───────────────────────────────── */}
      <section aria-labelledby="kpi-people">
        <h2 id="kpi-people" className="aura-label-sm mb-3">
          People &amp; participation
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Registered users"
            value={s.totalUsers.toLocaleString("en-IN")}
            hint={`${s.minorUsers.toLocaleString("en-IN")} minor members`}
            icon={<Users className="size-5" />}
            trend={{ value: `${formatDateTime(s.generatedAt).split(",")[0]}`, direction: "flat" }}
          />
          <StatCard
            label="Active (30 days)"
            value={s.activeUsersLast30d.toLocaleString("en-IN")}
            hint="Signed in within the last 30 days"
            icon={<ArrowUpRight className="size-5" />}
            tone="sky"
          />
          <StatCard
            label="New registrations"
            value={s.newUsersLast30d.toLocaleString("en-IN")}
            hint="Created in the last 30 days"
            icon={<Sparkles className="size-5" />}
            tone="accent"
          />
          <StatCard
            label="Minor members"
            value={s.minorUsers.toLocaleString("en-IN")}
            hint="Age-isolated communities enforced"
            icon={<ShieldCheck className="size-5" />}
            tone="sky"
          />
        </div>
      </section>

      {/* ── Content & specialists ──────────────────────────── */}
      <section aria-labelledby="kpi-content">
        <h2 id="kpi-content" className="aura-label-sm mb-3">
          Content, care &amp; commerce
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="AuraCircles"
            value={s.totalCommunities.toLocaleString("en-IN")}
            hint={`${s.totalPosts.toLocaleString("en-IN")} posts across all circles`}
            icon={<MessageSquare className="size-5" />}
          />
          <StatCard
            label="Pending reports"
            value={s.pendingReports.toLocaleString("en-IN")}
            hint={s.pendingReports > 0 ? "Awaiting moderator review" : "Moderation queue is clear"}
            icon={
              s.pendingReports > 0 ? (
                <AlertTriangle className="size-5" />
              ) : (
                <CheckCircle2 className="size-5" />
              )
            }
            tone={s.pendingReports > 0 ? "warning" : "sky"}
          />
          <StatCard
            label="Verified specialists"
            value={s.verifiedSpecialists.toLocaleString("en-IN")}
            hint={
              s.verifiedSpecialists === 0
                ? "No credential-verified professionals yet"
                : `${s.totalAppointments} appointments booked`
            }
            icon={<ShieldCheck className="size-5" />}
            tone="sky"
          />
          <StatCard
            label="AuraPlus memberships"
            value={s.activePlusSubscriptions.toLocaleString("en-IN")}
            hint={`${freeCount.toLocaleString("en-IN")} free · ${plusCount.toLocaleString("en-IN")} plus`}
            icon={<Sparkles className="size-5" />}
            tone="accent"
          />
        </div>
      </section>

      {/* ── Financial honesty notice ───────────────────────── */}
      {s.revenueInr === null ? (
        <div className="flex items-start gap-3 rounded-lg border border-border bg-card p-4">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" />
          <p className="text-xs leading-relaxed text-muted-foreground">
            <strong className="font-semibold text-foreground">Revenue is reported as unavailable.</strong>{" "}
            No payment provider is connected and AuraPlus pricing is still to be announced. We never
            display invented financial figures.
          </p>
        </div>
      ) : (
        <StatCard
          label="Revenue"
          value={`₹${s.revenueInr.toLocaleString("en-IN")}`}
          hint="Collected through connected payment provider"
          icon={<Sparkles className="size-5" />}
          tone="sky"
        />
      )}

      {/* ── Charts ─────────────────────────────────────────── */}
      <div className="grid gap-5 xl:grid-cols-2">
        <ChartCard
          title="User growth"
          description="New registrations per day over the last 30 days"
        >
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
                <Tooltip contentStyle={TOOLTIP_STYLE} labelFormatter={(v) => `Date: ${v}`} />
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
        </ChartCard>

        <ChartCard title="Membership split" description="Free vs AuraPlus accounts">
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
        </ChartCard>

        <ChartCard
          title="Community activity"
          description="Posts and comments per AuraCircle"
          height={288}
        >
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
        </ChartCard>

        <ChartCard title="Moderation status" description="Reports by current review state" height={288}>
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
                    <Cell
                      key={i}
                      fill={STATUS_COLORS[entry.status] ?? CHART_COLORS[i % CHART_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <Skeleton className="h-full" />
          )}
        </ChartCard>
      </div>

      {/* ── Moderation queue preview ───────────────────────── */}
      <section aria-labelledby="queue">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 id="queue" className="aura-label-sm">
            Needs attention
          </h2>
          <a href="/admin/moderation" className="aura-link">
            Open moderation queue
            <ArrowUpRight className="size-3.5" strokeWidth={2.5} />
          </a>
        </div>
        {s.pendingReports === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="size-8" />}
            title="Nothing is waiting on you"
            description="There are no pending reports right now. New reports will appear here and in the moderation queue."
          />
        ) : (
          <div className="rounded-card border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <StatusDot tone="warning" />
              {s.pendingReports} report{s.pendingReports === 1 ? "" : "s"} awaiting review
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Review reported content in the moderation queue. Every decision is written to a
              tamper-evident audit chain.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
