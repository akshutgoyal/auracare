# AuraCare — Deployment Guide

## Production checklist

- [ ] All secrets generated fresh (`JWT_*`, `JOURNAL_ENCRYPTION_KEY`, `AUDIT_HMAC_KEY`)
- [ ] `JOURNAL_ENCRYPTION_KEY` backed up in a secret manager — losing it makes every journal
      unreadable
- [ ] `NODE_ENV=production`
- [ ] `DATABASE_URL` points at managed PostgreSQL with TLS and automated backups
- [ ] HTTPS terminated in front of every service
- [ ] `WEB_ORIGIN` / `ADMIN_ORIGIN` set to the real domains (CORS is strict in production)
- [ ] `COOKIE_DOMAIN` set to your registrable domain
- [ ] SMTP configured
- [ ] Demo data cleared (`FORCE_SEED` never run in production)

---

## 1. Database

Managed PostgreSQL 16 (RDS, Cloud SQL, Neon, Supabase, Railway…). Enable:

- Automated daily backups + point-in-time recovery
- Encryption at rest
- TLS-required connections
- Network access restricted to the API

Apply migrations as a release step — never `migrate dev` in production:

```bash
pnpm --filter @auracare/database deploy   # prisma migrate deploy
```

Do **not** run the seed script in production; it exists to populate demonstration data.

**Journal key rotation.** `JournalEntry.encryptionKeyVersion` is reserved for this. To rotate:
decrypt with the old key, re-encrypt with the new one, increment the version, and keep the old key
available for reads until migration completes.

---

## 2. API (`apps/api`)

Build and run:

```bash
pnpm --filter @auracare/api build
node apps/api/dist/server.js
```

Hosts: Railway, Render, Fly.io, ECS, or a VPS behind nginx. Minimum: 1 vCPU / 1 GB.

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:4000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

`trust proxy` is enabled so rate limits key on the real client IP.

**Health check:** `GET /health`.

**Observability.** Pino emits structured JSON. Ship to your aggregator; tokens, cookies,
passwords and journal bodies are redacted before they reach a log sink.

**Scaling.** The API is stateless — scale horizontally. Two notes:
- Rate limiting is in-memory; move to Redis (`rate-limit-redis`) when running >1 instance.
- Audit writes use a database advisory lock, so the chain stays linear across instances.

---

## 3. Website (`apps/website`)

```bash
pnpm --filter @auracare/website build
pnpm --filter @auracare/website start   # port 3000
```

Deploy on Vercel (native) or any Node host. Set `NEXT_PUBLIC_API_URL` to the public API origin
at **build** time — it is inlined into the client bundle.

---

## 4. Admin panel (`apps/admin`)

```bash
pnpm --filter @auracare/admin build
pnpm --filter @auracare/admin start     # port 3001
```

**Deploy behind strong access control.** Recommended, in order of preference:

1. **Admin subdomain + zero-trust** (Cloudflare Access, Tailscale, Google IAP) — the panel is
   never publicly routable.
2. **Admin subdomain + IP allowlist** at the reverse proxy.
3. As a last resort, public subdomain relying solely on application RBAC (still safe, but exposes
   the login surface).

The app sends `X-Robots-Tag: noindex` and sets `robots: { index: false }`.

Serve on a distinct hostname from the website so cookies and origins stay separate:
`admin.auracare.app` vs `auracare.app`.

---

## 5. Mobile (`apps/mobile`) — Flutter / Android

### 5.1 Verify the build

```bash
cd apps/mobile
flutter pub get
flutter analyze          # should report no issues
flutter build apk --release --dart-define=API_URL="https://api.auracare.app"
```

Output: `build/app/outputs/flutter-apk/app-release.apk`. The release manifest sets
`android:usesCleartextTraffic="false"`, so it will only talk to an HTTPS endpoint.

### 5.2 Signing

The generated `android/app/build.gradle.kts` signs release builds with the debug key so
`flutter run --release` works out of the box. **Replace this before distributing.**

```bash
keytool -genkey -v -keystore ~/auracare-upload.jks \
  -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```

Create `android/key.properties` (never commit it):

```properties
storePassword=<password>
keyPassword=<password>
keyAlias=upload
storeFile=/home/you/auracare-upload.jks
```

Then in `android/app/build.gradle.kts`, load the properties and set
`signingConfig = signingConfigs.getByName("release")`.

**Back up the keystore.** Losing it prevents future Play Store updates to the same listing.

### 5.3 Play Store bundle

```bash
flutter build appbundle --release --dart-define=API_URL="https://api.auracare.app"
# → build/app/outputs/bundle/release/app-release.aab
```

Upload the `.aab`, not the APK, to the Play Console.

### 5.4 Pointing the app at your API

The base URL resolves in this order:

1. `--dart-define=API_URL=...` (used at build time, baked in)
2. `http://10.0.2.2:4000` on Android (emulator → host)
3. `http://localhost:4000` elsewhere

For release builds always pass `--dart-define=API_URL=https://api.auracare.app`.

### 5.5 iOS (later)

The app is platform-neutral Flutter. To ship iOS you need Xcode on macOS and an Apple Developer
account:

```bash
cd apps/mobile
flutter build ios --release --dart-define=API_URL="https://api.auracare.app"
```

No Dart changes are required. `flutter_secure_storage` maps to the iOS Keychain automatically.

## 6. Connecting payments (when pricing is approved)

1. Choose a provider. Razorpay suits Indian INR pricing and DPDP obligations; Stripe is the
   alternative.
2. Add `PAYMENT_PROVIDER_KEY` / `PAYMENT_PROVIDER_SECRET` to the environment.
3. Update `pricingConfig` in `apps/api/src/config/env.ts` with approved amounts.
4. Set `PlatformSetting.pricing` to `{ plusMonthlyInr, plusYearlyInr, label, paymentsEnabled: true }`.
5. Implement the provider webhook to write `Payment` rows and update `Membership`.
6. Flip `paymentsEnabled` in `GET /api/memberships/plans` — the UI already renders prices when
   present and "Pricing to be announced" otherwise.

Revenue appears on the admin dashboard automatically once a `Payment` row has `status = "paid"`.

---

## 7. Onboarding real specialists

1. Specialist registers a normal account.
2. A Super Admin sets their role to `specialist`.
3. They submit credentials (`POST /api/specialists/admin/...` flow / admin UI).
4. A Super Admin reviews and approves — **demonstration profiles must be rejected; the API refuses
   to verify them**.
5. Set `PlatformSetting.specialists.bookingsEnabled = true` and `isDemo = false` on real records.
6. Only then do bookings succeed, because the endpoint requires `status === "verified"`.

---

## 8. Post-deployment verification

```bash
curl https://api.auracare.app/health
```

1. Register on the website; sign in with the same credentials in the app.
2. Post from the app; confirm it appears in the admin moderation queue.
3. Remove it as a moderator; confirm it disappears from every feed.
4. Confirm `/api/admin/memberships` returns 403 for a moderator.
5. Confirm `/api/admin/stats` shows `revenueInr: null` until payments exist.
6. Confirm a demo specialist cannot be booked.
