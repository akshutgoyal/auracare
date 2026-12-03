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
import { Avatar, Button, cn } from "@auracare/ui";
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
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <AuraMark size={40} />
          <p className="text-sm text-muted">Checking your access…</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const role = user.role as Role;
  const items = NAV.filter((item) => item.roles.includes(role));

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-64 shrink-0 border-r border-lavender-100 bg-white transition-transform lg:static lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-lavender-100 px-5">
          <Link href="/admin" className="flex items-center gap-2.5">
            <AuraMark size={30} />
            <div>
              <p className="font-display text-sm font-semibold leading-none text-plum">AuraCare</p>
              <p className="mt-1 text-[10px] uppercase tracking-wider text-muted">Control Panel</p>
            </div>
          </Link>
          <button
            type="button"
            className="rounded-lg p-1.5 text-muted hover:bg-lavender-50 lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex flex-col gap-0.5 overflow-y-auto p-3" aria-label="Admin sections">
          {items.map((item) => {
            const Icon = ICONS[item.icon];
            const active = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-lavender-50 text-lavender-800"
                    : "text-ink/70 hover:bg-lavender-50/60 hover:text-plum",
                )}
              >
                <Icon className={cn("h-4 w-4", active ? "text-lavender-600" : "text-muted")} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="absolute inset-x-0 bottom-0 border-t border-lavender-100 p-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-lilac/70 p-3">
            <Avatar name={user.displayName} src={user.avatarUrl} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-plum">{user.displayName}</p>
              <p className="text-[10px] text-muted">{ROLE_LABEL[role]}</p>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-white hover:text-danger"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {open && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-plum/20 backdrop-blur-sm lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-lavender-100 bg-white/80 px-4 backdrop-blur-lg sm:px-6">
          <button
            type="button"
            className="rounded-lg p-2 text-plum hover:bg-lavender-50 lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-plum">
              {items.find((i) => i.href === pathname)?.label ?? "Administration"}
            </p>
            <p className="text-[11px] text-muted">
              {role === "specialist"
                ? "Your own records only — no access to unrelated member accounts"
                : role === "moderator"
                  ? "Moderation access — no financial or journal data"
                  : "Full administrative access"}
            </p>
          </div>

          <span className="hidden rounded-full bg-lavender-50 px-3 py-1 text-[11px] font-medium text-lavender-700 sm:inline">
            {ROLE_LABEL[role]}
          </span>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
