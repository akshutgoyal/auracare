# AuraCare — Deployment Guide

Target domain: **aura-care.xyz**, proxied through Cloudflare.

## Production checklist

- [ ] All secrets generated fresh (`JWT_*`, `JOURNAL_ENCRYPTION_KEY`, `AUDIT_HMAC_KEY`)
- [ ] `JOURNAL_ENCRYPTION_KEY` backed up in a secret manager — losing it makes every journal
      unreadable
- [ ] `NODE_ENV=production`
- [ ] `DATABASE_URL` points at managed PostgreSQL with TLS and automated backups
- [ ] HTTPS terminated in front of every service
- [ ] `WEB_ORIGIN` / `ADMIN_ORIGIN` set to the real domains (CORS is strict in production)
- [ ] `COOKIE_DOMAIN=.aura-care.xyz` (leading dot so the cookie spans the apex and subdomains)
- [ ] `TRUST_PROXY_HOPS=2` when Cloudflare is proxying (see §6 — this is not optional)
- [ ] `ENABLE_API_DOCS` left unset so Swagger is not public
- [ ] SMTP configured
- [ ] Demo data cleared (`FORCE_SEED` never run in production)

Generate secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"  # JWT / journal key
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"  # audit HMAC
```

---

## 0. Domain and DNS

1. Register `aura-care.xyz` and, in the registrar panel (gen.xyz), replace the default
   nameservers with the two Cloudflare assigns. Nothing else resolves until this propagates.
2. In Cloudflare DNS:

| Type | Name  | Content                | Proxy    |
|------|-------|------------------------|----------|
| A    | `@`   | origin IPv4            | Proxied  |
| CNAME| `www` | `aura-care.xyz`        | Proxied  |
| A    | `api` | origin IPv4            | Proxied  |
| A    | `admin`| origin IPv4           | Proxied  |

3. TLS mode: **Full (strict)**. Never "Flexible" — it produces a redirect loop because the
   origin believes the request arrived over HTTP.
4. Turn on **Always Use HTTPS** and **Automatic HTTPS Rewrites**.

### Origin firewall

Allow inbound 80/443 only from Cloudflare's published ranges, so the origin cannot be
reached directly by IP (which would bypass WAF rules and rate limiting). Block all other
inbound except your SSH source.

---

## 1. Database

Managed PostgreSQL 16 or newer (Supabase, Neon, RDS, Railway…). Supabase currently provisions
17.x; the schema and migrations are not version-specific, and the data was verified against a
Supabase 17 project. Enable:

- Automated daily backups + point-in-time recovery
- Encryption at rest
- TLS-required connections
- Network access restricted to the API

Apply migrations as a release step — never `migrate dev` in production:

```bash
pnpm run --filter @auracare/database deploy   # prisma migrate deploy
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
`admin.aura-care.xyz` vs `aura-care.xyz`.

---

## 5. Mobile (`apps/mobile`) — Flutter / Android

### 5.1 Verify the build

```bash
cd apps/mobile
flutter pub get
flutter analyze          # should report no issues
flutter build apk --release --dart-define=API_URL="https://aura-care.xyz"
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
flutter build appbundle --release --dart-define=API_URL="https://aura-care.xyz"
# → build/app/outputs/bundle/release/app-release.aab
```

Upload the `.aab`, not the APK, to the Play Console.

### 5.4 Pointing the app at your API

The base URL resolves in this order:

1. `--dart-define=API_URL=...` (used at build time, baked in)
2. `http://10.0.2.2:4000` on Android (emulator → host)
3. `http://localhost:4000` elsewhere

For release builds always pass `--dart-define=API_URL=https://aura-care.xyz`.

The app now throws at startup if a release build has no `API_URL`, rather than silently
defaulting to an emulator address. `pnpm mobile:build` fails unless `API_URL` is set.

### 5.5 iOS (later)

The app is platform-neutral Flutter. To ship iOS you need Xcode on macOS and an Apple Developer
account:

```bash
cd apps/mobile
flutter build ios --release --dart-define=API_URL="https://aura-care.xyz"
```

No Dart changes are required. `flutter_secure_storage` maps to the iOS Keychain automatically.

## 5.6 Render

`render.yaml` defines three services: `auracare-api`, `aura-care` (website) and
`auracare-admin`. Create a Blueprint in Render and point it at the repo; it reads the file.

### The cookie decision that drives the layout

Two options exist for the website/API relationship:

