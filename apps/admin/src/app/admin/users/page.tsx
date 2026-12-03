"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Avatar,
  Badge,
  Button,
  DataTable,
  EmptyState,
  Field,
  Input,
  PageHeading,
  Select,
  Skeleton,
  STATUS_LABEL,
  formatDate,
} from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Search, ShieldAlert, UserCog, Users } from "lucide-react";

const STATUS_TONE: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  active: "success",
  restricted: "warning",
  suspended: "danger",
  deactivated: "neutral",
};

const ROLE_TONE: Record<string, "lavender" | "success" | "warning" | "neutral"> = {
  super_admin: "lavender",
  moderator: "success",
  specialist: "warning",
  user: "neutral",
};

export default function UsersPage() {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();
  const [q, setQ] = React.useState("");
  const [role, setRole] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [tier, setTier] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [newStatus, setNewStatus] = React.useState("active");
  const [reason, setReason] = React.useState("");
  const [newRole, setNewRole] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const users = useQuery({
    queryKey: ["admin-users", q, role, status, tier, page],
    queryFn: () => api.users(token!, { q, role, status, tier, page, pageSize: 25 }),
    enabled: Boolean(token),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: string; reason: string }) =>
      api.updateUserStatus(token!, id, status, reason),
    onSuccess: () => {
      setSelected(null);
      setReason("");
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Update failed"),
  });

  const updateRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) => api.assignRole(token!, id, role),
    onSuccess: () => {
      setSelected(null);
      setNewRole("");
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err) => setError(err instanceof ApiClientError ? err.message : "Role update failed"),
  });

  const isSuperAdmin = user?.role === "super_admin";
  const selectedUser = users.data?.data.items.find((u) => u.id === selected);
  const items = users.data?.data.items ?? [];
  const meta = users.data?.data.meta;
  const filtersActive = Boolean(q || role || status || tier);

  return (
    <div className="space-y-5">
      <PageHeading
        title="Members"
        description="Search, filter and manage accounts. Private journals are never exposed here, under any circumstances."
      />

      {/* ── Filters ────────────────────────────────────────── */}
      <div className="rounded-card border border-border bg-card p-4 shadow-card">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search email or name"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              className="!pl-10"
              aria-label="Search members"
            />
          </div>
          <Select
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by role"
          >
            <option value="">All roles</option>
            <option value="user">Members</option>
            <option value="moderator">Moderators</option>
            <option value="specialist">Specialists</option>
            <option value="super_admin">Super Admins</option>
          </Select>
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="restricted">Restricted</option>
            <option value="suspended">Suspended</option>
            <option value="deactivated">Deactivated</option>
          </Select>
          <Select
            value={tier}
            onChange={(e) => {
              setTier(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by plan"
          >
            <option value="">All plans</option>
            <option value="free">Free</option>
            <option value="plus">AuraPlus</option>
          </Select>
        </div>
        {filtersActive ? (
          <button
            type="button"
            onClick={() => {
              setQ("");
              setRole("");
              setStatus("");
              setTier("");
              setPage(1);
            }}
            className="mt-3 text-xs font-semibold text-primary"
          >
            Clear filters
          </button>
        ) : null}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        {/* ── Table ────────────────────────────────────────── */}
        <DataTable
          head={["Member", "Role", "Plan", "Status", "Joined"]}
          empty={
            !users.isLoading && items.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Users className="size-7" />}
                  title="No matching members"
                  description={
                    filtersActive
                      ? "No accounts match these filters. Try widening your search."
                      : "Once people create accounts they will appear here."
                  }
                />
              </div>
            ) : null
          }
        >
          {users.isLoading
            ? Array.from({ length: 6 }).map((_, i) => (
                <tr key={i}>
                  <td colSpan={5}>
                    <Skeleton className="h-8 w-full" />
                  </td>
                </tr>
              ))
            : items.map((u) => (
                <tr
                  key={u.id}
                  onClick={() => {
                    setSelected(u.id);
                    setNewStatus(u.accountStatus);
                    setError(null);
                  }}
                  className={
                    selected === u.id
                      ? "cursor-pointer bg-lavender-soft"
                      : "cursor-pointer hover:bg-lavender-soft/40"
                  }
                >
                  <td>
                    <div className="flex items-center gap-2.5">
                      <Avatar name={u.displayName} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {u.displayName}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td>
                    <Badge tone={ROLE_TONE[u.role] ?? "neutral"}>
                      {u.role.replace("_", " ")}
                    </Badge>
                  </td>
                  <td>
                    <span className="text-xs text-muted-foreground">
                      {u.membershipTier === "plus" ? "AuraPlus" : "Free"}
                    </span>
                  </td>
                  <td>
                    <Badge tone={STATUS_TONE[u.accountStatus] ?? "neutral"}>
                      {STATUS_LABEL[u.accountStatus] ?? u.accountStatus}
                    </Badge>
                  </td>
                  <td className="text-xs text-muted-foreground">{formatDate(u.createdAt)}</td>
                </tr>
              ))}
        </DataTable>

        {/* ── Detail / actions ─────────────────────────────── */}
        <div className="aura-card self-start">
          {!selectedUser ? (
            <>
              <span className="flex size-11 items-center justify-center rounded-xl bg-lavender-soft text-accent-foreground">
                <UserCog className="size-5" />
              </span>
              <p className="mt-4 text-sm font-semibold text-foreground">Select a member</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Review account details and apply restrictions within your role&apos;s limits.
                Journals are not accessible from this panel under any circumstances.
              </p>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Avatar name={selectedUser.displayName} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {selectedUser.displayName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{selectedUser.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="ml-auto text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                >
                  Close
                </button>
              </div>

              <dl className="grid grid-cols-2 gap-3 rounded-lg bg-lavender-soft/60 p-4 text-xs">
                <div>
                  <dt className="text-muted-foreground">Age band</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{selectedUser.ageBand}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Email verified</dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {selectedUser.emailVerified ? "Yes" : "No"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Plan</dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {selectedUser.membershipTier === "plus" ? "AuraPlus" : "Free"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Last active</dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {selectedUser.lastActiveAt ? formatDate(selectedUser.lastActiveAt) : "—"}
                  </dd>
                </div>
              </dl>

              {error ? (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-xs text-destructive"
                >
                  {error}
                </div>
              ) : null}

              <div className="space-y-3 border-t border-border pt-4">
                <Field label="Account status" htmlFor="status">
                  <Select id="status" value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                    <option value="active">Active</option>
                    <option value="restricted">Restricted (can read, cannot post)</option>
                    <option value="suspended">Suspended (no access)</option>
                    {isSuperAdmin && <option value="deactivated">Deactivated</option>}
                  </Select>
                </Field>
                <Field label="Reason" htmlFor="reason" hint="Recorded in the audit log." required>
                  <Input
                    id="reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Repeated guideline violations"
                  />
                </Field>
                <Button
                  className="w-full"
                  size="sm"
                  disabled={reason.trim().length < 5}
                  loading={updateStatus.isPending}
                  onClick={() =>
                    updateStatus.mutate({ id: selectedUser.id, status: newStatus, reason })
                  }
                >
                  <ShieldAlert className="size-3.5" />
                  Apply status change
                </Button>
              </div>

              {isSuperAdmin ? (
                <div className="space-y-3 border-t border-border pt-4">
                  <Field
                    label="Assign role"
                    htmlFor="role"
                    hint="Super Admin only. You cannot change your own role."
                  >
                    <Select id="role" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
                      <option value="">Select a role…</option>
                      <option value="user">Member</option>
                      <option value="moderator">Moderator</option>
                      <option value="specialist">Specialist</option>
                      <option value="super_admin">Super Admin</option>
                    </Select>
                  </Field>
                  <Button
                    variant="secondary"
                    className="w-full"
                    size="sm"
                    disabled={!newRole || selectedUser.id === user?.id}
                    loading={updateRole.isPending}
                    onClick={() => updateRole.mutate({ id: selectedUser.id, role: newRole })}
                  >
                    Update role
                  </Button>
                </div>
              ) : null}

              {selectedUser.deletionRequestedAt ? (
                <div className="rounded-lg border border-border bg-muted/70 p-3 text-xs leading-relaxed text-muted-foreground">
                  Deletion was requested on {formatDate(selectedUser.deletionRequestedAt)}. Journals
                  will be purged by the retention job.
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {/* ── Pagination ─────────────────────────────────────── */}
      {meta && meta.totalPages > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            {meta.total.toLocaleString("en-IN")} members · page {meta.page} of {meta.totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
