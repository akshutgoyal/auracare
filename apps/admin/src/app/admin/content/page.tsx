"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, Field, Input, Select, Skeleton, Textarea, formatDateTime } from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Eye, Save, Send } from "lucide-react";

export default function ContentPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [activeSlug, setActiveSlug] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState({ title: "", body: "", status: "draft" });
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [tab, setTab] = React.useState<"pages" | "contact">("pages");

  const pages = useQuery({
    queryKey: ["admin-pages"],
    queryFn: () => api.pages(token!),
    enabled: Boolean(token),
  });

  const contacts = useQuery({
    queryKey: ["admin-contacts"],
    queryFn: () => api.contactMessages(token!),
    enabled: Boolean(token && tab === "contact"),
  });

  const active = pages.data?.data.find((p) => p.slug === activeSlug);

  React.useEffect(() => {
    if (active) {
      setDraft({ title: active.title, body: active.body, status: active.status });
    }
  }, [active]);

  const save = useMutation({
    mutationFn: (status: string) =>
      api.savePage(token!, activeSlug!, {
        slug: activeSlug!,
        title: draft.title,
        body: draft.body,
        status,
      }),
    onSuccess: (res) => {
      setMessage(
        res.data.status === "published"
          ? "Published. The live website shows this immediately."
          : "Saved as draft. It stays hidden from the public site until published.",
      );
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-pages"] });
    },
    onError: (err) => {
      setMessage(null);
      setError(err instanceof ApiClientError ? err.message : "Save failed");
    },
  });

  const updateContact = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.updateContact(token!, id, status),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin-contacts"] }),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.7rem]">Website content</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Draft and publish pages. Published changes appear on the public site immediately.
          </p>
        </div>
        <div className="flex gap-1 rounded-full bg-card p-1 shadow-soft">
          {(["pages", "contact"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                tab === t ? "bg-aura-primary text-muted-foreground-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t === "pages" ? "Pages" : "Contact inbox"}
            </button>
          ))}
        </div>
      </div>

      {message && (
        <div className="flex items-start gap-2 rounded-md border border-sky-strong/25 bg-sky-soft/60 px-4 py-3 text-sm text-muted-foreground">
          <Eye className="mt-0.5 h-4 w-4 text-sky-strong" />
          {message}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {tab === "pages" && (
        <div className="grid gap-5 xl:grid-cols-[260px_1fr]">
          <Card className="!p-0">
            <div className="border-b border-border px-4 py-3">
              <h2 className="font-display text-base font-semibold text-foreground">Pages</h2>
            </div>
            <div className="divide-y divide-border">
              {pages.isLoading && <div className="p-4"><Skeleton className="h-10" /></div>}
              {pages.data?.data.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => { setActiveSlug(p.slug); setMessage(null); setError(null); }}
                  className={`w-full px-4 py-3 text-left transition-colors ${
                    activeSlug === p.slug ? "bg-lavender-soft" : "hover:bg-aura-soft/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-foreground">{p.title}</span>
                    <Badge tone={p.status === "published" ? "success" : p.status === "draft" ? "warning" : "neutral"}>
                      {p.status}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">/{p.slug}</p>
                </button>
              ))}
            </div>
          </Card>

          <Card>
            {!active && (
              <p className="py-16 text-center text-sm text-muted-foreground">Select a page to edit.</p>
            )}

            {active && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold text-foreground">{active.title}</h2>
                    <p className="text-[11px] text-muted-foreground">
                      /{active.slug} · updated {formatDateTime(active.updatedAt)}
                    </p>
                  </div>
                  <Badge tone={active.status === "published" ? "success" : "warning"}>{active.status}</Badge>
                </div>

                <Field label="Title" htmlFor="title" required>
                  <Input
                    id="title"
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  />
                </Field>

                <Field label="Body" htmlFor="body" hint="Plain text. Line breaks are preserved on the site." required>
                  <Textarea
                    id="body"
                    rows={16}
                    value={draft.body}
                    onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                    className="font-mono !text-xs"
                  />
                </Field>

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    loading={save.isPending}
                    disabled={!draft.title || !draft.body}
                    onClick={() => save.mutate("draft")}
                  >
                    <Save className="h-4 w-4" />
                    Save draft
                  </Button>
                  <Button
                    loading={save.isPending}
                    disabled={!draft.title || !draft.body}
                    onClick={() => save.mutate("published")}
                  >
                    <Send className="h-4 w-4" />
                    Publish
                  </Button>
                  {active.status === "published" && (
                    <Button variant="ghost" onClick={() => save.mutate("archived")}>
                      Archive
                    </Button>
                  )}
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === "contact" && (
        <div className="space-y-3">
          {contacts.isLoading && <Skeleton className="h-40" />}
          {contacts.data?.data.map((m) => (
            <Card key={m.id}>
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">{m.name}</p>
                    <Badge tone="neutral">{m.topic.replace(/_/g, " ")}</Badge>
                    <Badge
                      tone={m.status === "new" ? "warning" : m.status === "closed" ? "neutral" : "lavender"}
                    >
                      {m.status.replace(/_/g, " ")}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {m.email} · {formatDateTime(m.createdAt)}
                  </p>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground/80">{m.message}</p>
                </div>
                <Select
                  value={m.status}
                  onChange={(e) => updateContact.mutate({ id: m.id, status: e.target.value })}
                  className="!w-auto shrink-0 !py-2 text-xs"
                >
                  <option value="new">New</option>
                  <option value="in_progress">In progress</option>
                  <option value="closed">Closed</option>
                </Select>
              </div>
            </Card>
          ))}
          {contacts.data?.data.length === 0 && (
            <Card className="py-12 text-center">
              <p className="text-sm text-muted-foreground">No contact messages yet.</p>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
