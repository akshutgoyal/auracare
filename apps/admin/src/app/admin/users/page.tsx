"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Field,
  Input,
  STATUS_LABEL,
  Select,
  Skeleton,
  formatDate,
} from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Search, ShieldAlert, UserCog } from "lucide-react";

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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.7rem]">Users</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Search, filter and manage accounts. Private journals are never exposed here.
        </p>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search email or name"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              className="!pl-10"
            />
          </div>
          <Select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
            <option value="">All roles</option>
            <option value="user">Members</option>
            <option value="moderator">Moderators</option>
            <option value="specialist">Specialists</option>
            <option value="super_admin">Super Admins</option>
          </Select>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="restricted">Restricted</option>
            <option value="suspended">Suspended</option>
            <option value="deactivated">Deactivated</option>
          </Select>
          <Select value={tier} onChange={(e) => { setTier(e.target.value); setPage(1); }}>
            <option value="">All plans</option>
            <option value="free">Free</option>
            <option value="plus">AuraPlus</option>
          </Select>
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card className="!p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-border bg-aura-soft/40 text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Member</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Plan</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.isLoading &&
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i}>
                      <td className="px-4 py-3" colSpan={5}>
                        <Skeleton className="h-8 w-full" />
                      </td>
                    </tr>
                  ))}
                {users.data?.data.items.map((u) => (
                  <tr
                    key={u.id}
                    onClick={() => { setSelected(u.id); setNewStatus(u.accountStatus); setError(null); }}
                    className={`cursor-pointer transition-colors ${
                      selected === u.id ? "bg-lavender-soft" : "hover:bg-aura-soft/40"
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={u.displayName} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">{u.displayName}</p>
                          <p className="truncate text-[11px] text-muted-foreground">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={ROLE_TONE[u.role] ?? "neutral"}>{u.role.replace("_", " ")}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-muted-foreground">{u.membershipTier === "plus" ? "AuraPlus" : "Free"}</span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS_TONE[u.accountStatus] ?? "neutral"}>
                        {STATUS_LABEL[u.accountStatus] ?? u.accountStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{formatDate(u.createdAt)}</td>
                  </tr>
                ))}
                {users.data?.data.items.length === 0 && (
                  <tr>
                    <td className="px-4 py-12 text-center text-sm text-muted-foreground" colSpan={5}>
                      No users match these filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-border px-4 py-3">
            <p className="text-xs text-muted-foreground">
              {users.data?.data.meta.total ?? 0} users · page {users.data?.data.meta.page ?? 1} of{" "}
              {users.data?.data.meta.totalPages ?? 1}
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= (users.data?.data.meta.totalPages ?? 1)}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </Card>

        <Card>
          {!selectedUser && (
            <>
              <UserCog className="h-6 w-6 text-lavender-400" />
              <p className="mt-3 text-sm font-medium text-foreground">Select a member</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                You can review account details and apply restrictions within your role&apos;s limits.
                Journals are not accessible from this panel under any circumstances.
              </p>
            </>
          )}

          {selectedUser && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Avatar name={selectedUser.displayName} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{selectedUser.displayName}</p>
                  <p className="truncate text-xs text-muted-foreground">{selectedUser.email}</p>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-3 rounded-md bg-lavender-soft/60 p-4 text-xs">
                <div>
                  <dt className="text-muted-foreground">Age band</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{selectedUser.ageBand}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Email verified</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{selectedUser.emailVerified ? "Yes" : "No"}</dd>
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

              {error && (
                <div role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                  {error}
                </div>
              )}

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
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Apply status change
                </Button>
              </div>

              {isSuperAdmin && (
                <div className="space-y-3 border-t border-border pt-4">
                  <Field label="Assign role" htmlFor="role" hint="Super Admin only. Cannot change your own role.">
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
              )}

              {selectedUser.deletionRequestedAt && (
                <div className="rounded-md border border-border bg-secondary/500 p-3 text-xs leading-relaxed text-muted-foreground/80">
                  Deletion was requested on {formatDate(selectedUser.deletionRequestedAt)}. Journals
                  will be purged by the retention job.
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
