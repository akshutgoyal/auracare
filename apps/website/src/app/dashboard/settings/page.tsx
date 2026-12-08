"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Card, Field, Input } from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/**
 * Account deletion.
 *
 * This is irreversible from the member's side: the API soft-deletes immediately
 * (revoking sessions, hiding content, destroying the avatar) and the row is purged
 * by retention. It is therefore gated behind two deliberate gates — typing the
 * word DELETE and re-entering the password — because the common failure here is
 * not malice but an accidental click on a phone.
 */
export default function SettingsPage() {
  const { token, user, signOut } = useAuth();
  const router = useRouter();

  const [confirmWord, setConfirmWord] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);

  const remove = useMutation({
    mutationFn: () => api.deleteAccount(password, reason.trim() || undefined, token),
    onSuccess: async (res) => {
      setMessage(res.data.message);
      setError(null);
      /*
       * The server has already revoked every refresh token, so the local session is
       * dead either way. Signing out locally keeps the UI honest rather than leaving
       * a header that still says "My dashboard".
       */
      await signOut();
      router.push("/");
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : "Could not delete your account.");
    },
  });

  const canDelete = confirmWord === "DELETE" && password.length > 0 && !remove.isPending;

  if (message) {
    return (
      <div className="aura-section py-16">
        <Card className="mx-auto max-w-xl p-8">
          <h1 className="font-display text-2xl font-semibold text-foreground">
            Your account is scheduled for deletion
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{message}</p>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            You have been signed out. If you did not mean to do this, contact us
            straight away — deletion can be reversed until the retention job runs.
          </p>
          <Button asChild className="mt-6">
            <a href="/">Back to AuraCare</a>
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="aura-section py-12">
      <div className="mx-auto max-w-2xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
          Account
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-foreground">
          Privacy &amp; account
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          You can leave AuraCare whenever you want. You do not have to explain why.
        </p>

        <Card className="mt-8 p-6">
          <h2 className="font-display text-lg font-semibold text-foreground">
            What happens if you delete
          </h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
            <li>• You are signed out on every device immediately.</li>
            <li>• Your journal entries are permanently erased within 30 days.</li>
            <li>• Your profile photo is destroyed straight away.</li>
            <li>• Your posts and comments are hidden from other members.</li>
            <li>
              • We keep a minimal record of moderation decisions and safety reports, because
              we are responsible for how those were handled.
            </li>
            <li>• You will not be able to sign in with this email again.</li>
          </ul>
        </Card>

        <Card className="mt-6 border-destructive/30 p-6">
          <h2 className="font-display text-lg font-semibold text-foreground">
            Delete your account
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            This cannot be undone once the retention job has run. We ask for your password so
            that someone using your device, or someone with a stolen session, cannot do this
            for you.
          </p>

          {error && (
            <Alert tone="error" className="mt-4">
              {error}
            </Alert>
          )}

          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (canDelete) remove.mutate();
            }}
          >
            <Field label="Reason (optional)" htmlFor="reason">
              <Input
                id="reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Anything you want to tell us"
                maxLength={500}
                disabled={remove.isPending}
              />
            </Field>

            <Field label="Your password" htmlFor="password" required>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={remove.isPending}
                required
              />
            </Field>

            <Field label="Type DELETE to confirm" htmlFor="confirm" required>
              <Input
                id="confirm"
                value={confirmWord}
                onChange={(e) => setConfirmWord(e.target.value)}
                placeholder="DELETE"
                autoComplete="off"
                disabled={remove.isPending}
              />
            </Field>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button type="submit" variant="danger" disabled={!canDelete}>
                {remove.isPending ? "Deleting…" : "Permanently delete my account"}
              </Button>
              <Button asChild variant="ghost">
                <a href="/dashboard">Cancel</a>
              </Button>
            </div>
          </form>

          {user?.email && (
            <p className="mt-4 text-xs text-muted-foreground">
              Signed in as {user.email}
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
