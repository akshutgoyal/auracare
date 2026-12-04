# Cloudinary — what is needed

Avatar uploads. Currently `UserProfile.avatarUrl` exists and is rendered by the shared
`Avatar` component, but **nothing writes to it** — there is no upload route, no client
instructions, and no UI. The `multer` dependency is installed and unused.

## 1. Account setup

1. Create a free account at cloudinary.com (25 GB storage / 25 GB bandwidth on the free tier).
2. From **Dashboard → Product Environment Credentials**, copy:
   - Cloud name
   - API key
   - API secret
3. Put them in the API environment:

```dotenv
CLOUDINARY_CLOUD_NAME=your-cloud
CLOUDINARY_API_KEY=123456789012345
CLOUDINARY_API_SECRET=your-secret
```

The secret stays **server-side only**. It must never appear in `NEXT_PUBLIC_*` variables or the
Flutter binary — a leaked secret lets anyone upload to, or delete from, your account.

## 2. Upload route

`POST /api/uploads/avatar`, authenticated, using `multer` with a memory store:

- **Size cap:** 5 MB.
- **MIME allowlist:** `image/jpeg`, `image/png`, `image/webp`. Reject by inspecting actual
  file bytes, not just the `Content-Type` header the client sends.
- **Server-signed upload:** use the Cloudinary SDK's `upload_stream`, never an unsigned preset.
- **Deterministic public id:** `auracare/avatars/{userId}` so repeated uploads replace the
  previous image instead of accumulating orphans.
- **Store the result:** write `secure_url` to `UserProfile.avatarUrl`, and delete the previous
  asset if the public id changed.

## 3. Privacy requirements specific to this product

This is a mental-health platform for young people, so media handling is not cosmetic:

1. **Strip EXIF metadata.** A phone photo usually carries GPS coordinates, device model and a
   timestamp. Uploading a face plus a home location would be a genuine safeguarding incident.
   Strip on upload (`image_metadata: false` / `strip_metadata`) — do not rely on the client.
2. **No original-file retention.** Deliver a resized variant (`w_256,h_256,c_fill,g_face`) so the
   full-resolution original is never served.
3. **Delete on account deletion.** The account-deletion flow currently soft-deletes the user; it
   must also destroy the Cloudinary asset.
4. **Do not enable auto-moderation that stores images for review** unless that storage is covered
   by your retention policy.

## 4. UI wiring (three surfaces)

| Surface | Where |
|---|---|
| Website | `/dashboard` profile area — file input + crop preview |
| Mobile | `apps/mobile/lib/features/profile/profile_screen.dart` — `image_picker`, then multipart POST |
| Admin | Member detail panel — read-only display plus a moderation remove action |

Uploads are member-initiated only. Staff must never be able to change a member's avatar.

## 5. Testing without an account

Because the route is only mounted when the credentials are present, the app degrades honestly:
no credentials means no upload endpoint, and the UI should hide the upload control rather than
show a button that fails. Do not add a fake success path.

## 6. Verification checklist

- [ ] Upload a JPEG with GPS EXIF → confirm the stored asset has no metadata
- [ ] Upload a 6 MB file → rejected with a clear error
- [ ] Upload a `.txt` renamed to `.png` → rejected
- [ ] Replace an avatar → old asset deleted, no orphans
- [ ] Delete an account → asset destroyed
- [ ] Request an avatar as another member → only the resized URL is returned
