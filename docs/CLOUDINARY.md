# Cloudinary — setup steps

AuraCare stores member avatars in Cloudinary. The upload route and the metadata stripping are
implemented; all that is missing is an account.

## Where things stand

| Piece | Status |
|---|---|
| `POST /api/uploads/avatar` | Implemented — 5 MB cap, single file, format sniffed from bytes |
| `DELETE /api/uploads/avatar` | Implemented |
| `GET /api/uploads/capabilities` | Implemented — clients use this to hide the control when unconfigured |
| Metadata stripping (EXIF/GPS) | Implemented with sharp, before the file leaves the server |
| Asset deletion on account deletion | Implemented |
| Cloudinary account + credentials | Configured and verified live |
| Upload UI (website, mobile) | **Not built yet** |

With no credentials the route returns `503 NOT_CONFIGURED` and `capabilities.avatarUpload` is
`false`. Nothing pretends to work.

---

## 1. Create the account

1. Sign up at cloudinary.com (free tier: 25 GB storage, 25 GB bandwidth).
2. Open **Dashboard → Product Environment Credentials** and copy the three values.

## 2. Add the credentials

In the API environment (locally `.env`, in production your secret manager):

```dotenv
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=123456789012345
CLOUDINARY_API_SECRET=your-api-secret
```

Restart the API. `GET /api/uploads/capabilities` should then report `avatarUpload: true`.

**If it still reports `false`,** check for an empty variable in your shell:

```bash
echo "[${CLOUDINARY_CLOUD_NAME:-unset}]"
```

dotenv does not override variables that already exist in the environment, even when they are
empty strings — so a stray `CLOUDINARY_CLOUD_NAME=""` from an earlier command silently disables
uploads while `.env` looks correct. `scripts/start-api.sh` unsets the optional integrations
before loading `.env` to avoid exactly this.

**The secret is server-side only.** Never put it in a `NEXT_PUBLIC_*` variable or the Flutter
binary — a leaked secret allows anyone to upload to, and delete from, your account.

## 3. Verify it works

```bash
TOKEN=$(curl -s -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"aria@example.com","password":"AuraCare!Demo1"}' \
  | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).data.tokens.accessToken))")

# capabilities should now be true
curl -s -H "Authorization: Bearer $TOKEN" http://localhost:4000/api/uploads/capabilities

# upload any phone photo; the response returns the stored URL
curl -s -X POST -H "Authorization: Bearer $TOKEN" \
  -F "avatar=@/path/to/photo.jpg" http://localhost:4000/api/uploads/avatar
```

Then confirm the stored asset carries no GPS data. Download the returned `avatarUrl` and run:

```bash
curl -s "<avatarUrl>" -o /tmp/check.jpg
node -e "require('sharp')('/tmp/check.jpg').metadata().then(m=>console.log('exif:', m.exif))"
```

`exif: undefined` is the correct result.

## 4. How the implementation behaves

- **Format is sniffed from the bytes**, not the declared `Content-Type`. JPEG, PNG and WebP are
  accepted; anything else is rejected. An SVG or HTML file renamed to `.png` would otherwise be
  stored and served as a document that can execute script.
- **The image is re-encoded locally with sharp** before upload: auto-oriented, cropped to a
  512×512 square, JPEG at quality 88. Re-encoding is what removes metadata — a Cloudinary
  transformation would leave the original untouched.
- **One asset per member.** The public id is `auracare/avatars/{userId}`, with `overwrite` and
  `invalidate` set, so replacing an avatar overwrites rather than orphaning the old file.
- **Account deletion destroys the asset.** Soft-deleting the user row does not touch object
  storage, so `DELETE /api/users/me` explicitly deletes the image.

A note on a common misconception: Cloudinary's `image_metadata` upload parameter does **not**
strip metadata — it asks the API to *return* metadata in the response. Stripping has to happen
before upload, which is why sharp is used. The test suite asserts this against a real EXIF-bearing
JPEG containing GPS coordinates.

## 5. UI still to build

| Surface | Where |
|---|---|
| Website | `/dashboard` profile area — file input; read `capabilities` first |
| Mobile | `apps/mobile/lib/features/profile/profile_screen.dart` — `image_picker`, then multipart POST |
| Admin | Member detail panel — display only; staff must never change an avatar |

## 6. Before going live

- [ ] Restrict the API key in Cloudinary to upload/delete only, not full account access
- [ ] Confirm the free-tier limits are acceptable, or set a usage alert in the console
- [ ] Decide whether to enable signed-URL delivery (not needed for avatars, which are only shown
      to signed-in members)
