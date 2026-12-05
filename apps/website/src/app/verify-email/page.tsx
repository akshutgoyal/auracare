"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { AuthShell } from "@/components/auth-shell";

/**
 * Email verification landing page.
 *
 * The link in the verification email points here with a single-use token. It
 * verifies automatically on mount rather than asking for a button press: the
 * member already clicked a link to get here, so a second confirmation adds a
 * step without adding safety.
 *
 * The token is single-use, so a double mount (React Strict Mode in development,
 * or a refresh) would otherwise report "expired" for a link that just worked.
 * The request is therefore latched with a ref and the eventual state is
 * reported from the first result.
 */
function VerifyEmailInner() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [state, setState] = React.useState<"pending" | "verified" | "failed">("pending");
  const [message, setMessage] = React.useState<string>("");
  const started = React.useRef(false);

  React.useEffect(() => {
    // Deliberately no cleanup-cancel: React Strict Mode runs effects twice in
    // development, and cancelling the first request while the ref blocks the
    // second would leave the page stuck on "Confirming…" forever. The ref keeps
    // it to a single request; the pending promise may then settle normally.
    if (started.current) return;
    started.current = true;

    if (!token) {
      setState("failed");
      setMessage("This link is missing its token. Please request a new verification email.");
      return;
    }

    api
      .verifyEmail(token)
      .then(() => {
        setState("verified");
        setMessage("Your email is confirmed. You can now use every part of AuraCare.");
      })
      .catch((err) => {
        setState("failed");
        setMessage(
          err instanceof ApiClientError
            ? err.message
            : "We couldn't confirm this link. It may have expired.",
        );
      });
  }, [token]);

  if (state === "pending") {
    return (
      <div className="space-y-3" aria-live="polite">
        <div className="h-16 animate-pulse rounded-md bg-lavender-soft" />
        <p className="text-sm text-muted-foreground">Confirming your email…</p>
      </div>
    );
  }

  if (state === "verified") {
    return (
      <div className="space-y-4" aria-live="polite">
        <div className="rounded-md border border-sky-strong/25 bg-sky-soft/60 px-4 py-4 text-sm text-muted-foreground">
          {message}
        </div>
        <Link href="/dashboard">
          <Button className="w-full" size="lg">
            Go to my dashboard
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4" aria-live="polite">
      <div
        role="alert"
        className="rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive"
      >
        {message}
      </div>
      <Link href="/login">
        <Button variant="secondary" className="w-full">
          Sign in to request a new link
        </Button>
      </Link>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthShell
      title="Confirm your email"
      subtitle="This confirms the address on your account so you can recover it later."
      footer={
        <Link href="/login" className="font-medium text-accent-foreground hover:underline">
          Back to sign in
        </Link>
      }
    >
      <Suspense fallback={<div className="h-40 animate-pulse rounded-md bg-lavender-soft" />}>
        <VerifyEmailInner />
      </Suspense>
    </AuthShell>
  );
}
