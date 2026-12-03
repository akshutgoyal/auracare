"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Alert, AuraBlob, Button, Field, Input } from "@auracare/ui";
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
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-12">
      <AuraBlob className="-left-32 top-0 size-[30rem] bg-lavender" />
      <AuraBlob className="-right-24 bottom-0 size-[26rem] bg-sky opacity-60" />

      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <AuraMark size={48} />
          <h1 className="mt-5 font-display text-2xl font-semibold tracking-tight text-foreground">
            AuraCare <em className="text-aura italic">Control Panel</em>
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Restricted access. Staff and specialist accounts only.
          </p>
        </div>

        <div className="aura-glass p-8">
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            {error && <Alert tone="error">{error}</Alert>}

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

          <div className="mt-6 space-y-2.5 border-t border-border pt-5">
            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
              Every action in this panel is recorded in a tamper-evident audit log.
            </p>
            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <Lock className="mt-0.5 size-3.5 shrink-0 text-primary" />
              Moderators cannot access financial data. No staff role can read private journals.
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Members should use{" "}
          <a
            href={process.env.NEXT_PUBLIC_WEB_URL ?? "http://localhost:3000"}
            className="font-semibold text-primary hover:underline"
          >
            the main AuraCare site
          </a>
          .
        </p>
      </div>
    </div>
  );
}
