"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Card } from "@auracare/ui";
import { ShieldCheck } from "lucide-react";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/**
 * Lets a minor send their guardian a read-only session link.
 *
 * The page states what the guardian will and will not see before the button is
 * pressed. A member should not discover after the fact that their parent can see
 * session dates, and should know their messages stay private.
 */
export function GuardianAccessCard() {
  const { user, token } = useAuth();
  const [sent, setSent] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const isMinor = user?.ageBand && user.ageBand !== "adult";
  if (!isMinor) return null;

  const request = useMutation({
    mutationFn: () => api.requestGuardianAccess(token!),
    onSuccess: (res) => {
      setError(null);
      setSent(res.data.message);
    },
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "That did not send. Try again."),
  });

  return (
    <Card className="mt-5">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lavender-soft text-accent-foreground">
          <ShieldCheck className="size-4" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold text-foreground">
            Let your guardian see your sessions
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Your guardian can see which sessions you have booked and whether they happened. They
            cannot read your messages with your specialist, and they cannot see your journal.
          </p>

          {sent ? (
            <p className="mt-3 text-sm text-foreground" role="status">
              {sent}
            </p>
          ) : (
            <Button
              className="mt-3"
              size="sm"
              variant="secondary"
              loading={request.isPending}
              onClick={() => request.mutate()}
            >
              Email the link to my guardian
            </Button>
          )}

          {error && (
            <Alert tone="error" className="mt-3">
              {error}
            </Alert>
          )}
        </div>
      </div>
    </Card>
  );
}
