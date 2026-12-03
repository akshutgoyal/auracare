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

## 5. Mobile (`apps/mobile`) — Android

### 5.1 Verify the bundle

```bash
cd apps/mobile
npx expo export --platform android --output-dir dist
```

Expected: a Hermes bytecode bundle around 3 MB. If this succeeds, the app compiles.

### 5.2 Build a preview APK with EAS

```bash
npm install -g eas-cli
eas login
cd apps/mobile
eas build:configure
```

`eas.json`:

```json
{
  "build": {
    "preview": {
      "distribution": "internal",
      "android": { "buildType": "apk" }
    },
    "production": {
      "android": { "buildType": "app-bundle" }
    }
  }
}
```

```bash
eas build -p android --profile preview     # installable .apk
eas build -p android --profile production  # .aab for Play Store
```

### 5.3 Build locally

Requires JDK 17 and the Android SDK.

```bash
cd apps/mobile
npx expo prebuild --platform android
cd android
./gradlew assembleRelease
# → android/app/build/outputs/apk/release/app-release.apk
```

Signing: generate a keystore and reference it in `android/gradle.properties`
(`MYAPP_UPLOAD_STORE_FILE`, `MYAPP_UPLOAD_STORE_PASSWORD`, `MYAPP_UPLOAD_KEY_ALIAS`,
`MYAPP_UPLOAD_KEY_PASSWORD`). **Back up the keystore** — losing it prevents Play Store updates.

### 5.4 Point the app at production

```bash
EXPO_PUBLIC_API_URL="https://api.auracare.app"
```

Set this in `eas.json` under `build.<profile>.env` so release builds bake in the right origin.

### 5.5 iOS later

The architecture is platform-neutral (Expo Router, SecureStore, React Native components). To ship
iOS: add the platform in EAS, supply an Apple Developer account, and run
`eas build -p ios`. No application logic changes are required.

---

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
