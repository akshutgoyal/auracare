"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AGE_BAND_LABEL,
  Badge,
  Button,
  Card,
  Field,
  Input,
  Select,
  Skeleton,
  Textarea,
} from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Archive, Plus, Users, X } from "lucide-react";

export default function CommunitiesPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = React.useState(false);
  const [form, setForm] = React.useState({
    slug: "",
    name: "",
    description: "",
    category: "",
    audience: "adult" as "adult" | "teen_13_15" | "teen_16_17",
    guidelines: "Be kind. Assume good intent, but take responsibility for impact.",
  });
  const [error, setError] = React.useState<string | null>(null);

  const communities = useQuery({
    queryKey: ["admin-communities"],
    queryFn: () => api.communities(token!),
    enabled: Boolean(token),
  });

  const create = useMutation({
    mutationFn: () =>
      api.createCommunity(token!, {
        slug: form.slug,
        name: form.name,
        description: form.description,
        category: form.category || "General",
        // Audience is deliberately single-band so minors and adults never mix
        ageBands: [form.audience],
        guidelines: form.guidelines
          .split("\n")
          .map((g) => g.trim())
          .filter(Boolean),
      }),
    onSuccess: () => {
      setShowCreate(false);
      setForm({ slug: "", name: "", description: "", category: "", audience: "adult", guidelines: "Be kind. Assume good intent, but take responsibility for impact." });
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-communities"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Could not create community"),
  });

  const archive = useMutation({
    mutationFn: (id: string) => api.archiveCommunity(token!, id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-communities"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Could not archive community"),
  });

  const items = communities.data?.data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.7rem]">AuraCircles</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Communities are single-audience by design. Adults and minors are never combined.
          </p>
        </div>
        <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
          {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showCreate ? "Cancel" : "New community"}
        </Button>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {showCreate && (
        <Card>
          <h2 className="font-display text-base font-semibold text-foreground">Create a community</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="name" required>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setForm((f) => ({
                    ...f,
                    name,
                    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60),
                  }));
                }}
                placeholder="Exam Season Support"
              />
            </Field>
            <Field label="Slug" htmlFor="slug" hint="Lowercase letters, numbers and hyphens." required>
              <Input id="slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
            </Field>
            <Field label="Category" htmlFor="category" required>
              <Input
                id="category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="Academic pressure"
              />
            </Field>
            <Field label="Audience" htmlFor="audience" hint="Single band only — this is a safeguarding rule." required>
              <Select
                id="audience"
                value={form.audience}
                onChange={(e) => setForm({ ...form, audience: e.target.value as typeof form.audience })}
              >
                <option value="adult">Adults (18+)</option>
                <option value="teen_16_17">16–17 only</option>
                <option value="teen_13_15">13–15 only</option>
              </Select>
            </Field>
          </div>
          <div className="mt-4 space-y-4">
            <Field label="Description" htmlFor="description" required>
              <Textarea
                id="description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={3}
                placeholder="What is this space for, and who is it for?"
              />
            </Field>
            <Field label="Guidelines" htmlFor="guidelines" hint="One per line." required>
              <Textarea
                id="guidelines"
                value={form.guidelines}
                onChange={(e) => setForm({ ...form, guidelines: e.target.value })}
                rows={4}
              />
            </Field>
          </div>
          <Button
            className="mt-4"
            loading={create.isPending}
            disabled={!form.slug || !form.name || form.description.length < 10}
            onClick={() => create.mutate()}
          >
            Create community
          </Button>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {communities.isLoading &&
          Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-56" />)}

        {items.map((c) => {
          const audience = c.ageBands.includes("adult")
            ? "Adults"
            : c.ageBands.includes("teen_13_15")
              ? "13–15"
              : c.ageBands.includes("teen_16_17")
                ? "16–17"
                : "Restricted";
          return (
            <Card key={c.id} className="flex flex-col !p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-foreground">{c.name}</h3>
                  <p className="text-[11px] text-muted-foreground">{c.category}</p>
                </div>
                {c.isArchived ? (
                  <Badge tone="neutral">Archived</Badge>
                ) : (
                  <Badge tone={c.ageBands.includes("adult") ? "lavender" : "warning"}>{audience}</Badge>
                )}
              </div>

              <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-muted-foreground">{c.description}</p>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-lavender-soft/60 p-3 text-center">
                <div>
                  <p className="text-sm font-semibold text-foreground">{c.memberCount}</p>
                  <p className="text-[10px] text-muted-foreground">members</p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{c.postCount}</p>
                  <p className="text-[10px] text-muted-foreground">posts</p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{c.moderatorCount}</p>
                  <p className="text-[10px] text-muted-foreground">mods</p>
                </div>
              </div>

              <div className="mt-auto flex items-center justify-between pt-4">
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Users className="h-3 w-3" />
                  {audienceLabel(c.ageBands)}
                </span>
                {!c.isArchived && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => archive.mutate(c.id)}
                    loading={archive.isPending && archive.variables === c.id}
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Archive
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {items.length === 0 && !communities.isLoading && (
        <Card className="text-center">
          <p className="text-sm font-medium text-foreground">No communities yet</p>
          <p className="mt-1 text-xs text-muted-foreground">Create the first AuraCircle to get started.</p>
        </Card>
      )}
    </div>
  );
}

function audienceLabel(bands: string[]) {
  if (bands.includes("adult") && bands.length === 1) return "Adult environment";
  if (bands.includes("teen_13_15")) return "Younger teen environment";
  if (bands.includes("teen_16_17")) return "Older teen environment";
  return `Bands: ${bands.map((b) => AGE_BAND_LABEL[b] ?? b).join(", ")}`;
}
