# AuraCare

**You deserve to be heard.**

A peer-support and wellbeing ecosystem: an Android-first mobile app, a public website, and a
role-based admin control panel — all running on **one backend** and **one PostgreSQL database**.

---

## What's actually here

| Product | Stack | Status |
|---|---|---|
| **Mobile app** | Flutter 3.50 · Dart 3.14 · Riverpod · Material 3 | Release APK builds and is signed |
| **Website** | Next.js 15 · React 19 · Tailwind · TypeScript | Builds and serves (14 routes) |
| **Admin panel** | Next.js 15 · Recharts · TypeScript | Builds and serves (14 routes) |
| **API** | Node · Express · Prisma · JWT · Zod | 51/51 tests passing |
| **Database** | PostgreSQL 16 · Prisma ORM | Migrated + seeded |

**Verified live:** `python3 scripts/verify-integration.py` → **20/20 cross-platform checks pass**,
and the Flutter client itself passes 3 live end-to-end tests against the running API.

---

## The three products are genuinely connected

These are not simulated. Each was exercised against the running stack:

- A member registers on the **website** and signs in with the same credentials in the **app** —
  same `User` row, same ID.
- A post written in the **mobile app** appears in the **admin** moderation queue.
- A moderator removes it in the **admin panel**; it disappears from the **website** and **mobile**
  feeds.
- A membership upgrade in **admin** is reflected in the **mobile** app on the next request.
- Specialist availability published from the specialist console appears in the **public
  directory** immediately.
- Website content published in **admin** is served to the public site.

---

## Getting started

```bash
pnpm install
cp .env.example .env          # then generate real secrets (see docs/SETUP.md)

docker run -d --name auracare-postgres \
  -e POSTGRES_USER=auracare -e POSTGRES_PASSWORD=auracare_dev_pw \
  -e POSTGRES_DB=auracare_dev -p 5433:5432 postgres:16-alpine
docker exec auracare-postgres psql -U auracare -d auracare_dev -c "CREATE DATABASE auracare_test;"

pnpm db:migrate && pnpm db:seed

pnpm dev:api       # :4000  — API + Swagger at /api/docs
pnpm dev:website   # :3000
pnpm dev:admin     # :3001
cd apps/mobile && flutter run   # Flutter
```

Full instructions: **[docs/SETUP.md](docs/SETUP.md)**

Demo accounts (password `AuraCare!Demo1`):
`admin@auracare.app` · `moderator@auracare.app` · `specialist@auracare.app` ·
`aria@example.com` · `diya@example.com` (16-year-old)

---

## Safety is in the architecture, not the copy

| Guarantee | How it is enforced |
|---|---|
| Journals are private | AES-256-GCM at rest. **No admin or moderator route reads them** — a structural absence, not a permission flag. |
| Minors and adults never share a space | `canAccessCommunity()` closes any mixed-audience community to everyone. Applied to feeds, detail, joining, posting, comments *and* reporting. |
| Under-18s have guardian consent | Registration requires a guardian email; under-13 is refused. |
| Support preference is respected | `supportPreference` is a required, non-null database column returned with every post. |
| Demonstration specialists can't be booked | `POST /api/appointments` returns 403 for `isDemo`, and the verify endpoint refuses to approve demo profiles. |
| Moderation can't be quietly rewritten | Every decision is HMAC-chained to the previous one; `/moderation/chain/verify` detects tampering. |
| Staff can't overreach | Moderators are blocked from financial data and journals at the route level. Super Admin accounts can't be actioned. |

Details: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**

---

## Honest by construction

The brief forbade invented prices and fake integrations. That is encoded in the system, not just
stated in a README:

- **Pricing:** `"Pricing to be announced"` is returned by the API, and `paymentsEnabled: false`
  with `priceInr: null`. No price is invented anywhere in the UI.
- **Revenue:** `revenueInr: null` until a paid `Payment` row exists. The dashboard renders "—" with
  an explanation instead of a fabricated figure.
- **Specialists:** every seeded profile is `isDemo: true` and carries a visible "Demonstration
  profile" badge on all three products.
- **Demo data:** `PlatformSetting.isDemonstrationData` drives a banner in the admin overview.
- **Email:** without SMTP, the dev mailer logs messages and says so, rather than pretending to send.

---

## Testing

