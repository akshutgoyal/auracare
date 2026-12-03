"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, Field, Skeleton, Textarea } from "@auracare/ui";
import { apiRequest, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ArrowLeft, Check, Info } from "lucide-react";

interface CheckIn {
  id: string;
  kind: string;
  moodScore: number;
  energyScore: number | null;
  reflection: string | null;
  createdAt: string;
}

export default function CheckInPage() {
  const router = useRouter();
  const { user, token, loading } = useAuth();
  const queryClient = useQueryClient();

  const [mood, setMood] = React.useState<number | null>(null);
  const [energy, setEnergy] = React.useState<number | null>(null);
  const [reflection, setReflection] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);

  React.useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  const today = useQuery({
    queryKey: ["checkin-today"],
    queryFn: () => apiRequest<{ success: true; data: { dailyCompleted: boolean } }>("/api/checkins/today", { token }),
    enabled: Boolean(token),
  });

  const history = useQuery({
    queryKey: ["checkins"],
    queryFn: () =>
      apiRequest<{ success: true; data: { items: CheckIn[] } }>("/api/checkins?pageSize=14", { token }),
    enabled: Boolean(token),
  });

  const trend = useQuery({
    queryKey: ["checkin-trend"],
    queryFn: () =>
      apiRequest<{
        success: true;
        data: { disclaimer: string; points: { date: string; mood: number | null }[] };
      }>("/api/checkins/trend", { token }),
    enabled: Boolean(token),
  });

  const create = useMutation({
    mutationFn: () =>
      apiRequest<{ success: true; data: CheckIn }>("/api/checkins", {
        method: "POST",
        body: {
          kind: "daily",
          moodScore: mood!,
          ...(energy ? { energyScore: energy } : {}),
          ...(reflection.trim() ? { reflection: reflection.trim() } : {}),
        },
        token,
      }),
    onSuccess: () => {
      setSaved(true);
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["checkin-today"] });
      void queryClient.invalidateQueries({ queryKey: ["checkins"] });
      void queryClient.invalidateQueries({ queryKey: ["checkin-trend"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Could not save"),
  });

  const completed = saved || today.data?.data.dailyCompleted;
  const points = trend.data?.data.points ?? [];

  return (
    <div className="bg-lilac/30">
      <div className="aura-section py-12">
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-plum">
          <ArrowLeft className="h-4 w-4" />
          Dashboard
        </Link>

        <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight text-plum">AuraCheck</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          A private reflection. These are your own observations — not a score, not an assessment, and
          never a diagnosis.
        </p>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1fr]">
          <Card className="space-y-5">
            {completed ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Check className="h-5 w-5 text-success" />
                  <h2 className="text-sm font-semibold text-plum">You&apos;ve checked in today</h2>
                </div>
                <p className="text-sm leading-6 text-muted">
                  Nothing to maintain here. This is a place to notice how you are, not a streak to
                  protect.
                </p>
              </div>
            ) : (
              <>
                <div>
                  <p className="aura-label">How are you feeling?</p>
                  <p className="mb-2 text-xs text-muted">1 is very low, 5 is very good.</p>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setMood(n)}
                        aria-pressed={mood === n}
                        className={`h-12 flex-1 rounded-2xl border text-sm font-semibold transition-colors ${
                          mood === n
                            ? "border-lavender-600 bg-lavender-600 text-white"
                            : "border-lavender-200 bg-white text-ink hover:bg-lavender-50"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="aura-label">Energy today (optional)</p>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setEnergy(energy === n ? null : n)}
                        aria-pressed={energy === n}
                        className={`h-11 flex-1 rounded-2xl border text-sm font-semibold transition-colors ${
                          energy === n
                            ? "border-lavender-600 bg-lavender-600 text-white"
                            : "border-lavender-200 bg-white text-ink hover:bg-lavender-50"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <Field label="Anything you want to note?" htmlFor="reflection" hint="Private to you.">
                  <Textarea
                    id="reflection"
                    rows={4}
                    value={reflection}
                    onChange={(e) => setReflection(e.target.value)}
                    placeholder="One sentence is enough."
                    maxLength={2000}
                  />
                </Field>

                {error && <p className="text-xs font-medium text-danger">{error}</p>}

                <Button
                  className="w-full"
                  loading={create.isPending}
                  disabled={!mood}
                  onClick={() => create.mutate()}
                >
                  Save check-in
                </Button>
              </>
            )}
          </Card>

          <div className="space-y-4">
            <Card>
              <h2 className="text-sm font-semibold text-plum">Your trend</h2>
              <p className="mt-1 text-xs text-muted">Self-reported, last 14 entries.</p>

              {trend.isLoading ? (
                <Skeleton className="mt-4 h-32" />
              ) : points.length > 1 ? (
                <div className="mt-5 flex h-32 items-end gap-1.5">
                  {points.slice(-14).map((p, i) => (
                    <div key={`${p.date}-${i}`} className="group relative flex-1">
                      <div
                        className="w-full rounded-t bg-lavender-400 transition-colors hover:bg-lavender-600"
                        style={{ height: `${Math.max(6, ((p.mood ?? 0) / 5) * 118)}px` }}
                        title={`${p.date}: ${p.mood ?? "—"}/5`}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-xs text-muted">Your chart appears after a few check-ins.</p>
              )}

              <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-4 text-muted">
                <Info className="mt-0.5 h-3 w-3 shrink-0" />
                {trend.data?.data.disclaimer ??
                  "These are your own self-reported reflections, not a medical assessment."}
              </p>
            </Card>

            <Card>
              <h2 className="text-sm font-semibold text-plum">Recent check-ins</h2>
              {history.isLoading ? (
                <Skeleton className="mt-3 h-24" />
              ) : history.data?.data.items.length ? (
                <ul className="mt-3 space-y-2">
                  {history.data.data.items.slice(0, 8).map((c) => (
                    <li key={c.id} className="flex items-center gap-3 rounded-xl bg-lilac/60 px-3 py-2">
                      <Badge tone="lavender">Mood {c.moodScore}</Badge>
                      <span className="text-[11px] text-muted">
                        {new Date(c.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                      </span>
                      {c.reflection && (
                        <span className="truncate text-[11px] text-ink/70">{c.reflection}</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs text-muted">No check-ins yet.</p>
              )}
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
