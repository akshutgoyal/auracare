"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input } from "@auracare/ui";
import { ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { AuraMark } from "@/components/aura-mark";
import { ShieldCheck, Lock } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const { signIn, user } = useAuth();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (user) router.replace("/admin");
  }, [user, router]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await signIn(email, password);
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Sign-in failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="aura-grain flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <AuraMark size={44} />
          <h1 className="mt-4 font-display text-2xl font-semibold text-plum">AuraCare Control Panel</h1>
          <p className="mt-1.5 text-sm text-muted">
            Restricted access. Staff and specialist accounts only.
          </p>
        </div>

        <div className="rounded-[2rem] border border-lavender-100 bg-white p-8 shadow-lift">
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            {error && (
              <div role="alert" className="rounded-2xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
                {error}
              </div>
            )}

            <Field label="Work email" htmlFor="email" required>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@auracare.app"
              />
            </Field>

            <Field label="Password" htmlFor="password" required>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••"
              />
            </Field>

            <Button type="submit" className="w-full" size="lg" loading={loading}>
              Sign in to admin
            </Button>
          </form>

          <div className="mt-6 space-y-2 border-t border-lavender-100 pt-5">
            <p className="flex items-start gap-2 text-xs leading-5 text-muted">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lavender-500" />
              Every action in this panel is recorded in a tamper-evident audit log.
            </p>
            <p className="flex items-start gap-2 text-xs leading-5 text-muted">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lavender-500" />
              Moderators cannot access financial data. No staff role can read private journals.
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-muted">
          Members should use{" "}
          <a href="http://localhost:3000/login" className="font-medium text-lavender-700 hover:underline">
            the main AuraCare site
          </a>
          .
        </p>
      </div>
    </div>
  );
}
