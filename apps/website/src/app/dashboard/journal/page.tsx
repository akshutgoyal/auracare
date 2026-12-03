"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, Field, Input, Skeleton, Textarea, formatDateTime } from "@auracare/ui";
import { apiRequest, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ArrowLeft, Lock, Trash2 } from "lucide-react";

interface JournalEntry {
  id: string;
  title: string | null;
  body: string;
  mood: number | null;
  createdAt: string;
}

export default function JournalPage() {
  const router = useRouter();
  const { user, token, loading } = useAuth();
  const queryClient = useQueryClient();

  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [mood, setMood] = React.useState<number | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  const journals = useQuery({
    queryKey: ["journals"],
    queryFn: () =>
      apiRequest<{ success: true; data: { items: JournalEntry[] } }>("/api/journals?pageSize=30", { token }),
    enabled: Boolean(token),
  });

  const create = useMutation({
    mutationFn: () =>
      apiRequest<{ success: true; data: JournalEntry }>("/api/journals", {
        method: "POST",
        body: { ...(title.trim() ? { title: title.trim() } : {}), body: body.trim(), ...(mood ? { mood } : {}) },
        token,
      }),
    onSuccess: () => {
      setTitle("");
      setBody("");
      setMood(null);
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["journals"] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Could not save"),
  });

  const remove = useMutation({
    mutationFn: (id: string) =>
      apiRequest<void>(`/api/journals/${id}`, { method: "DELETE", token }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["journals"] }),
  });

  return (
    <div className="bg-lilac/30">
      <div className="aura-section py-12">
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-plum">
          <ArrowLeft className="h-4 w-4" />
          Dashboard
        </Link>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-plum">Private journal</h1>
          <Badge tone="neutral">
            <Lock className="h-3 w-3" />
            Encrypted
          </Badge>
        </div>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Only you can read what you write here. Not moderators, not administrators. Your entries are
          never used for analytics, advertising or engagement scoring.
        </p>

        {error && (
          <div role="alert" className="mt-5 rounded-2xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
            {error}
          </div>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <Card className="space-y-4">
            <h2 className="text-sm font-semibold text-plum">New entry</h2>
            <Field label="Title (optional)" htmlFor="title">
              <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="A name for today" maxLength={120} />
            </Field>
            <Field label="Entry" htmlFor="entry" required>
              <Textarea
                id="entry"
                rows={8}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="What's on your mind?"
                maxLength={10000}
              />
            </Field>
            <div>
              <p className="aura-label">Mood (optional)</p>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setMood(mood === n ? null : n)}
                    aria-pressed={mood === n}
                    className={`h-10 w-10 rounded-full border text-sm font-semibold transition-colors ${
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
            <Button
              className="w-full"
              loading={create.isPending}
              disabled={body.trim().length === 0}
              onClick={() => create.mutate()}
            >
              Save entry
            </Button>
          </Card>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-plum">History</h2>
            {journals.isLoading && <Skeleton className="h-32" />}

            {journals.data?.data.items.map((entry) => (
              <Card key={entry.id} className="!p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-plum">{entry.title ?? "Untitled entry"}</h3>
                    <p className="text-[11px] text-muted">{formatDateTime(entry.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {entry.mood && <Badge tone="neutral">Mood {entry.mood}</Badge>}
                    <button
                      type="button"
                      onClick={() => remove.mutate(entry.id)}
                      className="rounded-lg p-1.5 text-muted transition-colors hover:bg-danger/10 hover:text-danger"
                      aria-label="Delete entry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-[13px] leading-6 text-ink/80">{entry.body}</p>
              </Card>
            ))}

            {journals.data?.data.items.length === 0 && !journals.isLoading && (
              <Card className="text-center">
                <p className="text-sm font-medium text-plum">Nothing written yet</p>
                <p className="mt-1 text-sm text-muted">Start whenever you want to.</p>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
