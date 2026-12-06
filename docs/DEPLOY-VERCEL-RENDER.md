# Deploying: Vercel (website + admin) + Render (API)

Three services, two platforms, one database (Supabase).

```
aura-care.xyz      → website   ─┐
aura-care.xyz/api/* → proxy ────┼─→ auracare-api-zbf6.onrender.com → Supabase
admin.aura-care.xyz → admin ─────┘
```

`render.yaml` no longer defines the two Next.js services — they live on Vercel.

---

## Why the website keeps `/api/*` on the same origin

The website reaches the API through a **rewrite on its own host**, not by calling
`auracare-api-zbf6.onrender.com` directly. That matters for one concrete reason:

The refresh token lives in an `httpOnly` cookie with `SameSite=Lax`. If the browser called the API
host directly, that request would be **cross-site**, and Safari's default tracking prevention
silently drops cross-site cookies. Login would appear to succeed and the next request would 401 —
one of the hardest failures to diagnose, because every server log looks correct.

Proxying keeps the cookie first-party, so `Lax` stays valid and Safari is happy.

The admin panel does call the API cross-site, because it has no proxy rule. That works because the
API sets `COOKIE_SAME_SITE=none` and the admin origin is in `ADMIN_ORIGIN`.

### Two Vercel limits this design works around

**1. Request bodies are capped at 4.5 MB through the proxy.** The API accepts 5 MB uploads, so a
legitimate photo between 4.5 and 5 MB would fail with a 413 that has nothing to do with our own
limits. Uploads therefore bypass the proxy and go straight to the API host
(`NEXT_PUBLIC_UPLOAD_API_URL`), authenticated by bearer token rather than cookie.

**2. External rewrites are cached by default.** Vercel honours upstream cache headers on proxied
responses. Without a guard, one member's `GET /api/users/me` could be served from cache to another
member. Two independent protections are in place:

- The API sends `Cache-Control: no-store` and `Vary: Authorization` on every response.
- `vercel.json` sets `x-vercel-enable-rewrite-caching: 0` for `/api/*`.

---

## 1. Deploy the API to Render

Do this first — the Vercel apps need its hostname.

1. Render → **New → Blueprint** → select `akshutgoyal/auracare`.
2. It now shows **one** service: `auracare-api`. Values marked `sync: false` are prompted for.
3. Paste the secrets block (see `docs/RENDER-SETUP.md` §2), but set the origins to your Vercel
   domains, which you will not know until step 2. Either deploy Vercel first, or come back and update:

```
WEB_ORIGIN=https://aura-care.xyz
ADMIN_ORIGIN=https://admin.aura-care.xyz
```

4. Confirm `GET https://auracare-api-zbf6.onrender.com/health` returns 200.

**Render Free** spins down after 15 minutes idle; the first request afterwards takes ~1 minute and
shows a loading page. That is expected, not a bug.

---

## 2. Deploy the website to Vercel

1. Vercel → **Add New → Project** → import `akshutgoyal/auracare`.
2. **Set Root Directory to `apps/website`.** This is required: the repo is a pnpm monorepo and
   Vercel needs to know which app to build. Leave "Include files outside the root directory" enabled.
3. Framework preset: **Next.js** (detected).
4. Add environment variables (Production and Preview):

```
NEXT_PUBLIC_API_URL=                  # empty ON PURPOSE — same-origin proxy
NEXT_PUBLIC_UPLOAD_API_URL=https://auracare-api-zbf6.onrender.com
API_INTERNAL_URL=https://auracare-api-zbf6.onrender.com
```

`NEXT_PUBLIC_API_URL` must be present but **empty**. Empty means the browser uses relative URLs and
the rewrite handles routing. If you set it to the API hostname, the cookie becomes cross-site and
Safari logins break.

`API_INTERNAL_URL` is used for server-side rendering. `fetch` cannot resolve a relative URL on the
server, and `NODE_ENV` is always `production` during `next build`, so the browser rule cannot be
reused there. Without it, the homepage FAQ loader silently falls back to hardcoded copy.

5. Deploy.

**Do not set `NEXT_PUBLIC_*` variables after the first build and expect a change** — Next inlines
them at build time. Changing one requires a redeploy.

---

## 3. Deploy the admin panel to Vercel

1. Vercel → **Add New → Project** → import the **same repository** again.
2. **Root Directory: `apps/admin`**.
3. Environment variable:

```
NEXT_PUBLIC_API_URL=https://auracare-api-zbf6.onrender.com
```

No proxy here — the admin panel calls the API cross-site, which is why the API needs
`COOKIE_SAME_SITE=none` and this exact origin in `ADMIN_ORIGIN`.

4. Deploy.

---

## 4. Verify in order

Stop at the first failure. A later check passing while an earlier one fails usually means you are
looking at cached output.

**1. API is alive**

```bash
curl https://auracare-api-zbf6.onrender.com/health
```

**2. The proxy reaches the API**

```bash
curl https://<website>.vercel.app/api/health
```

Must return the same JSON. A 404 means the rewrite in `apps/website/vercel.json` is not active —
confirm the root directory is `apps/website` so the file is found.

**3. API responses are uncacheable**

```bash
curl -sI https://<website>.vercel.app/api/content/faqs | grep -i cache-control
# cache-control: no-store
```

If this shows a `max-age`, stop — a shared cache could serve one member's data to another.

**4. Server-side rendering reaches the API**

