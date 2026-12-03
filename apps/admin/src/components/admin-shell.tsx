"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BarChart3,
  Bell,
  CalendarClock,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessagesSquare,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import { Avatar, cn } from "@auracare/ui";
import { useAuth } from "@/lib/auth";
import { AuraMark } from "./aura-mark";

const ICONS = {
  LayoutDashboard,
  Users,
  MessagesSquare,
  ShieldAlert,
  Stethoscope,
  CalendarClock,
  Sparkles,
  BarChart3,
  Award,
  FileText,
  Bell,
} as const;

type Role = "super_admin" | "moderator" | "specialist";

interface NavItem {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  roles: Role[];
}

/**
 * Navigation is role-aware. This is convenience only — the API independently
 * enforces every permission on the server.
 */
const NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: "LayoutDashboard", roles: ["super_admin", "moderator"] },
  { href: "/admin/users", label: "Users", icon: "Users", roles: ["super_admin", "moderator"] },
  { href: "/admin/communities", label: "AuraCircles", icon: "MessagesSquare", roles: ["super_admin", "moderator"] },
  { href: "/admin/moderation", label: "Moderation", icon: "ShieldAlert", roles: ["super_admin", "moderator"] },
  { href: "/admin/specialists", label: "Specialists", icon: "Stethoscope", roles: ["super_admin"] },
  { href: "/admin/appointments", label: "Appointments", icon: "CalendarClock", roles: ["super_admin", "specialist"] },
  { href: "/admin/memberships", label: "AuraPlus", icon: "Sparkles", roles: ["super_admin"] },
  { href: "/admin/surveys", label: "Survey Analytics", icon: "BarChart3", roles: ["super_admin"] },
  { href: "/admin/points", label: "AuraPoints", icon: "Award", roles: ["super_admin"] },
  { href: "/admin/content", label: "Website Content", icon: "FileText", roles: ["super_admin"] },
  { href: "/admin/notifications", label: "Notifications", icon: "Bell", roles: ["super_admin"] },
  { href: "/admin/specialist-profile", label: "My Profile", icon: "Stethoscope", roles: ["specialist"] },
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

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, signOut } = useAuth();
  const [open, setOpen] = React.useState(false);

  const isLogin = pathname === "/login";

  React.useEffect(() => {
    if (!loading && !user && !isLogin) router.replace("/login");
  }, [loading, user, isLogin, router]);

  React.useEffect(() => setOpen(false), [pathname]);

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
  const items = NAV.filter((item) => item.roles.includes(role));

  return (
    <div className="flex min-h-dvh bg-background">
      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-border bg-card transition-transform duration-300 lg:static lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          <Link href="/admin" className="flex items-center gap-2.5">
            <AuraMark size={30} />
            <div>
              <p className="font-display text-sm font-semibold leading-none text-foreground">
                AuraCare
              </p>
              <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                Control Panel
              </p>
            </div>
          </Link>
          <button
            type="button"
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-lavender-soft lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-3" aria-label="Admin sections">
          {items.map((item) => {
            const Icon = ICONS[item.icon];
            const active =
              pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-all",
                  active
                    ? "bg-lavender-soft text-accent-foreground"
                    : "text-muted-foreground hover:bg-lavender-soft/60 hover:text-foreground",
                )}
              >
                {active && (
                  <span
                    aria-hidden
                    className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-aura-primary"
                  />
                )}
                <Icon
                  className={cn(
                    "size-4 shrink-0 transition-colors",
                    active ? "text-primary" : "text-muted-foreground group-hover:text-primary",
                  )}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-border p-3">
          <div className="flex items-center gap-2.5 rounded-md bg-aura-soft p-3">
            <Avatar name={user.displayName} src={user.avatarUrl} size="sm" />
            <div className="min-w-0 flex-1">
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

      {open && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-ink/25 backdrop-blur-sm lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur-xl sm:px-6">
          <button
            type="button"
            className="rounded-lg p-2 text-foreground transition-colors hover:bg-lavender-soft lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>

          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-sm font-semibold text-foreground">
              {items.find((i) => i.href === pathname)?.label ?? "Administration"}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">{ROLE_SCOPE[role]}</p>
          </div>

          <span className="hidden shrink-0 rounded-full border border-border bg-lavender-soft px-3 py-1 text-[11px] font-semibold text-accent-foreground sm:inline">
            {ROLE_LABEL[role]}
          </span>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
