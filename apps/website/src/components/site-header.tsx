"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import { ArrowRight, LogOut, Menu, X } from "lucide-react";
import { PUBLIC_NAV } from "@auracare/config";
import { AuraMark, Button, cn } from "@auracare/ui";
import { useAuth } from "@/lib/auth";

function Logo() {
  return (
    <Link href="/" className="group flex shrink-0 items-center gap-2.5" aria-label="AuraCare home">
      <AuraMark size={36} />
      <span className="font-display text-[1.45rem] font-semibold leading-none tracking-tight text-foreground">
        AuraCare
      </span>
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, signOut } = useAuth();
  const [open, setOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  /*
   * Signing out is asynchronous and must not leave the button looking inert while
   * it runs: the local session clears even when the network call fails, so the
   * only signal that something happened is this state.
   */
  const handleSignOut = React.useCallback(async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.push("/");
    } finally {
      setSigningOut(false);
    }
  }, [router, signOut]);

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
        {/*
          Matches the reference: a single flex row with `justify-between`, so the
          logo, nav and actions are laid out in sequence with equal gaps. Flex
          items cannot intrude on one another, so no overlap is possible at any
          width. The nav tightens its own padding between `lg` and `xl` so the
          three groups still fit at the narrowest desktop size, and the CTA
          shortens its label there for the same reason.
        */}
        <div className="aura-section flex h-16 items-center justify-between gap-4 sm:h-[4.5rem]">
          <div className="flex shrink-0 items-center">
            <Logo />
          </div>

          <nav
            className="hidden shrink-0 items-center gap-0.5 rounded-full border border-border/70 bg-card/70 px-1.5 py-1.5 shadow-soft backdrop-blur-md lg:flex"
            aria-label="Main"
          >
            {PUBLIC_NAV.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="aura-nav-link whitespace-nowrap px-2.5 text-[12.5px] xl:px-3.5 xl:text-[13px]"
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden shrink-0 items-center gap-1 lg:flex">
            {loading ? (
              <div className="h-10 w-36 animate-pulse rounded-full bg-muted" />
            ) : user ? (
              <>
                <Button asChild size="sm">
                  <Link href="/dashboard">My dashboard</Link>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="px-3"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  title="Log out"
                  aria-label="Log out"
                >
                  <LogOut className="size-4" aria-hidden />
                </Button>
              </>
            ) : (
              <>
                <Link href="/login" className="aura-nav-link px-2.5 text-[12.5px] xl:px-3.5 xl:text-[13px]">
                  Log in
                </Link>
                <Button asChild size="sm">
                  <Link href="/signup">
                    <span className="hidden xl:inline">Explore AuraCare</span>
                    <span className="xl:hidden">Get started</span>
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
            className="ml-auto flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-lavender-soft lg:hidden"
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
                <>
                  <Button asChild>
                    <Link href="/dashboard">My dashboard</Link>
                  </Button>
                  <Button variant="ghost" onClick={handleSignOut} disabled={signingOut}>
                    <LogOut className="size-4" aria-hidden />
                    {signingOut ? "Logging out…" : "Log out"}
                  </Button>
                </>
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