```bash
curl -s https://<website>.vercel.app/ | grep -c "therapy service"
```

Non-zero means the homepage rendered a FAQ from the database. Zero means it fell back to hardcoded
copy, so `API_INTERNAL_URL` is missing or wrong.

**5. Log in through the website in a browser.** In the network panel, the refresh cookie must appear
on the **website** host, not the API host. If it appears on the API host, the proxy is not being used
and Safari will drop it.

**6. Admin panel** at `https://<admin>.vercel.app/login` with `admin@auracare.app`.

**7. CORS** — if the admin panel reports a CORS error, `ADMIN_ORIGIN` on Render does not match the
Vercel domain exactly (scheme and host, no trailing slash).

---

## 5. Add custom domains later

1. Vercel → Project → **Domains** → add `aura-care.xyz` (website) and `admin.aura-care.xyz` (admin).
2. Update Render: `WEB_ORIGIN=https://aura-care.xyz`, `ADMIN_ORIGIN=https://admin.aura-care.xyz`.
3. With the website and API on the same registrable domain you can set `COOKIE_SAME_SITE=lax` again,
   which is stricter. Only do this once the proxy is definitely in use.
4. If Cloudflare sits in front, set `TRUST_PROXY_HOPS=2` on the API so rate limiting keys on the real
   visitor IP rather than the proxy's.

---

## 6. What this architecture costs you

| Item | Effect |
|---|---|
| Vercel Hobby | **Non-commercial only.** AuraPlus taking payment means Pro ($20/user/month). |
| Render Free | Spins down after 15 min idle; ~1 min cold start. 750 h/month fits one always-on service. |
| Vercel function region | Defaults to `iad1` (US East) — far from the Sydney database. Set the region to `syd1` for the Next.js server-side calls. |
| Proxy hop | Each browser request passes through Vercel's CDN before the API. Adds latency but no correctness risk. |
| Uploads bypass the proxy | Cross-origin but bearer-authenticated; requires `NEXT_PUBLIC_UPLOAD_API_URL`. |

---

## 7. Email (Resend)

The API sends through Resend's HTTPS API, not SMTP. That is not a preference: **Render's Free
plan blocks outbound traffic on ports 25, 465 and 587**, so an SMTP integration cannot deliver
from the deployment target at all.

### How delivery behaves

| `RESEND_API_KEY` | Behaviour |
|---|---|
| unset or empty | Message is logged to the server console; nothing is sent |
| set | Sent via Resend |
| set + `DISABLE_EMAIL_DELIVERY=true` | Logged only — used by the test suite |

A failed send **throws**, and the callers handle it differently on purpose:

- **Registration** logs the failure and completes anyway. The account already exists at that point,
  so returning an error would produce a 500 for a registration that actually succeeded, and a retry
  would be rejected as a duplicate email. `/auth/resend-verification` is the recovery path.
- **Forgot password** propagates the error, because the member explicitly asked for a message and
  must not be told to check an inbox that will stay empty.

### Sandbox limitation — read before testing with real users

Resend's shared sender `onboarding@resend.dev` **only delivers to the email address that owns the
Resend account**. Every other recipient is rejected with HTTP 403:

> You can only send testing emails to your own email address.

This was confirmed against the live key. So while `EMAIL_FROM` uses the shared sender, verification
email works for the account owner and fails for everyone else.

### Sending to real members

1. Resend dashboard → **Domains → Add Domain** → `aura-care.xyz`.
2. Publish the DNS records Resend gives you (SPF, DKIM, and DMARC if you do not already have one).
   If the domain's DNS is on Cloudflare, set those records to **DNS only** (grey cloud) — a proxied
   record breaks DKIM verification.
3. Wait for Resend to report the domain **Verified**.
4. Set `EMAIL_FROM` to an address on that domain, for example:

```
EMAIL_FROM=AuraCare <no-reply@aura-care.xyz>
```

5. Redeploy or restart the API.

Until step 4 is done, verification and password-reset email will fail for every member except the
Resend account owner.

### Environment variables

```dotenv
RESEND_API_KEY=re_...
EMAIL_FROM=AuraCare <no-reply@aura-care.xyz>
```

`RESEND_API_KEY` is a secret — set it in the Render dashboard, never in the repository. Treat any
key pasted into a chat or ticket as compromised and rotate it.

### What is still unfinished

Both landing pages exist and work end to end.

`/verify-email` verifies on load with a single-use token. `/guardian-consent` deliberately does
**not** grant on load: consent is a legal record made on a child's behalf, so the guardian reads the
scope and presses a button. Opening the link only reveals the request.

The guardian gets their own token (`UserProfile.guardianConsentToken`, hashed, 7-day expiry) rather
than reusing the member's verification token. The old arrangement had two faults: the verification
token is single-use, so whichever party clicked first spent it and the other was rejected; and it was
a credential the member held, letting them approve their own guardian's consent.

Consent can only be written by the guardian opening the link. Registration previously copied a
client-supplied `isGuardianConsent` flag into `guardianConsentGivenAt`, so a minor could assert their
own consent — that field is now ignored and always starts null.

Until consent is recorded the minor is blocked from **posting** (not from reading) by `requireActive`,
and `/auth/resend-guardian-consent` re-issues the email, since the token expires and mail gets
filtered. `guardianPending` is exposed on the public user so the app can explain the block instead of
failing silently.
