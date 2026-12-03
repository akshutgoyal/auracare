"use client";

import * as React from "react";
import Link from "next/link";
import { Button, Field, Input } from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { AuthShell } from "@/components/auth-shell";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.forgotPassword(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter the email on your account and we'll send a reset link."
      footer={
        <Link href="/login" className="font-medium text-accent-foreground hover:underline">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4">
          <div className="rounded-md border border-sky-strong/25 bg-sky-soft/60 px-4 py-4 text-sm leading-6 text-muted-foreground">
            If that email is registered with AuraCare, a reset link is on its way. It expires in 60
            minutes.
          </div>
          <p className="text-xs leading-5 text-muted-foreground">
            In development, the link is printed to the API console because email delivery is not
            configured.
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {error && (
            <div role="alert" className="rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          )}
          <Field label="Email" htmlFor="email" required>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </Field>
          <Button type="submit" className="w-full" loading={loading} size="lg">
            Send reset link
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
