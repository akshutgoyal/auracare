"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BarChart3,
  Bell,
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessagesSquare,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Users,
} from "lucide-react";
import { Avatar, cn } from "@auracare/ui";
import { useAuth } from "@/lib/auth";
import { AuraMark } from "./aura-mark";

type Role = "super_admin" | "moderator" | "specialist";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Role[];
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

/**
 * Navigation is role-aware. This is convenience only — the API independently
 * enforces every permission on the server.
 */
const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      {
        href: "/admin",
        label: "Dashboard",
        icon: LayoutDashboard,
        roles: ["super_admin", "moderator", "specialist"],
      },
    ],
  },
  {
    title: "Community",
    items: [
      { href: "/admin/users", label: "Members", icon: Users, roles: ["super_admin", "moderator"] },
      {
        href: "/admin/communities",
        label: "AuraCircles",
        icon: MessagesSquare,
        roles: ["super_admin", "moderator"],
      },
      {
        href: "/admin/moderation",
        label: "Moderation",
        icon: ShieldAlert,
        roles: ["super_admin", "moderator"],
      },
      {
        /*
         * Specialist↔member chat is readable by the safeguarding team. Listed
         * under Community because that is where a moderator would look when
         * investigating a report about a specialist.
         */
        href: "/admin/conversations",
        label: "Conversations",
        icon: MessagesSquare,
        roles: ["super_admin", "moderator"],
      },
      { href: "/admin/points", label: "AuraPoints", icon: Award, roles: ["super_admin"] },
    ],
  },
  {
    title: "Care",
    items: [
      {
        href: "/admin/specialists",
        label: "Specialists",
        icon: Stethoscope,
        roles: ["super_admin"],
      },
      {
        href: "/admin/appointments",
        label: "Appointments",
        icon: CalendarClock,
        roles: ["super_admin", "specialist"],
      },
      {
        href: "/admin/specialist-profile",
        label: "My profile",
        icon: Stethoscope,
        roles: ["specialist"],
      },
      {
        href: "/admin/messages",
        label: "Messages",
        icon: MessagesSquare,
        roles: ["specialist"],
      },
    ],
  },
  {
    title: "Platform",
    items: [
      { href: "/admin/memberships", label: "AuraPlus", icon: Sparkles, roles: ["super_admin"] },
      { href: "/admin/workshops", label: "Workshops", icon: CalendarDays, roles: ["super_admin"] },
      { href: "/admin/surveys", label: "Survey analytics", icon: BarChart3, roles: ["super_admin"] },
      { href: "/admin/content", label: "Website content", icon: FileText, roles: ["super_admin"] },
      { href: "/admin/notifications", label: "Notifications", icon: Bell, roles: ["super_admin"] },
    ],
  },
];

const ROLE_LABEL: Record<Role, string> = {
  super_admin: "Super Admin",
  moderator: "Moderator",
  specialist: "Specialist",
};

const ROLE_SCOPE: Record<Role, string> = {
  specialist: "Your own records only — no access to unrelated member accounts",
  moderator: "Moderation access — no financial or journal data",
  super_admin: "Full administrative access",
};

