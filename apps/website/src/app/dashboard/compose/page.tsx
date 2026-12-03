"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Field, Input, Textarea, Skeleton } from "@auracare/ui";
import { api, apiRequest, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ArrowLeft } from "lucide-react";

const SUPPORT_OPTIONS = [
  {
    value: "listen",
    label: "I just want someone to listen",
    hint: "Replies should hold space, not fix.",
  },
  {
    value: "suggestions",
    label: "I would appreciate practical suggestions",
    hint: "Specific, gentle ideas are welcome.",
  },
  {
    value: "resources",
    label: "I am looking for useful resources",
    hint: "Share what genuinely helped you.",
  },
] as const;

export default function ComposePostPage() {
  const router = useRouter();
  const { user, token, loading } = useAuth();
  const queryClient = useQueryClient();

  const [communityId, setCommunityId] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [support, setSupport] = React.useState<string>("");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  const communities = useQuery({
    queryKey: ["communities"],
    queryFn: () => api.communities(token!),
    enabled: Boolean(token),
  });

  const joined = (communities.data?.data ?? []).filter((c) => c.isMember);

  React.useEffect(() => {
    if (!communityId && joined.length > 0) setCommunityId(joined[0]!.id);
  }, [joined, communityId]);

  const create = useMutation({
    mutationFn: () =>
      apiRequest<{ success: true; data: { id: string } }>("/api/posts", {
        method: "POST",
        body: { communityId, title, body, supportPreference: support },
        token,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["dashboard-feed"] });
      void queryClient.invalidateQueries({ queryKey: ["feed"] });
      router.push("/dashboard/circles");
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Could not publish"),
  });

  const canPublish =
    Boolean(communityId) && title.trim().length >= 3 && body.trim().length >= 10 && Boolean(support);

  return (
    <div className="bg-aura-soft/30">
      <div className="aura-section max-w-3xl py-12">
        <Link href="/dashboard/circles" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          Back to circles
        </Link>

        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
          Share something
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          You don&apos;t need to make it neat. Just start.
        </p>

        {error && (
          <div role="alert" className="mt-5 rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        {communities.isLoading ? (
          <Skeleton className="mt-6 h-64" />
        ) : joined.length === 0 ? (
          <Card className="mt-6 text-center">
            <p className="text-sm font-medium text-foreground">You haven&apos;t joined a circle yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Join a circle first, then you can post there.</p>
            <Link href="/dashboard/circles" className="mt-5 inline-block">
              <Button variant="secondary">Browse circles</Button>
            </Link>
          </Card>
        ) : (
          <div className="mt-6 space-y-5">
            <Card>
              <h2 className="text-sm font-semibold text-foreground">Where are you sharing?</h2>
              <div className="mt-3 space-y-2">
                {joined.map((c) => (
                  <label
                    key={c.id}
                    className={`flex cursor-pointer items-center justify-between rounded-md border px-4 py-3 text-sm transition-colors ${
                      communityId === c.id
                        ? "border-lavender-400 bg-lavender-soft"
                        : "border-border hover:bg-aura-soft/50"
                    }`}
                  >
                    <span className="font-medium text-foreground">{c.name}</span>
                    <input
                      type="radio"
                      name="community"
                      value={c.id}
                      checked={communityId === c.id}
                      onChange={() => setCommunityId(c.id)}
                      className="h-4 w-4 text-primary focus:ring-ring"
                    />
                  </label>
                ))}
              </div>
            </Card>

            <Card className="space-y-4">
              <Field label="Title" htmlFor="title" required>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="A short, honest headline"
                  maxLength={120}
                />
              </Field>
              <Field label="What's on your mind?" htmlFor="body" required>
                <Textarea
                  id="body"
                  rows={7}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="You don't need to make it neat. Just start."
                  maxLength={5000}
                />
              </Field>
            </Card>

            <Card>
              <h2 className="text-sm font-semibold text-foreground">What kind of support do you want?</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Required. Everyone who replies will see your choice.
              </p>
              <div className="mt-4 space-y-2">
                {SUPPORT_OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-start gap-3 rounded-md border px-4 py-3 transition-colors ${
                      support === option.value
                        ? "border-lavender-400 bg-lavender-soft"
                        : "border-border hover:bg-aura-soft/50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="support"
                      value={option.value}
                      checked={support === option.value}
                      onChange={() => setSupport(option.value)}
                      className="mt-1 h-4 w-4 text-primary focus:ring-ring"
                    />
                    <span>
                      <span className="block text-sm font-medium text-foreground">{option.label}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{option.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </Card>

            <div className="flex items-center gap-3">
              <Button
                loading={create.isPending}
                disabled={!canPublish}
                onClick={() => create.mutate()}
              >
                Publish
              </Button>
              <p className="text-xs text-muted-foreground">
                Please don&apos;t include identifying details about yourself or others.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
