"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { AuthShell } from "@/components/auth-shell";

/**
 * Guardian consent landing page.
 *
 * Deliberately does not grant consent on load, unlike the email-verification
 * page. Verification is idempotent and harmless to repeat, whereas consent is a
 * legal record made on a child's behalf: the guardian must read what they are
 * agreeing to and act. Opening the link only reveals the request.
 *
 * The guardian is a third party with no AuraCare account, so the page shows only
 * the member's display name and the scope of the account — never the member's
 * email, date of birth or age band.
 */
function GuardianConsentInner() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";

  const [state, setState] = React.useState<
    "loading" | "pending" | "granted" | "expired" | "failed"
  >("loading");
  const [displayName, setDisplayName] = React.useState<string>("");
  const [message, setMessage] = React.useState<string>("");
  const [submitting, setSubmitting] = React.useState(false);

  const started = React.useRef(false);

  React.useEffect(() => {
    // A ref latch, not cleanup-cancel: Strict Mode runs this effect twice in
    // development and cancelling would strand the page on "loading".
    if (started.current) return;
    started.current = true;

    if (!token) {
      setState("failed");
      setMessage("This link is missing its token. Ask the member to send a new one.");
      return;
    }

    api
      .guardianConsentStatus(token)
      .then(({ data: result }) => {
        setDisplayName(result.displayName);
        if (result.status === "granted") {
          setState("granted");
        } else if (result.status === "expired") {
          setState("expired");
        } else {
          setState("pending");
        }
      })
      .catch((err) => {
        setState("failed");
        setMessage(
          err instanceof ApiClientError
            ? err.message
            : "We couldn't open this consent link. It may have expired.",
        );
      });
  }, [token]);

  async function onConsent() {
    setSubmitting(true);
    setMessage("");
    try {
      const { data: result } = await api.grantGuardianConsent(token);
      setDisplayName(result.displayName);
      setState("granted");
    } catch (err) {
      setState("failed");
      setMessage(
        err instanceof ApiClientError
          ? err.message
          : "We couldn't record your consent. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (state === "loading") {
    return (
      <div className="space-y-3" aria-live="polite">
        <div className="h-16 animate-pulse rounded-md bg-lavender-soft" />
        <p className="text-sm text-muted-foreground">Opening the consent request…</p>
      </div>
    );
  }

  if (state === "granted") {
    return (
      <div className="space-y-4" aria-live="polite">
        <div className="rounded-md border border-sky-strong/25 bg-sky-soft/60 px-4 py-4 text-sm text-muted-foreground">
          Thank you. Your consent has been recorded
          {displayName ? ` for ${displayName}'s account` : ""}. They can now take
          part in AuraCare's moderated communities. You can withdraw consent at any
          time by contacting us.
        </div>
        <Link href="/safety">
          <Button variant="secondary" className="w-full">
            How AuraCare keeps young people safe
          </Button>
        </Link>
      </div>
    );
  }

  if (state === "expired") {
    return (
      <div className="space-y-4" aria-live="polite">
        <div
          role="alert"
          className="rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          This consent link has expired. Ask {displayName || "the member"} to send a
          new one from their account.
        </div>
        <Link href="/contact">
          <Button variant="secondary" className="w-full">
            Contact us
          </Button>
        </Link>
      </div>
    );
  }

  if (state === "failed") {
    return (
      <div className="space-y-4" aria-live="polite">
        <div
          role="alert"
          className="rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {message}
        </div>
        <Link href="/contact">
          <Button variant="secondary" className="w-full">
            Contact us
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5" aria-live="polite">
      <div className="rounded-md border border-border bg-card px-4 py-4 text-sm leading-relaxed text-muted-foreground">
        <p className="mb-3">
          <strong className="text-foreground">{displayName || "Someone"}</strong> has
          asked to join AuraCare, a peer-support and wellbeing platform for young
          people.
        </p>
        <p className="mb-2">What you are agreeing to:</p>
        <ul className="mb-3 list-disc space-y-1 pl-5">
          <li>Moderated communities, separated by age group.</li>
          <li>Private reflection tools that staff cannot read.</li>
          <li>No direct messaging between members.</li>
          <li>Reporting and safeguarding routes if something goes wrong.</li>
        </ul>
        <p>
          Their account can be used but not posted in until you consent. You can
          withdraw consent at any time.
        </p>
      </div>

      {message && (
        <div
          role="alert"
          className="rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {message}
        </div>
      )}

      <Button className="w-full" size="lg" onClick={onConsent} disabled={submitting}>
        {submitting ? "Recording consent…" : "I am this young person's guardian — give consent"}
      </Button>

      <p className="text-center text-xs text-muted-foreground">
        Only give consent if you are the parent or legal guardian of this person.
      </p>
    </div>
  );
}

export default function GuardianConsentPage() {
  return (
    <AuthShell
      title="Guardian consent"
      subtitle="AuraCare asks a parent or guardian to approve accounts for members under 18."
      footer={
        <Link href="/safety" className="font-medium text-accent-foreground hover:underline">
          Read about safety at AuraCare
        </Link>
      }
    >
      <Suspense fallback={<div className="h-40 animate-pulse rounded-md bg-lavender-soft" />}>
        <GuardianConsentInner />
      </Suspense>
    </AuthShell>
  );
}
