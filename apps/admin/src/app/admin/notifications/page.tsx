"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { Badge, Button, Card, Field, Input, Select, Textarea } from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Send, Users } from "lucide-react";

export default function NotificationsPage() {
  const { token } = useAuth();
  const [form, setForm] = React.useState({
    type: "platform_update",
    audience: "all",
    title: "",
    body: "",
  });
  const [result, setResult] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const broadcast = useMutation({
    mutationFn: () => api.broadcast(token!, form),
    onSuccess: (res) => {
      setResult(`Delivered to ${res.data.delivered} members who have not opted out of this category.`);
      setError(null);
      setForm({ ...form, title: "", body: "" });
    },
    onError: (err) => {
      setResult(null);
      setError(err instanceof ApiClientError ? err.message : "Broadcast failed");
    },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-plum">Notifications</h1>
        <p className="mt-1 text-sm text-muted">
          Send announcements. Members who opted out of a category will not receive it.
        </p>
      </div>

      {result && (
        <div className="flex items-start gap-2 rounded-2xl border border-success/20 bg-success/5 px-4 py-3 text-sm text-ink">
          <Users className="mt-0.5 h-4 w-4 text-success" />
          {result}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-2xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Card>
          <h2 className="text-sm font-semibold text-plum">Compose announcement</h2>

          <div className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category" htmlFor="type" required>
                <Select
                  id="type"
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                >
                  <option value="platform_update">Platform update</option>
                  <option value="community_announcement">Community announcement</option>
                  <option value="workshop_announcement">Workshop announcement</option>
                  <option value="membership">Membership notice</option>
                </Select>
              </Field>
              <Field label="Audience" htmlFor="audience" required>
                <Select
                  id="audience"
                  value={form.audience}
                  onChange={(e) => setForm({ ...form, audience: e.target.value })}
                >
                  <option value="all">Everyone</option>
                  <option value="plus">AuraPlus members</option>
                  <option value="free">Free members</option>
                  <option value="moderators">Moderators</option>
                  <option value="specialists">Specialists</option>
                </Select>
              </Field>
            </div>

            <Field label="Title" htmlFor="title" error={undefined} required>
              <Input
                id="title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="A short, calm headline"
                maxLength={140}
              />
            </Field>

            <Field label="Message" htmlFor="body" required>
              <Textarea
                id="body"
                rows={6}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
                placeholder="What do members need to know?"
                maxLength={1000}
              />
            </Field>

            <Button
              loading={broadcast.isPending}
              disabled={form.title.length < 3 || form.body.length < 3}
              onClick={() => broadcast.mutate()}
            >
              <Send className="h-4 w-4" />
              Send announcement
            </Button>
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <h2 className="text-sm font-semibold text-plum">Delivery rules</h2>
            <ul className="mt-3 space-y-2 text-xs leading-5 text-ink/75">
              <li>· Members can opt out of each notification category in their settings.</li>
              <li>· Broadcasts never include private journal content or health information.</li>
              <li>· Appointment reminders are sent by the scheduling service, not broadcasts.</li>
              <li>· An audit entry is recorded for every broadcast.</li>
            </ul>
          </Card>

          <Card className="!bg-lilac/70">
            <h2 className="text-sm font-semibold text-plum">Preview</h2>
            <div className="mt-3 rounded-2xl border border-lavender-100 bg-white p-4">
              <div className="flex items-center justify-between">
                <Badge tone="lavender">{form.type.replace(/_/g, " ")}</Badge>
                <span className="text-[10px] text-muted">just now</span>
              </div>
              <p className="mt-2 text-sm font-semibold text-plum">
                {form.title || "Notification title"}
              </p>
              <p className="mt-1 text-xs leading-5 text-muted">
                {form.body || "Notification body appears here as members will see it."}
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
