# Render deployment — step by step

Repo: `github.com/akshutgoyal/auracare` (private). Blueprint: `render.yaml`.

Region is **Singapore** for all three services. Render has no Sydney region, so the API cannot be
co-located with the Supabase project in `ap-southeast-2`; expect roughly 100–150 ms per database
query.

---

## 0. Prerequisites

- The repository is pushed and CI is green.
- Supabase project is reachable from IPv4 — the **pooled** host, not the direct one. See
  `docs/SUPABASE.md` §1.5.
- Cloudinary credentials to hand.

---

## 1. Create the Blueprint

Render dashboard → **New → Blueprint** → connect GitHub → select `akshutgoyal/auracare`.

Render reads `render.yaml` and shows three services: `auracare-api`, `aura-care`, `auracare-admin`.

It will prompt for every variable marked `sync: false`. Have the values ready before you start.

---

## 2. Environment variables — paste everything at once

In each service, use **Environment → Add from .env** and paste the block. Doing it per-variable is
slow and error-prone.

### `auracare-api`

```dotenv
# BOTH must be Supabase POOLER endpoints. The direct db.* host is IPv6-only and
# Render's egress is IPv4, so it simply cannot be reached from here — including
# for migrations. Use the pooler on two ports:
#   :6543 transaction mode -> the running app
#   :5432 session mode     -> `prisma migrate deploy` (needs DDL + advisory locks)
DATABASE_URL=postgresql://postgres.ahxvtsqmosegosprofmu:YOUR_PASSWORD@aws-0-ap-southeast-2.pooler.supabase.com:6543/postgres?sslmode=require&pgbouncer=true&connection_limit=1
DIRECT_URL=postgresql://postgres.ahxvtsqmosegosprofmu:YOUR_PASSWORD@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres?sslmode=require

# Generate fresh ones for production — do not reuse the dev placeholders.
JWT_ACCESS_SECRET=<64 hex chars>
JWT_REFRESH_SECRET=<64 hex chars>
AUDIT_HMAC_KEY=<32+ chars>

# 64 hex chars (32 bytes) — AES-256-GCM.
#
# Generate a FRESH one for production while the database still holds only demo
# data. The current local value is the literal "0123456789abcdef..." placeholder,
# which is trivially guessable and must not protect real journals.
#
# Once real members exist, this value becomes permanent and unrecoverable:
# ciphertext lives in the database and only this key decrypts it. Changing it
# later makes every journal unreadable. Back it up in a secret manager before
# the first real signup.
JOURNAL_ENCRYPTION_KEY=<64 hex chars, generated fresh>

CLOUDINARY_CLOUD_NAME=mymlb1jk
CLOUDINARY_API_KEY=896957795394261
CLOUDINARY_API_SECRET=<your secret>
```

`NODE_ENV`, `PORT`, `TRUST_PROXY_HOPS`, `COOKIE_SAME_SITE`, `COOKIE_DOMAIN`, `WEB_ORIGIN`,
`ADMIN_ORIGIN` and `API_BASE_URL` are already set by the blueprint — do not override them.

### `aura-care` (website)

Nothing to enter. `NEXT_PUBLIC_API_URL` is deliberately empty so the browser calls the same origin,
and `API_PROXY_TARGET` points the `/api/*` rewrite at the API.

### `auracare-admin`

Nothing to enter. It calls the API cross-site, which is why `COOKIE_SAME_SITE=none` is set on the
API.

---

## 3. First deploy

1. Click **Apply**. Render clones, installs, builds shared packages, then builds each service.
2. The API's start command runs `prisma migrate deploy` before the server starts, so the schema is
   applied automatically.
3. Wait for `auracare-api` to report healthy at `/health`.

Build takes several minutes on the first run; later deploys reuse the pnpm store.

---

## 4. Verify in this order

Stop at the first failure — a later check passing while an earlier one fails usually means you are
looking at stale output.

**1. API is alive**

```bash
curl https://auracare-api.onrender.com/health
# {"status":"ok","service":"auracare-api",...}
```

**2. It reaches Supabase**

```bash
curl -X POST https://auracare-api.onrender.com/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"aria@example.com","password":"AuraCare!Demo1"}'
```

A 200 with a token means the pooled connection and Prisma client both work. A 500 here is almost
always a bad `DATABASE_URL`.

**3. Cloudinary is wired**

```bash
curl -H "Authorization: Bearer <token>" \
  https://auracare-api.onrender.com/api/uploads/capabilities
# {"success":true,"data":{"avatarUpload":true}}
```

**4. The website proxies to the API**

```bash
curl https://aura-care.onrender.com/api/health
```

This must return the same JSON as step 1. If it 404s, `API_PROXY_TARGET` was missing at build
time — it is inlined by `next.config.mjs` during the build, so set it and redeploy.

**5. Login through the website**, in a browser. Watch the network tab: the refresh cookie must be
set on `aura-care.onrender.com`, not on the API host. That is what makes `SameSite=Lax` valid.

**6. Admin panel** at `https://auracare-admin.onrender.com/login` with `admin@auracare.app`.

---

## 5. Known limitations once live

| Item | Effect |
|---|---|
| Singapore ↔ Sydney latency | ~100–150 ms per query. A page issuing five queries adds ~0.5 s. |
| Demo data is present | The database still holds the seeded accounts and demonstration posts. Clear them before real members. |
| Email is not wired | Verification and guardian-consent emails still log to the server console. The `/verify-email` and `/guardian-consent` pages also do not exist yet. |
| Payments disabled | `paymentsEnabled: false`, pricing shows "Pricing to be announced". |
| Admin is publicly reachable | Nothing sits in front of it. Put Cloudflare Access or an IP allowlist in front before real data. |
| Free plan | Spins down when idle; first request takes 30–50 s. The blueprint uses `starter`. |
| Rate limits are in-memory | Fine for one instance. Scale past one and limits multiply per instance. |

---

## 6. Custom domain later

Add `aura-care.xyz` to the website service in Render → Settings → Custom Domains, then point DNS
at the target Render gives you. If you front it with Cloudflare, set `TRUST_PROXY_HOPS=2` on the
API and switch `COOKIE_SAME_SITE` back to `lax` once the site and API share the registrable domain.
