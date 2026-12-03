# AuraCare — Setup Guide

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | ≥ 20 (tested on 26) | |
| pnpm | ≥ 9 (tested on 12) | `corepack enable && corepack prepare pnpm@latest --activate` |
| Docker | any recent | For PostgreSQL, or use your own Postgres 16 |
| Android Studio / a connected device | optional | For running the mobile app |

## 1. Install

```bash
git clone <repo> auracare
cd auracare
pnpm install
```

> The workspace uses `nodeLinker: hoisted` (set in `pnpm-workspace.yaml`) because Metro requires a
> flat module graph. Next.js and Express are unaffected.

## 2. Start PostgreSQL

```bash
docker run -d --name auracare-postgres \
  -e POSTGRES_USER=auracare \
  -e POSTGRES_PASSWORD=auracare_dev_pw \
  -e POSTGRES_DB=auracare_dev \
  -p 5433:5432 \
  postgres:16-alpine

# Separate database for the test suite
docker exec auracare-postgres psql -U auracare -d auracare_dev -c "CREATE DATABASE auracare_test;"
```

Using an existing Postgres? Create `auracare_dev` and `auracare_test` and update `DATABASE_URL`.

## 3. Environment

```bash
cp .env.example .env
```

Generate real secrets — **never ship the example values**:

```bash
openssl rand -base64 48   # JWT_ACCESS_SECRET
openssl rand -base64 48   # JWT_REFRESH_SECRET
openssl rand -hex 32      # JOURNAL_ENCRYPTION_KEY  (must be 64 hex chars)
openssl rand -base64 32   # AUDIT_HMAC_KEY
```

The API validates these at boot and refuses to start if any is missing or malformed.

Each app reads the root `.env` through symlinks created during install; if you cloned without
them:

```bash
ln -sf ../../.env packages/database/.env
ln -sf ../../.env apps/api/.env
cp .env apps/website/.env.local
cp .env apps/admin/.env.local
```

## 4. Database

```bash
pnpm db:generate     # Prisma client
pnpm db:migrate      # create + apply migrations (dev)
pnpm db:seed         # demonstration data
```

Demo accounts (password `AuraCare!Demo1` for all):

| Email | Role |
|---|---|
| `admin@auracare.app` | Super Admin |
| `moderator@auracare.app` | Moderator |
| `specialist@auracare.app` | Specialist |
| `aria@example.com` | Adult member (AuraPlus) |
| `diya@example.com` | 16-year-old member |
| `demo1@example.com` … `demo12@example.com` | Additional members |

Everything seeded is **demonstration data**, flagged as such in the admin panel.

## 5. Run the services

Four terminals, or run them with a process manager:

```bash
pnpm dev:api        # http://localhost:4000  · docs at /api/docs
pnpm dev:website    # http://localhost:3000
pnpm dev:admin      # http://localhost:3001
cd apps/mobile && flutter run     # Flutter
```

Verify:

```bash
curl localhost:4000/health
python3 scripts/verify-integration.py   # 20 live cross-platform checks
```

## 6. Run the mobile app (Flutter)

Prerequisites: Flutter 3.50+, Dart 3.14+, and an Android SDK with accepted licences.

```bash
flutter doctor        # confirm the Android toolchain is healthy
cd apps/mobile
flutter pub get
```

**Emulator (recommended).** The client defaults to `http://10.0.2.2:4000` on Android, which is
how an emulator reaches the host machine. No configuration needed.

```bash
flutter emulators --launch <emulator_id>
flutter run
```

**Physical device.** Pass your machine's LAN address — both devices must be on the same network:

```bash
flutter run --dart-define=API_URL="http://192.168.1.20:4000"
```

**Web preview (fastest smoke test).**

```bash
flutter run -d chrome
```

**Build an installable APK.**

```bash
flutter build apk --release --dart-define=API_URL="https://api.auracare.app"
# → build/app/outputs/flutter-apk/app-release.apk
```

A debug APK (`flutter build apk --debug`) allows cleartext HTTP so it can reach a local API;
release builds are HTTPS-only by manifest.

**Static analysis and tests.**

```bash
flutter analyze       # expect "No issues found!"
flutter test          # 16 widget and contract tests
```

## 7. Tests

```bash
pnpm test          # 51 API tests (needs auracare_test to exist)
pnpm typecheck     # every workspace package
```

Tests run against `auracare_test` only. `TEST_DATABASE_URL` overrides the default.

## 8. Common issues

**`ERR_PNPM_IGNORED_BUILDS`** — pnpm blocked postinstall scripts.

```bash
pnpm approve-builds --all
```

**Prisma client not found** — `pnpm db:generate`.

**Metro cannot resolve a Flutter peer** — confirm `nodeLinker: hoisted` is present in
`pnpm-workspace.yaml`, delete `node_modules`, and reinstall.

**CORS errors from the mobile app** — the API allows LAN origins in development; check
`EXPO_PUBLIC_API_URL` matches the address you're actually using.

**Ports already in use** — the API, website and admin expect 4000, 3000, 3001. Change
`PORT`/`-p` values consistently.

**Reset everything**

```bash
pnpm db:reset     # drops, re-migrates and reseeds the dev database
```
