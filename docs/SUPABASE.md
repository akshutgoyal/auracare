# Supabase — connection steps

Two separate decisions. Take the first; **do not** take the second.

| Decision | Recommendation | Why |
|---|---|---|
| Supabase **Postgres** as the database | Yes | Plain Postgres. Prisma works unchanged. Near-zero migration cost. |
| Supabase **Auth** instead of the current auth | No, not yet | Would discard the safeguarding logic and invalidate most of the test suite. |

`directUrl` is already wired in `packages/database/prisma/schema.prisma`, so nothing needs
changing in the schema — only the two environment variables.

---

## Part 1 — Supabase as the database

### 1.1 Why this is low risk

The schema uses `provider = "postgresql"` and Supabase is Postgres 16. Prisma connects over the
normal wire protocol, so no model changes are needed. There is one migration and a small data
set, so moving is cheap.

### 1.2 Create the project

1. Create a project at supabase.com, region close to your API (Mumbai for India).
2. Save the database password — it is shown once.
3. From **Project Settings → Database → Connection string**, copy **two** strings:

```
# Pooled — the application uses this (pgbouncer, port 6543)
DATABASE_URL="postgresql://postgres.PROJECT:PASSWORD@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?schema=public&pgbouncer=true&connection_limit=1"

# Direct — migrations ONLY (port 5432)
DIRECT_URL="postgresql://postgres:PASSWORD@db.PROJECT.supabase.co:5432/postgres?schema=public"
```

### 1.3 Why both URLs are required

`prisma migrate` issues DDL and advisory locks. pgbouncer in transaction mode does not support
them reliably, so migrations fail with confusing errors. The schema already declares:

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")   // pooled, runtime
  directUrl = env("DIRECT_URL")     // direct, migrations
}
```

Both variables are **required** — Prisma errors at startup if `DIRECT_URL` is missing, even when
no migration is running. Locally both point at the same Docker Postgres.

Set `connection_limit=1` on the pooled URL. Without it each API instance opens many connections
and exhausts the pooler's cap.

### 1.4 Network and TLS

- Enable **SSL required**; add `sslmode=require` to both URLs.
- Restrict access to your API's egress IPs (Network Restrictions).
- Enable **Point-in-Time Recovery** and confirm backups exist before importing real data.

### 1.5 Migration steps

```bash
# 1. Point at Supabase (keep the old values so you can roll back)
export DATABASE_URL="<pooled>"
export DIRECT_URL="<direct>"

# 2. Apply the schema to the fresh Supabase database
pnpm --filter @auracare/database deploy

# 3. Copy data from the old database
pg_dump --no-owner --no-privileges --clean --if-exists \
  "postgresql://auracare:auracare_dev_pw@localhost:5433/auracare_dev" \
  > /tmp/auracare.sql
psql "$DIRECT_URL" -f /tmp/auracare.sql

# 4. Never run the seed script in production.
```
pg_dump --no-owner --no-privileges --clean --if-exists \
  "postgresql://auracare:auracare_dev_pw@localhost:5433/auracare_dev" \
  > /tmp/auracare.sql
psql "$DIRECT_URL" -f /tmp/auracare.sql

# 4. Never run the seed script in production.
```

### 1.6 A trap worth knowing

**Journal entries are encrypted with `JOURNAL_ENCRYPTION_KEY`, not by the database.** A dump
contains ciphertext. If that key is lost, every journal becomes permanently unreadable — moving
the database does not change this. Back the key up in a secret manager before the move, and
verify you can decrypt one journal row afterwards.

### 1.7 Do not enable Row Level Security for this architecture

Prisma connects with the service/owner role, so RLS is bypassed by design. Enabling RLS would
give a false sense of protection while changing nothing, because the Express API — not
`supabase-js` — is the enforcement point. Authorisation already lives in middleware
(`authenticate`, `seniorAdminOnly`, `canAccessCommunity`). If RLS ever appears in the security
story, it must come with moving reads to the client, which this project deliberately does not do.

---

## Part 2 — Supabase Auth (not recommended yet)

### 2.1 What it would replace

The current implementation is roughly 1,100 lines and is where the safeguarding lives:

- bcrypt password hashing, JWT access tokens
- refresh **rotation with reuse detection** (`familyId`, `jti`)
- consent records with hashed IPs and policy version
- guardian consent for minors, hard refusal under 13
- `ageBand` derivation feeding community isolation
- audit chain entries on registration and login events

Most of the 70 API tests exercise this behaviour.

### 2.2 What it would gain

Three things that are currently stubbed, and are genuinely worth having:

1. Email verification
2. Password reset
3. SMTP delivery

That is a real benefit — but it is also solvable directly with nodemailer plus any provider,
without touching auth.

### 2.3 What it would cost

- `User` must reference `auth.users`; the Prisma models become a mirror.
- Roles move to `app_metadata` and must be read from the Supabase JWT.
- Signup-time logic (age band, guardian consent, consent records, audit entries) must move into
  Supabase triggers or a post-signup sync endpoint — which is now a distributed-consistency
  problem instead of a single transaction.
- Every auth test is rewritten. The guardian-consent and under-13 checks would need
  reimplementing outside the transaction that currently guarantees them.
- Password-reset and verification links must move from your domain to Supabase's, unless you
  configure custom SMTP and templates.

### 2.4 If you decide to do it anyway

Do it as a **migration, not a rewrite**:

1. Keep the existing `User` table as the source of truth for application data.
2. Add `authUserId` to `User`, populate it as members are migrated.
3. Run both systems in parallel behind a flag; new signups go to Supabase, existing logins keep
   working until migrated.
4. Move safeguarding checks into a single server-side post-signup endpoint that Supabase calls —
   never into client code.
5. Only delete the old auth code once every member is migrated and the test suite is ported.

Do not attempt this before the production launch. Email delivery is the only real gap, and it is
much cheaper to close directly.