function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = React.useState(false);

  React.useEffect(() => {
    setCollapsed(window.localStorage.getItem("auracare:admin:sidebar") === "collapsed");
  }, []);

  const toggle = React.useCallback(() => {
    setCollapsed((current) => {
      const next = !current;
      window.localStorage.setItem("auracare:admin:sidebar", next ? "collapsed" : "expanded");
      return next;
    });
  }, []);

  return { collapsed, toggle };
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const { collapsed, toggle } = useSidebarCollapsed();

  const isLogin = pathname === "/login";

  React.useEffect(() => {
    if (!loading && !user && !isLogin) router.replace("/login");
  }, [loading, user, isLogin, router]);

  React.useEffect(() => setMobileOpen(false), [pathname]);

  if (isLogin) return <>{children}</>;

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <AuraMark size={40} />
          <p className="text-sm text-muted-foreground">Checking your access…</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const role = user.role as Role;
  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.roles.includes(role)),
  })).filter((group) => group.items.length > 0);

  const current = groups.flatMap((g) => g.items).find((item) =>
    item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href),
  );

  return (
    <div className="flex min-h-dvh bg-muted/40">
      {/* ── Sidebar ─────────────────────────────────────────── */}
      {/*
        Off-canvas on mobile, pinned on desktop. `lg:sticky` alone is not
        enough: the parent is a flex row, so the default `stretch` alignment
        would size the sidebar to the full container height and it would have
        no room to travel. `lg:self-start` plus `lg:h-dvh` gives it exactly
        viewport height, so the document scrolls past it while its own nav
        list scrolls independently inside the fixed footer.
      */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[16.5rem] shrink-0 flex-col border-r border-border bg-card transition-all duration-300 lg:sticky lg:top-0 lg:bottom-auto lg:h-dvh lg:self-start lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          collapsed && "lg:w-[4.6rem]",
        )}
        aria-label="Admin navigation"
      >
        <div
          className={cn(
            "flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border px-4",
            collapsed && "lg:justify-center lg:px-0",
          )}
        >
          <Link
            href="/admin"
            className="flex min-w-0 items-center gap-2.5"
            aria-label="AuraCare control panel"
          >
            <AuraMark size={32} />
            <span className={cn("min-w-0", collapsed && "lg:hidden")}>
              <span className="block font-display text-sm font-semibold leading-none text-foreground">
                AuraCare
              </span>
              <span className="mt-1 block text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                Control panel
              </span>
            </span>
          </Link>
          <button
            type="button"
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-lavender-soft lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <ChevronLeft className="size-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4 aura-scroll-hide" aria-label="Sections">
          {groups.map((group) => (
            <div key={group.title}>
              <p
                className={cn(
                  "mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground",
                  collapsed && "lg:hidden",
                )}
              >
                {group.title}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/admin"
                      ? pathname === "/admin"
                      : pathname.startsWith(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        title={collapsed ? item.label : undefined}
                        className={cn(
                          "aura-side-link",
                          collapsed && "lg:justify-center lg:px-0",
                          active
                            ? "bg-accent font-semibold text-accent-foreground"
                            : "text-muted-foreground hover:bg-lavender-soft/60 hover:text-foreground",
                        )}
                      >
                        {active ? (
                          <span
                            aria-hidden
                            className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-aura-primary"
                          />
                        ) : null}
                        <Icon
                          className={cn(
                            "size-4 shrink-0",
                            active ? "text-primary" : "text-muted-foreground",
                          )}
                        />
                        <span className={cn("truncate", collapsed && "lg:hidden")}>
                          {item.label}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-border p-3">
          <div
            className={cn(
              "flex items-center gap-2.5 rounded-lg bg-muted/70 p-2.5",
              collapsed && "lg:flex-col lg:gap-2 lg:p-1.5",
            )}
          >
            <Avatar name={user.displayName} src={user.avatarUrl} size="sm" />
            <div className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>
              <p className="truncate text-xs font-semibold text-foreground">{user.displayName}</p>
              <p className="truncate text-[10px] text-muted-foreground">{ROLE_LABEL[role]}</p>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-card hover:text-destructive"
              aria-label="Sign out"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-ink/25 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ── Main ────────────────────────────────────────────── */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-card/85 px-4 backdrop-blur-xl sm:px-6">
          <button
            type="button"
            className="rounded-lg p-2 text-foreground transition-colors hover:bg-lavender-soft lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>

          <button
            type="button"
            onClick={toggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden rounded-lg p-2 text-muted-foreground transition-colors hover:bg-lavender-soft hover:text-foreground lg:block"
          >
            {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
          </button>

          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-sm font-semibold text-foreground">
              {current?.label ?? "Administration"}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">{ROLE_SCOPE[role]}</p>
          </div>

          <span className="hidden shrink-0 rounded-full border border-border bg-lavender-soft px-3 py-1 text-[11px] font-semibold text-accent-foreground sm:inline">
            {ROLE_LABEL[role]}
          </span>
        </header>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
