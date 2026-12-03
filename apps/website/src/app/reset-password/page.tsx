"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Button, Field, Input } from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { AuthShell } from "@/components/auth-shell";

function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Those passwords don't match.");
      return;
    }
    setLoading(true);
    try {
      await api.resetPassword(token, password);
      setDone(true);
      setTimeout(() => router.push("/login"), 2200);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "That link may have expired.");
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="space-y-4">
        <div role="alert" className="rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          This reset link is missing its token. Please request a new one.
        </div>
        <Link href="/forgot-password">
          <Button variant="secondary" className="w-full">
            Request a new link
          </Button>
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-3">
        <div className="rounded-md border border-sky-strong/25 bg-sky-soft/60 px-4 py-4 text-sm text-muted-foreground">
          Your password has been updated. Taking you to sign in…
        </div>
        <Link href="/login" className="text-sm font-medium text-accent-foreground hover:underline">
          Sign in now
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && (
        <div role="alert" className="rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}
      <Field label="New password" htmlFor="password" hint="At least 10 characters, upper and lowercase, one number." required>
        <Input
          id="password"
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••••"
        />
      </Field>
      <Field label="Confirm password" htmlFor="confirm" required>
        <Input
          id="confirm"
          type="password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="••••••••••"
        />
      </Field>
      <Button type="submit" className="w-full" loading={loading} size="lg">
        Update password
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Choose a new password"
      subtitle="For your security, this will sign you out of all other devices."
      footer={
        <Link href="/login" className="font-medium text-accent-foreground hover:underline">
          Back to sign in
        </Link>
      }
    >
      <Suspense fallback={<div className="h-40 animate-pulse rounded-md bg-lavender-soft" />}>
        <ResetForm />
      </Suspense>
    </AuthShell>
  );
}
