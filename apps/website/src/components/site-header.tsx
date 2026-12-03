"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { PUBLIC_NAV } from "@auracare/config";
import { Button } from "@auracare/ui";
import { useAuth } from "@/lib/auth";

function Logo() {
  return (
    <Link href="/" className="group flex items-center gap-2.5" aria-label="AuraCare home">
      <span className="relative flex size-9 items-center justify-center rounded-xl bg-aura-primary shadow-soft transition-transform duration-300 group-hover:-rotate-6">
        <svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden>
          <path
            d="M12 20.5c4.7-2.9 7.2-6.1 7.2-9.4a4.6 4.6 0 0 0-8.1-3 4.6 4.6 0 0 0-8.1 3c0 3.3 2.5 6.5 7.2 9.4a1.7 1.7 0 0 0 1.8 0Z"
            fill="white"
            fillOpacity="0.95"
          />
          <circle cx="12" cy="10.4" r="2.1" fill="#8264C8" />
        </svg>
      </span>
      <span className="font-display text-[1.35rem] font-semibold leading-none tracking-tight text-foreground">
        Aura<span className="text-aura">Care</span>
      </span>
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const [open, setOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  React.useEffect(() => setOpen(false), [pathname]);

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled ? "border-b border-border/70 bg-background/80 backdrop-blur-xl" : "bg-transparent"
      }`}
    >
      <div className="aura-section flex h-16 items-center justify-between gap-4 sm:h-18">
        <Logo />

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {PUBLIC_NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "text-accent-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {active && (
                  <span
                    aria-hidden
                    className="absolute inset-0 -z-10 rounded-full bg-lavender-soft"
                  />
                )}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {loading ? (
            <div className="h-10 w-40 animate-pulse rounded-full bg-muted" />
          ) : user ? (
            <Button size="sm" onClick={() => (window.location.href = "/dashboard")}>
              My dashboard
            </Button>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => (window.location.href = "/login")}
              >
                Log in
              </Button>
              <Button size="sm" onClick={() => (window.location.href = "/signup")}>
                Get started
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
          className="flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground lg:hidden"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
            {open ? (
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
            )}
          </svg>
        </button>
      </div>

      {open && (
        <div className="border-t border-border bg-background/95 backdrop-blur-xl lg:hidden">
          <nav className="aura-section flex flex-col gap-1 py-4" aria-label="Mobile">
            {PUBLIC_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-md px-3 py-2.5 text-sm font-medium ${
                  pathname === item.href
                    ? "bg-lavender-soft text-accent-foreground"
                    : "text-muted-foreground"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
              {user ? (
                <Button onClick={() => (window.location.href = "/dashboard")}>My dashboard</Button>
              ) : (
                <>
                  <Button variant="secondary" onClick={() => (window.location.href = "/login")}>
                    Log in
                  </Button>
                  <Button onClick={() => (window.location.href = "/signup")}>Get started</Button>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
