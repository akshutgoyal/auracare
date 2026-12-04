"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Field,
  Input,
  Skeleton,
  Textarea,
  formatDateTime,
} from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CalendarDays, Info, Plus } from "lucide-react";

interface Draft {
  title: string;
  description: string;
  hostName: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  plusOnly: boolean;
}

const EMPTY: Draft = {
  title: "",
  description: "",
  hostName: "",
  startsAt: "",
  endsAt: "",
  capacity: 20,
  plusOnly: true,
};

export default function WorkshopsPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [draft, setDraft] = React.useState<Draft>(EMPTY);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<{ id: string; title: string } | null>(null);

  const workshops = useQuery({
    queryKey: ["admin-workshops"],
    queryFn: () => api.allWorkshops(token!),
    enabled: Boolean(token),
  });

  const create = useMutation({
    mutationFn: () =>
      api.createWorkshop(token!, {
        ...draft,
        startsAt: new Date(draft.startsAt).toISOString(),
        endsAt: new Date(draft.endsAt).toISOString(),
      }),
    onSuccess: () => {
      setMessage("Workshop scheduled. It appears in the member dashboard immediately.");
      setError(null);
      setDraft(EMPTY);
      void queryClient.invalidateQueries({ queryKey: ["admin-workshops"] });
    },
    onError: (err) => {
      setMessage(null);
      setError(err instanceof ApiClientError ? err.message : "Could not schedule that workshop");
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.deleteWorkshop(token!, id),
    onSuccess: () => {
      setMessage("Workshop deleted.");
      setError(null);
      setPendingDelete(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-workshops"] });
    },
    onError: (err) => {
      setMessage(null);
      setPendingDelete(null);
      setError(err instanceof ApiClientError ? err.message : "Could not delete that workshop");
    },
  });

  const rows = workshops.data?.data ?? [];
  const valid =
    draft.title.trim().length >= 3 &&
    draft.description.trim().length >= 10 &&
    draft.hostName.trim().length >= 2 &&
    draft.startsAt !== "" &&
    draft.endsAt !== "" &&
    new Date(draft.endsAt) > new Date(draft.startsAt);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.7rem]">
          Workshops
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Schedule guided group sessions. Members join from their dashboard; nothing is charged.
        </p>
      </div>

      {message && (
        <div className="rounded-md border border-sky-strong/25 bg-sky-soft/60 px-4 py-3 text-sm text-muted-foreground">
          {message}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      <Card className="!bg-lavender-soft">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-semibold text-foreground">What these are</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Facilitated group sessions, not therapy or clinical treatment. Keep descriptions
              honest about what a session covers, and never imply diagnosis or crisis support.
            </p>
          </div>
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <Card className="!p-0">
          <div className="border-b border-border px-4 py-3">
            <h2 className="font-display text-base font-semibold text-foreground">
              Scheduled sessions
            </h2>
            <p className="text-[11px] text-muted-foreground">
              {rows.length} total · newest first
            </p>
          </div>

          {workshops.isLoading && (
            <div className="p-4">
              <Skeleton className="h-32" />
            </div>
          )}

          {!workshops.isLoading && rows.length === 0 && (
            <div className="px-4 py-12">
              <EmptyState
                icon={<CalendarDays className="h-5 w-5" />}
                title="No workshops yet"
                description="Schedule one on the right and it appears in the member dashboard immediately."
              />
            </div>
          )}

          {rows.length > 0 && (
            <DataTable head={["Session", "Starts", "Places", ""]}>
              {rows.map((w) => (
                <tr key={w.id}>
                  <td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-foreground">{w.title}</span>
                      {w.plusOnly && <Badge tone="lavender">Plus</Badge>}
                      {w.isPast && <Badge tone="neutral">Past</Badge>}
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">Hosted by {w.hostName}</p>
                  </td>
                  <td className="whitespace-nowrap text-[11px] text-muted-foreground">
                    {formatDateTime(w.startsAt)}
                  </td>
                  <td className="whitespace-nowrap text-[11px] text-muted-foreground">
                    {w.attendeeCount} / {w.capacity}
                  </td>
                  <td className="text-right">
                    <Button
                      variant="ghost"
                      className="!px-2 !py-1 text-xs text-destructive"
                      onClick={() => setPendingDelete({ id: w.id, title: w.title })}
                    >
                      Delete
                    </Button>
                  </td>
                </tr>
              ))}
            </DataTable>
          )}
        </Card>

        <Card>
          <h2 className="font-display text-base font-semibold text-foreground">Schedule a session</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Times are shown to members in their local format.
          </p>

          <div className="mt-4 space-y-3">
            <Field label="Title" htmlFor="w-title" required>
              <Input
                id="w-title"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="Managing exam-season overwhelm"
              />
            </Field>

            <Field label="Description" htmlFor="w-desc" required>
              <Textarea
                id="w-desc"
                rows={4}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                placeholder="What the session covers, in plain language."
              />
            </Field>

            <Field label="Host name" htmlFor="w-host" required>
              <Input
                id="w-host"
                value={draft.hostName}
                onChange={(e) => setDraft({ ...draft, hostName: e.target.value })}
                placeholder="AuraCare Wellbeing Team"
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Starts" htmlFor="w-start" required>
                <Input
                  id="w-start"
                  type="datetime-local"
                  value={draft.startsAt}
                  onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })}
                />
              </Field>
              <Field label="Ends" htmlFor="w-end" required>
                <Input
                  id="w-end"
                  type="datetime-local"
                  value={draft.endsAt}
                  onChange={(e) => setDraft({ ...draft, endsAt: e.target.value })}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Capacity" htmlFor="w-cap" hint="1–500">
                <Input
                  id="w-cap"
                  type="number"
                  min={1}
                  max={500}
                  value={draft.capacity}
                  onChange={(e) => setDraft({ ...draft, capacity: Number(e.target.value) || 1 })}
                />
              </Field>
              <Field label="Audience" htmlFor="w-plus">
                <label className="flex h-10 items-center gap-2 text-xs text-muted-foreground">
                  <input
                    id="w-plus"
                    type="checkbox"
                    checked={draft.plusOnly}
                    onChange={(e) => setDraft({ ...draft, plusOnly: e.target.checked })}
                    className="size-4 rounded border-border"
                  />
                  AuraPlus only
                </label>
              </Field>
            </div>

            {draft.startsAt && draft.endsAt && new Date(draft.endsAt) <= new Date(draft.startsAt) && (
              <p className="text-xs font-semibold text-destructive" role="alert">
                The session must end after it starts.
              </p>
            )}

            <Button loading={create.isPending} disabled={!valid} onClick={() => create.mutate()}>
              <Plus className="h-4 w-4" />
              Schedule session
            </Button>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)}
        title="Delete this workshop?"
        description={
          pendingDelete
            ? `"${pendingDelete.title}" and its registrations will be removed. Members will no longer see it.`
            : ""
        }
        confirmLabel="Delete"
        destructive
        pending={remove.isPending}
      />
    </div>
  );
}
