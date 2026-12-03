"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Checkbox, Field, Input } from "@auracare/ui";
import { useAuth } from "@/lib/auth";
import { ApiClientError } from "@/lib/api";
import { AuthShell } from "@/components/auth-shell";

export default function SignupPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [form, setForm] = React.useState({
    displayName: "",
    email: "",
    password: "",
    dateOfBirth: "",
    guardianEmail: "",
    acceptedTerms: false,
    acceptedPrivacy: false,
  });
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(false);

  // Derive whether the member is a minor from the entered date of birth, so we
  // only ask for guardian details when it is genuinely required.
  const isMinor = React.useMemo(() => {
    if (!form.dateOfBirth) return false;
    const dob = new Date(form.dateOfBirth);
    if (Number.isNaN(dob.getTime())) return false;
    const age = (Date.now() - dob.getTime()) / (365.2425 * 24 * 60 * 60 * 1000);
    return age < 18 && age >= 13;
  }, [form.dateOfBirth]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    setLoading(true);
    try {
      await register({
        email: form.email,
        password: form.password,
        displayName: form.displayName,
        dateOfBirth: form.dateOfBirth,
        acceptedTerms: form.acceptedTerms,
        acceptedPrivacy: form.acceptedPrivacy,
        ...(isMinor ? { guardianEmail: form.guardianEmail, isGuardianConsent: true } : {}),
      });
      router.push("/dashboard");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
        if (Array.isArray(err.details)) {
          const map: Record<string, string> = {};
          for (const issue of err.details as { field: string; message: string }[]) {
            map[issue.field] = issue.message;
          }
          setFieldErrors(map);
        }
      } else {
        setError("We couldn't create your account. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="One account for the app and the website. Take your time — nothing is public by default."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-accent-foreground hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {error && (
          <div role="alert" className="rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <Field label="Display name" htmlFor="displayName" hint="This is what other members see. Use a first name or nickname." error={fieldErrors.displayName} required>
          <Input
            id="displayName"
            required
            value={form.displayName}
            onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            placeholder="Aria"
            maxLength={40}
          />
        </Field>

        <Field label="Email" htmlFor="email" error={fieldErrors.email} required>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="you@example.com"
          />
        </Field>

        <Field
          label="Password"
          htmlFor="password"
          hint="At least 10 characters, with upper and lowercase letters and a number."
          error={fieldErrors.password}
          required
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="••••••••••"
          />
        </Field>

        <Field
          label="Date of birth"
          htmlFor="dateOfBirth"
          hint="We use this only to place you in an age-appropriate community."
          error={fieldErrors.dateOfBirth}
          required
        >
          <Input
            id="dateOfBirth"
            type="date"
            required
            value={form.dateOfBirth}
            onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
          />
        </Field>

        {isMinor && (
          <div className="rounded-md border border-border bg-lavender-soft/70 p-4">
            <Field
              label="Guardian email"
              htmlFor="guardianEmail"
              hint="Required for members under 18. We'll email them to confirm consent. AuraCare has no direct messaging between members."
              error={fieldErrors.guardianEmail}
              required
            >
              <Input
                id="guardianEmail"
                type="email"
                required
                value={form.guardianEmail}
                onChange={(e) => setForm({ ...form, guardianEmail: e.target.value })}
                placeholder="guardian@example.com"
              />
            </Field>
          </div>
        )}

        <div className="space-y-3 pt-1">
          <Checkbox
            checked={form.acceptedTerms}
            onChange={(e) => setForm({ ...form, acceptedTerms: e.target.checked })}
            label={
              <>
                I agree to the{" "}
                <Link href="/safety#terms" className="font-medium text-accent-foreground hover:underline">
                  terms of use
                </Link>
                .<span className="ml-0.5 text-destructive">*</span>
              </>
            }
          />
          {fieldErrors.acceptedTerms && (
            <p className="text-xs font-medium text-destructive">{fieldErrors.acceptedTerms}</p>
          )}

          <Checkbox
            checked={form.acceptedPrivacy}
            onChange={(e) => setForm({ ...form, acceptedPrivacy: e.target.checked })}
            label={
              <>
                I have read the{" "}
                <Link href="/safety#privacy" className="font-medium text-accent-foreground hover:underline">
                  privacy notice
                </Link>{" "}
                and understand how my data is handled.
                <span className="ml-0.5 text-destructive">*</span>
              </>
            }
          />
          {fieldErrors.acceptedPrivacy && (
            <p className="text-xs font-medium text-destructive">{fieldErrors.acceptedPrivacy}</p>
          )}
        </div>

        <Button
          type="submit"
          className="w-full"
          loading={loading}
          size="lg"
          disabled={!form.acceptedTerms || !form.acceptedPrivacy}
        >
          Create account
        </Button>

        <p className="pt-1 text-center text-xs leading-5 text-muted-foreground">
          AuraCare is for people aged 13 and over. We do not currently offer accounts to children
          under 13.
        </p>
      </form>
    </AuthShell>
  );
}
