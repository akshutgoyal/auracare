"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { PUBLIC_NAV } from "@auracare/config";
import { Button, cn } from "@auracare/ui";
import { useAuth } from "@/lib/auth";

export function AuraMark({ size = 36 }: { size?: number }) {
  return (
    <span
      className="relative flex shrink-0 items-center justify-center rounded-[0.7rem] bg-aura-primary shadow-soft"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" style={{ width: size * 0.6, height: size * 0.6 }} fill="none">
        <path
          d="M12 20.5c4.7-2.9 7.2-6.1 7.2-9.4a4.6 4.6 0 0 0-8.1-3 4.6 4.6 0 0 0-8.1 3c0 3.3 2.5 6.5 7.2 9.4a1.7 1.7 0 0 0 1.8 0Z"
          fill="white"
          fillOpacity="0.95"
        />
        <circle cx="12" cy="10.4" r="2.1" fill="#8264C8" />
      </svg>
    </span>
  );
}

function Logo() {
  return (
    <Link href="/" className="group flex shrink-0 items-center gap-2.5" aria-label="AuraCare home">
      <AuraMark />
      <span className="font-display text-[1.3rem] font-semibold leading-none tracking-tight text-foreground">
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
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  React.useEffect(() => setOpen(false), [pathname]);

  React.useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-50">
      <div
        className={cn(
          "border-b transition-all duration-300",
          scrolled
            ? "border-border/60 bg-background/85 backdrop-blur-xl"
            : "border-transparent bg-transparent",
        )}
      >
        <div className="aura-section flex h-16 items-center justify-between gap-3 sm:h-[4.5rem]">
          <Logo />

          {/* Centred pill nav, matching the reference treatment. */}
          <nav
            className="hidden items-center gap-0.5 rounded-full border border-border/70 bg-card/70 px-1.5 py-1.5 shadow-soft backdrop-blur-md lg:flex"
            aria-label="Main"
          >
            {PUBLIC_NAV.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="aura-nav-link"
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden shrink-0 items-center gap-1.5 lg:flex">
            {loading ? (
              <div className="h-10 w-36 animate-pulse rounded-full bg-muted" />
            ) : user ? (
              <Button asChild size="sm">
                <Link href="/dashboard">My dashboard</Link>
              </Button>
            ) : (
              <>
                <Link href="/login" className="aura-nav-link px-3.5">
                  Log in
                </Link>
                <Button asChild size="sm">
                  <Link href="/signup">
                    Explore AuraCare
                    <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                </Button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-lavender-soft lg:hidden"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border bg-background/95 backdrop-blur-xl lg:hidden">
          <nav className="aura-section flex flex-col gap-1 py-4" aria-label="Mobile">
            {PUBLIC_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  pathname === item.href
                    ? "bg-accent font-semibold text-accent-foreground"
                    : "text-muted-foreground hover:bg-muted",
                )}
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
              {user ? (
                <Button asChild>
                  <Link href="/dashboard">My dashboard</Link>
                </Button>
              ) : (
                <>
                  <Button asChild variant="secondary">
                    <Link href="/login">Log in</Link>
                  </Button>
                  <Button asChild>
                    <Link href="/signup">Get started free</Link>
                  </Button>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