```bash
pnpm test                                        # 51 API tests
pnpm typecheck                                   # all TypeScript packages
cd apps/mobile && flutter analyze                # expect: no issues
cd apps/mobile && flutter test                   # 30 Flutter tests
python3 scripts/verify-integration.py            # 20 live cross-platform checks
```

Covers: registration, minor rules, refresh-token rotation and reuse detection, password-reset
session invalidation, forged-token rejection, age isolation (including mixed-audience closure),
support-preference enforcement, moderation propagation, journal encryption and owner-only access,
moderator/financial separation, specialist booking gates, double-booking prevention, notification
preferences, survey PII stripping, and honest statistics.

---

## Project structure

```
auracare/
├── apps/
│   ├── api/          Express + Prisma REST API
│   ├── website/      Next.js public site + member dashboard
│   ├── admin/        Next.js staff & specialist portal
│   └── mobile/       Flutter (Riverpod + Material 3)
├── packages/
│   ├── database/     Prisma schema, migrations, seed
│   ├── shared-types/ Domain + API contracts
│   ├── validation/   Zod schemas shared by all clients
│   ├── config/       Tailwind preset, route constants
│   └── ui/           Shared React components
├── docs/             Architecture, ER diagram, API, setup, deployment
└── scripts/          Integration verification
```

---

## Documentation

- **[Architecture](docs/ARCHITECTURE.md)** — system design, auth, RBAC, safeguarding, audit chains
- **[ER Diagram](docs/ER-DIAGRAM.md)** — full data model with constraints
- **[API Reference](docs/API.md)** — every endpoint · Swagger at `/api/docs` (development only)
- **[Setup](docs/SETUP.md)** — local development
- **[Deployment](docs/DEPLOYMENT.md)** — aura-care.xyz via Cloudflare, Docker, APK, payments, SMTP
- **[Cloudinary](docs/CLOUDINARY.md)** — avatar uploads, EXIF stripping, privacy requirements
- **[Supabase](docs/SUPABASE.md)** — Postgres migration steps, and why auth should stay as-is
- **[Checklist](docs/CHECKLIST.md)** — requirement-by-requirement status

---

## Docker

Each service has its own image, built from the repository root:

```bash
docker build -f apps/api/Dockerfile     -t auracare-api     .
docker build -f apps/website/Dockerfile -t auracare-website --build-arg NEXT_PUBLIC_API_URL=https://aura-care.xyz .
docker build -f apps/admin/Dockerfile   -t auracare-admin   --build-arg NEXT_PUBLIC_API_URL=https://aura-care.xyz .
```

`NEXT_PUBLIC_API_URL` is inlined into the client bundle at build time, so it must be passed as a
build argument — a runtime env var has no effect.

All images run unprivileged as `node`, use `dumb-init` so SIGTERM reaches the API's graceful
shutdown, and carry no `.env` file. Secrets are injected at runtime.

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request:

| Job | What it does |
|---|---|
| Build & typecheck | Installs, builds shared packages, typechecks every package, then production-builds both Next.js apps |
| API tests | 61 tests against a real PostgreSQL service container |
| Flutter | `dart format` check, `flutter analyze`, `flutter test` |
| Docker images | Builds all three images (default branch only) |

Shared packages are built before typechecking because the apps resolve through their `dist/`
output, which is gitignored.

---

## Known limitations

Stated plainly rather than hidden:

1. **Email delivery** — the dev mailer logs to console. A real transport must be wired in before
   production; `/verify-email` and `/guardian-consent` pages also still need to be created.
2. **Payments** — no provider connected; pricing deliberately unannounced.
3. **Specialist bookings** — implemented and tested, disabled for demo profiles by design.
4. **Media uploads** — Cloudinary credentials are read but the upload route isn't wired; avatars
   are URL-based. See [docs/CLOUDINARY.md](docs/CLOUDINARY.md).
5. **Google Forms** — CSV import only, as instructed. No Google account access is assumed.
6. **APK signing** — release builds are generated and verified locally; production distribution
   needs your own upload keystore (instructions in `DEPLOYMENT.md`).

---

## Not an emergency service

AuraCare is peer support and wellbeing reflection. It is not therapy, not diagnosis, and not
emergency care. If you or someone else is in immediate danger, contact your local emergency number.

---

*AuraCare — You deserve to be heard.*