| Layout | Cookie | Trade-off |
|---|---|---|
| Website proxies `/api/*` to the API (used here) | `SameSite=Lax` | Same origin, so cookies are first-party and never cross-site. Requires `API_PROXY_TARGET`. |
| Website calls `auracare-api.onrender.com` directly | `SameSite=None` | Simpler, but every API call is cross-site, so CSRF exposure widens and some browsers block third-party cookies outright. |

The blueprint takes the first option. `next.config.mjs` installs the rewrite only when
`API_PROXY_TARGET` is set, so local development is unaffected.

`COOKIE_DOMAIN` must stay **empty** on Render: `onrender.com` is on the public suffix list, so a
cookie scoped to it is rejected by the browser. Empty means the cookie binds to the API's own
hostname.

### Ports

Render assigns `$PORT` at runtime. Both Next.js start scripts and the Dockerfiles read it, falling
back to 3000/3001 locally. A hardcoded port causes a deploy to fail its health check.

### Migrations on deploy

The API's start command runs `prisma migrate deploy` before `node dist/server.js`, so schema
changes apply on each release. `DIRECT_URL` must be set, because the schema requires it and Prisma
does not fall back to `DATABASE_URL`.

### Region

Render offers **Oregon, Ohio, Virginia, Frankfurt and Singapore** only — there is no Sydney
region. The Supabase project is in `ap-southeast-2` (Sydney), so co-location is impossible;
Singapore is the closest option at roughly 100-150 ms per query. Keep all three services in one
region so website → API traffic stays on Render's internal network instead of crossing the public
internet.

### Health check

The API answers on both `/health` and `/api/health`. The bare path is what the blueprint checks;
the `/api` form is reachable through the website's proxy, so an external monitor can probe the
public hostname. Neither touches the database on purpose — a liveness probe that fails during a
brief Postgres hiccup would cause the platform to kill a healthy process.

### Free vs paid

The free plan spins services down after inactivity and does not support pre-deploy commands or
persistent disks. A cold start of roughly 30-50 seconds is normal on free. Use `starter` or above
for anything a member will actually use.

### Custom domain

Add `aura-care.xyz` to the website service in Render, then point DNS at it. If you front it with
Cloudflare, set `TRUST_PROXY_HOPS=2`; with Render's proxy alone it stays `1`.

---

## 6. Cloudflare specifics — read before going live

### 6.1 `TRUST_PROXY_HOPS=2`

With Cloudflare proxying, requests arrive as `member → Cloudflare → origin`, which is **two**
hops. Leave the default of `1` and `req.ip` resolves to a Cloudflare edge address, so
every visitor shares one rate-limit bucket — a single person tripping the login limiter would
lock out the whole platform, and audit logs would record Cloudflare's IP instead of the member's
hashed IP.

Set `TRUST_PROXY_HOPS=2` on the API and strip any inbound `X-Forwarded-For` / `CF-Connecting-IP`
at the origin so a client cannot spoof them.

### 6.2 The cookie problem — choose your URL layout carefully

`refreshCookieOptions()` uses `sameSite: "lax"` with `path: "/api/auth"`. If the website is
served from `aura-care.xyz` and the API from `api.aura-care.xyz`, those are **cross-site**, and
a `lax` cookie is never sent. Login appears to succeed, then the next request 401s.

Two workable layouts:

**A. Same-origin API (recommended).** Serve the API under the apex domain:

```
aura-care.xyz          → website
aura-care.xyz/api/*    → API (proxied to :4000)
admin.aura-care.xyz    → admin panel
```

`sameSite: "lax"` stays valid and no cookie changes are needed. `NEXT_PUBLIC_API_URL` should be
`https://aura-care.xyz` so the browser calls the same origin it loaded from.

**B. Separate API subdomain.** Keep `api.aura-care.xyz` and change the cookie to
`sameSite: "none"; secure: true`, with `COOKIE_DOMAIN=.aura-care.xyz`. This works but widens CSRF
exposure, so the origin allowlist (`WEB_ORIGIN` / `ADMIN_ORIGIN`) must be exact.

Do not mix the two — a `lax` cookie with a split domain fails silently.

### 6.3 Protect the admin panel

Put `admin.aura-care.xyz` behind **Cloudflare Access** (or an equivalent zero-trust proxy) so it
is never publicly reachable. Application RBAC still applies, but the login form should not be
internet-facing at all.

### 6.4 Rate limiting across instances

