"use client";

import * as React from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Avatar, Button } from "@auracare/ui";
import { api, ApiClientError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Camera, Loader2, Trash2 } from "lucide-react";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

/**
 * Avatar with an optional upload control.
 *
 * The control is only rendered when the deployment reports `avatarUpload`, so
 * a server without Cloudinary credentials shows a plain avatar instead of a
 * button that would fail. Files are validated client-side for size and type
 * to give an immediate message, but the server re-checks both — the browser
 * check is a convenience, not a security boundary.
 */
export function AvatarUploader() {
  const { user, token, updateUser } = useAuth();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const capabilities = useQuery({
    queryKey: ["upload-capabilities"],
    queryFn: () => api.uploadCapabilities(token!),
    enabled: Boolean(token),
    staleTime: 5 * 60 * 1000,
  });

  const upload = useMutation({
    mutationFn: (file: File) => api.uploadAvatar(token!, file),
    onSuccess: (res) => {
      updateUser({ avatarUrl: res.data.avatarUrl });
      setError(null);
      setNotice("Photo updated.");
    },
    onError: (err) => {
      setNotice(null);
      setError(err instanceof ApiClientError ? err.message : "Could not upload that photo.");
    },
  });

  const remove = useMutation({
    mutationFn: () => api.removeAvatar(token!),
    onSuccess: () => {
      updateUser({ avatarUrl: null });
      setError(null);
      setNotice("Photo removed.");
    },
    onError: (err) => {
      setNotice(null);
      setError(err instanceof ApiClientError ? err.message : "Could not remove that photo.");
    },
  });

  React.useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  if (!user) return null;

  const canUpload = capabilities.data?.data.avatarUpload === true;
  const busy = upload.isPending || remove.isPending;

  function handleFile(file: File | undefined) {
    setError(null);
    setNotice(null);
    if (!file) return;

    if (!ACCEPTED.includes(file.type)) {
      setError("Please choose a JPEG, PNG or WebP image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("That image is larger than 5 MB. Please choose a smaller file.");
      return;
    }
    upload.mutate(file);
  }

  return (
    <div className="flex items-center gap-4">
      <div className="relative">
        <Avatar name={user.displayName} src={user.avatarUrl} size="lg" />

        {canUpload && (
          <>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              aria-label="Change profile photo"
              className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-soft transition-colors hover:bg-lavender-soft disabled:opacity-60"
            >
              {upload.isPending ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <Camera className="size-3" />
              )}
            </button>

            <input
              ref={inputRef}
              type="file"
              accept={ACCEPTED.join(",")}
              className="sr-only"
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                // Reset so choosing the same file twice still fires onChange.
                e.target.value = "";
              }}
            />
          </>
        )}
      </div>

      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-foreground">{user.displayName}</p>
        <p className="text-xs text-muted-foreground">{user.email}</p>

        {canUpload && user.avatarUrl && (
          <Button
            variant="ghost"
            className="mt-1 !px-0 text-xs text-muted-foreground"
            loading={remove.isPending}
            disabled={busy}
            onClick={() => remove.mutate()}
          >
            <Trash2 className="size-3" />
            Remove photo
          </Button>
        )}

        {notice && (
          <p className="mt-1 text-xs font-medium text-sky-strong" role="status">
            {notice}
          </p>
        )}
        {error && (
          <p className="mt-1 text-xs font-semibold text-destructive" role="alert">
            {error}
          </p>
        )}
        {canUpload && !notice && !error && (
          <p className="mt-1 text-[11px] text-muted-foreground">
            Photos are resized and stripped of location data before storage.
          </p>
        )}
      </div>
    </div>
  );
}