Rate limiters are in-memory. With more than one API instance, each keeps its own counters, so
limits multiply. Move to `rate-limit-redis` before scaling horizontally.

### 6.5 Rebuilding for a new API URL

`NEXT_PUBLIC_API_URL` is inlined into the client bundle at build time. Changing it requires
rebuilding the website and admin images — passing a different runtime env var does nothing.

## 7. Connecting payments (when pricing is approved)

The `Payment` model, `PaymentStatus` enum and membership tiers already exist; nothing writes to
them yet.

1. Use Razorpay in **test mode** first (`rzp_test_...`). Test credentials are issued per-account
   in the Razorpay dashboard — they cannot be shared or hardcoded here.
2. Add `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` to the environment.
3. `POST /api/memberships/checkout` creates an order and returns its id.
4. Verify the payment signature with HMAC-SHA256 over `order_id|payment_id` using the key secret.
   Without this step a client can forge a successful payment.
5. **Webhook body handling:** the webhook signature is computed over the *raw* request body.
   `app.ts` currently applies `express.json()` globally, so the webhook route must mount
   `express.raw({ type: "application/json" })` **before** the JSON parser, or every signature
   check fails.
6. On a verified webhook, write a `Payment` row (`provider`, `providerRef`, `status`) and update
   `Membership.tier`.
7. Set `PlatformSetting.pricing` to `{ plusMonthlyInr, plusYearlyInr, label, paymentsEnabled: true }`
   only once real prices are approved. Until then the API reports `paymentsEnabled: false` and
   the honest "Pricing to be announced" label.
6. Flip `paymentsEnabled` in `GET /api/memberships/plans` — the UI already renders prices when
   present and "Pricing to be announced" otherwise.

Revenue appears on the admin dashboard automatically once a `Payment` row has `status = "paid"`.

---

## 8. Email (SMTP)

Email is currently **stubbed**: `apps/api/src/lib/mailer.ts` logs messages to the console. Setting
`SMTP_HOST` does not send anything — a real transport must be wired in first.

### Gmail (testing only)

1. Enable 2-Step Verification on the Google account.
2. Create an App Password at `myaccount.google.com/apppasswords` (16 characters).
3. Configure:

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=youraccount@gmail.com
SMTP_PASSWORD=abcd efgh ijkl mnop    # the App Password, not the account password
SMTP_FROM="AuraCare <youraccount@gmail.com>"
```

Port 587 uses STARTTLS. Port 465 needs `secure: true` instead.

Gmail is fine for a smoke test and unsuitable for production: ~500 recipients/day, the `From`
header is rewritten, deliverability is poor (password resets land in spam), and the account is a
single point of failure. Use Resend, Brevo or Postmark in production — same four variables, no
code change.

### Two gaps that block the flows these emails serve

Even with working SMTP these will dead-end:

1. `sendEmailVerification` links to `/verify-email`, and `sendGuardianConsent` links to
   `/guardian-consent`. **Neither page exists** in `apps/website`.
2. There is no guardian-consent API endpoint, and `sendGuardianConsent` currently reuses
   `emailVerifyToken` as the guardian token.

Fix these before enabling email, or a 16-year-old's guardian will click a 404.

### Safeguarding alerts must not depend on email alone

`sendSafeguardingAlert` notifies moderators when a serious report is escalated. If SMTP is down,
escalation silently reaches nobody. The report must also surface as a hard, blocking item in the
admin moderation queue, independent of email delivery.

---

## 9. Onboarding real specialists

1. Specialist registers a normal account.
2. A Super Admin sets their role to `specialist`.
3. They submit credentials (`POST /api/specialists/admin/...` flow / admin UI).
4. A Super Admin reviews and approves — **demonstration profiles must be rejected; the API refuses
   to verify them**.
5. Set `PlatformSetting.specialists.bookingsEnabled = true` and `isDemo = false` on real records.
6. Only then do bookings succeed, because the endpoint requires `status === "verified"`.

---

## 10. Post-deployment verification

```bash
curl https://aura-care.xyz/health
```

1. Register on the website; sign in with the same credentials in the app.
2. Post from the app; confirm it appears in the admin moderation queue.
3. Remove it as a moderator; confirm it disappears from every feed.
4. Confirm `/api/admin/memberships` returns 403 for a moderator.
5. Confirm `/api/admin/stats` shows `revenueInr: null` until payments exist.
6. Confirm a demo specialist cannot be booked.
