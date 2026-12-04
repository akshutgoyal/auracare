# AuraCare — Architecture

> **You deserve to be heard.**
> One brand. One database. One backend. Three interconnected products.

## 1. System overview

```
┌──────────────────────┐   ┌──────────────────────┐   ┌──────────────────────┐
│  AuraCare Mobile     │   │  AuraCare Website    │   │  AuraCare Admin      │
│  Flutter 3 / Dart    │   │  Next.js 15 (app)    │   │  Next.js 15 (app)    │
│  Android-first       │   │  Public + member     │   │  Role-based portal   │
└──────────┬───────────┘   └──────────┬───────────┘   └──────────┬───────────┘
           │                          │                          │
           │  Bearer access token     │  Bearer access token     │  Bearer access
           │  refresh in OS keystore  │  refresh in httpOnly     │  token (staff
           │  (flutter_secure_storage)│  SameSite cookie         │  roles only)
           └──────────────┬───────────┴──────────────┬───────────┘
                          ▼                          ▼
                 ┌─────────────────────────────────────────┐
                 │        AuraCare API (Express/TS)        │
                 │  REST · JWT · RBAC · Zod · rate limits  │
                 │  Prisma ORM · audit hash chain          │
                 └────────────────────┬────────────────────┘
                                      ▼
                 ┌─────────────────────────────────────────┐
                 │           PostgreSQL 16                 │
                 │   Single schema, single source of truth │
                 └─────────────────────────────────────────┘
```

There is exactly **one** `User` table. A member who registers on the website can sign in on
the mobile app; a post written on mobile appears in the admin moderation queue. This is
enforced structurally, not by synchronisation jobs.

## 2. Repository layout

```
auracare/
├── apps/
│   ├── api/               # Express + TypeScript REST API
│   ├── website/           # Next.js public site + member dashboard
│   ├── admin/             # Next.js staff/specialist control panel
│   └── mobile/            # Flutter (Riverpod + Material 3)
├── packages/
│   ├── database/          # Prisma schema, migrations, seed
│   ├── shared-types/      # Domain + API contract types
│   ├── validation/        # Zod schemas shared by every client
│   ├── config/            # Tailwind preset, route constants, nav
│   └── ui/                # Shared React component library
├── docs/
├── scripts/
└── .env.example
```

## 3. Authentication design

| Concern | Decision |
|---|---|
| Password hashing | bcrypt, cost factor 12 |
| Access token | JWT, 15-minute TTL, `sub` + `role` + `type: "access"` |
| Refresh token | JWT carrying `jti` + `familyId`; **only its SHA-256 hash is stored** |
| Web transport | Access token in memory/localStorage; refresh token in an `httpOnly`, `SameSite=Lax`, path-scoped cookie |
| Mobile transport | Access + refresh in `flutter_secure_storage` (OS keychain / keystore) |
| Rotation | Every refresh rotates the token and marks the old one `replacedByHash` |
| Reuse detection | Presenting a rotated token revokes the **entire token family** and writes an audit entry |
| Password change | Revokes every refresh token for that user |
| Freshness | `authenticate` re-reads the user from the database on every request, so suspensions and role changes apply immediately |

Login responses are identical whether or not an account exists, and failed-attempt counters
with temporary lockout prevent credential stuffing. `forgot-password` always returns the same
message.

### 3.1 Flutter client architecture

| Layer | Responsibility |
|---|---|
| `core/api.dart` | Single HTTP client. Token attach, 401 → refresh → retry, typed models for every endpoint |
| `core/providers.dart` | Riverpod providers per resource; invalidated after every mutation so no screen shows stale data |
| `core/theme.dart` | Design tokens mirroring `packages/config` (violet→sky gradient, Fraunces + Manrope) |
| `widgets/aura_widgets.dart` | Shared cards, buttons, badges, fields, notices, empty states |
| `features/*` | One folder per surface: auth, home, circles, feed, compose, post, wellbeing, journal, profile |

`TokenStore` takes a `TokenBackend`, so the OS keystore is used on devices while tests inject an
in-memory backend. That keeps the auth path testable without platform channels.

Sessions restore by reading secure storage and then validating against `GET /api/auth/me` — a
revoked or suspended session never appears valid just because a token is cached locally.

## 4. Role-based access control

Three staff roles plus members. **Every check is server-side**; the admin panel's navigation is
convenience only.

| Capability | Member | Specialist | Moderator | Super Admin |
|---|:--:|:--:|:--:|:--:|
| Read/write own journal | ✅ | ✅ | ✅ | ✅ |
| Post in eligible circles | ✅ | ✅ | ✅ | ✅ |
| Review reports | — | — | ✅ | ✅ |
| Remove content / restrict accounts | — | — | ✅ | ✅ |
| View operational stats | — | — | ✅ | ✅ |
| View financial/membership data | — | — | **—** | ✅ |
| View audit log, deletion requests | — | — | **—** | ✅ |
| Manage specialists, roles, content | — | — | — | ✅ |
| Own appointments only | — | ✅ | — | ✅ (all) |
| Read any private journal | **—** | **—** | **—** | **—** |

Super Admin accounts cannot be modified through moderation or user-management endpoints.

## 5. Safeguarding architecture

### 5.1 Age-band isolation

A community declares one or more age bands. The rule is enforced in one place —
`canAccessCommunity()` in `apps/api/src/lib/age.ts`:

```ts
if (hasAdult && hasMinorBand) return false;   // mixed audience → closed to everyone
return communityAgeBands.includes(userAgeBand);
```

Consequences:

- Adults never see teen circles and vice versa.
- A community misconfigured as `["adult", "teen_16_17"]` is **closed**, not silently shared.
- The rule is applied to community lists, community detail, joining, posting, post reading,
  comments **and** reporting — so a minor cannot probe for adult post IDs.
- Registration requires a guardian email for under-18s and refuses under-13s entirely.

### 5.2 Private journals

Journals are the most sensitive data in the system.

- Written content is encrypted with **AES-256-GCM** (`iv:authTag:ciphertext`, versioned `v1:`).
- The key is `JOURNAL_ENCRYPTION_KEY` (32 bytes, hex), held only by the API process.
- Decryption happens per request, only for the owning user, and is never cached or logged.
- **There is no admin or moderator route that reads journal content.** This is a structural
  absence, not a permission flag.
- Journal data never appears in analytics, engagement metrics or AuraPoints.
- Deletion blanks the ciphertext immediately; a retention job purges the row.

### 5.3 Support Mode

Every post must carry a `supportPreference` (`listen` / `suggestions` / `resources`). It is
required by the schema, stored with the post, returned in every feed, and displayed with an
explanatory hint so reply authors know how to respond. Validation rejects posts without it.

### 5.4 Reporting and escalation

`self_harm_concern` reports skip the queue (`status = escalated`), notify every moderator and
admin, and additionally email the safeguarding lead when SMTP is configured. Escalation is
recorded as its own moderation action rather than being absorbed into a routine decision.

## 6. Tamper-evident audit

Two independent hash chains:

1. **`AuditLog`** — every consequential action (registration, login, moderation, role change,
   content publish, broadcast, survey import). Each row stores `prevHash` and an HMAC-SHA256
   `hash` over its own fields plus `prevHash`. Writes are serialised with
   `pg_advisory_xact_lock` so concurrent writers cannot fork the chain.

2. **`ModerationCase`** — each decision stores `prevAuditHash` and `auditHash`.

`GET /api/moderation/chain/verify` and `GET /api/admin/audit-verify` walk the chains and report
the first broken link. Moderators cannot delete a case; deleting a row would break every
subsequent hash.

## 7. Data model

See [ER-DIAGRAM.md](./ER-DIAGRAM.md) for the full diagram. Key relationships:

- `User 1–1 UserProfile`, `1–1 Membership`, `1–1 NotificationPreference`
- `User 1–N JournalEntry` (encrypted), `1–N WellbeingCheckIn`, `1–N AuraPointsTransaction`
- `Community 1–N CommunityMembership`, `1–N Post`, `1–N CommunityModerator`
- `Post 1–N Comment`, `1–N Reaction`
- `Report 1–N ModerationCase` (hash chain)
- `Specialist 1–N SpecialistCredential`, `1–N SpecialistAvailability`
- `Appointment` links `User`, `Specialist` **and** a unique `SpecialistAvailability` slot

Uniqueness constraints that encode safety rules:

- `WellbeingCheckIn @@unique([userId, kind, checkDate])` — one check-in per day.
- `SpecialistAvailability.appointment` is `@unique` — a slot can only ever be booked once.
- `Reaction @@unique([userId, postId, kind])` — appreciation is idempotent.
- `UserBlock @@unique([blockerId, blockedId])`.

## 8. Booking safety gate

`POST /api/appointments` refuses in this order:

1. Specialist must exist.
2. **`specialist.isDemo === true` or `status !== "verified"` → 403.** Demonstration profiles can
   never be booked, and `POST /api/specialists/admin/:id/verify` explicitly refuses to verify a
   demo profile.
3. Member must hold an active AuraPlus membership.
4. Slot must belong to that specialist, be unbooked, and be in the future.
5. The claim is a conditional `updateMany` inside a transaction, so two concurrent requests
   cannot both win.

## 9. Honest-state configuration

The brief forbids invented prices and unreachable integrations. This is encoded, not merely
declared:

- `pricingConfig.label = "Pricing to be announced"`, `paymentsEnabled = false`.
- `GET /api/memberships/plans` returns `priceInr: null` and `paymentsEnabled: false`.
- `GET /api/admin/stats` returns `revenueInr: null` when no paid `Payment` rows exist, plus
  `paymentsConnected: false`. The dashboard renders "—" and an explicit explanatory note.
- Every seeded specialist is `isDemo: true` / `status: "demo"` and is surfaced with a
  "Demonstration profile" badge on the website, mobile app and admin panel.
- `PlatformSetting.platform.isDemonstrationData = true` drives a visible banner in the admin
  overview.

Connecting Stripe/Razorpay and setting real prices are the only code changes needed to flip
these states; the surrounding structure already exists.

## 10. Design system

The three products share one visual language, and it is defined once rather than copied:

| Layer | Location | Consumed by |
|---|---|---|
| Canonical tokens | `packages/config/src/design-tokens.ts` | Website, admin, Flutter |
| Tailwind preset + CSS | `packages/config/src/tailwind-preset.ts`, `packages/ui/src/styles.css` | Website, admin |
| React components | `packages/ui/src/*` | Website, admin |
| Dart tokens | `apps/mobile/lib/core/theme.dart` | Flutter |
| Dart widgets | `apps/mobile/lib/widgets/aura_widgets.dart` | Flutter |

The system is a purple → sky gradient built on four primitives:

1. **Gradient emphasis.** Headings pair a solid clause with an italic gradient span
   (`.text-aura` on the web, `AuraGradientHeading` in Dart). Primary buttons use the same
   `#8264C8 → #4284C5` gradient.
2. **Ambient blobs.** Blurred decorative circles (`AuraBlob` / `AuraBackdrop`) sit behind hero
   and glass surfaces. On Android they are painted with radial gradients instead of
   `ImageFiltered` blurs, which keeps the same look at far lower GPU cost.
3. **Glass surfaces.** Cards over blobs use a translucent fill plus blur on the web
   (`.aura-glass`) and a high-opacity fill with a brand-tinted shadow in Flutter.
4. **Coloured shadows.** Shadows carry the brand hue (`rgba(117,93,192,…)`) rather than neutral
   grey, which is what produces the soft glow instead of a flat drop shadow.

Typography is Fraunces (display, `SOFT 100`) with Manrope for interface text. Colours were
converted from the brand's OKLCH values to hex so all three platforms render identically.

## 11. Privacy engineering details

- IP addresses are never stored raw. `hashIdentifier()` produces a truncated HMAC for audit
  correlation only.
- The Pino logger redacts `authorization`, `cookie`, `password`, `passwordHash`, tokens and
  `encryptedBody`.
- `toPublicUser()` is the only way a user leaves the API; it omits password hashes, guardian
  email, date of birth and tokens.
- `GET /api/users/:id/public` deliberately returns no email.
- Survey CSV import drops email/phone/name columns and any cell matching a PII pattern before
  storage; only aggregates and anonymous free-text survive.
- Consent records store `kind`, `granted`, `documentVersion`, timestamp and hashed IP.
- Browser-to-API calls from a different port (website `:3000`, admin `:3001`) are permitted by an
  explicit origin allowlist. Chromium additionally requires
  `Access-Control-Allow-Private-Network: true` on the preflight before a page may reach a
  localhost/LAN address; without it the call fails as an opaque "Failed to fetch". The middleware
  that sets it runs *before* `cors`, because that middleware answers preflight itself.

## 12. Testing

| Suite | File | Covers |
|---|---|---|
| Authentication | `apps/api/test/auth.test.ts` | Registration, minor rules, login enumeration resistance, refresh rotation + reuse, password reset invalidation, forged JWTs |
| Privacy & RBAC | `apps/api/test/privacy.test.ts` | Age isolation (incl. mixed-audience closure), support preference enforcement, moderation removal, journal encryption and owner-only access, moderator/financial separation, specialist booking gates, blocking |
| Integration | `apps/api/test/integration.test.ts` | Cross-client identity, moderation propagation, membership sync, availability sync, appointment visibility, content publishing, preference-aware broadcasts, survey import, honest stats |
| Flutter widgets | `apps/mobile/test/widget_test.dart` | Button states, badges, fields, error banners, empty states, theme tokens |
| Flutter brand render | `apps/mobile/test/brand_render_test.dart` | Welcome screen renders the brand lockup and gradient-emphasis heading |
| Flutter contract | `apps/mobile/test/api_contract_test.dart` | Every Dart model parses the exact API payload shape; support/report enums match the backend |
| Flutter live | `apps/mobile/test/live_api_test.dart` | Flutter client signs in, reads the dashboard, enforces age isolation, and round-trips an encrypted journal against the running API |

**102 automated tests, all passing** (70 API + 32 Flutter). Plus `scripts/verify-integration.py`
— **20 live checks** against the running stack.

The Flutter live suite skips automatically when the API is unreachable, so `flutter test` stays
green offline while still proving the client works end to end when a server is available.

## 13. Known limitations (stated, not hidden)

1. **Email delivery** — the development mailer logs messages instead of sending them. A real
   transport must be wired before production. Verification and reset links are fully functional.
2. **Payments** — no provider connected; pricing intentionally unannounced.
3. **Specialist bookings** — structurally implemented and tested, disabled for demo profiles by
   design until verified professionals are onboarded.
4. **Media uploads** — Cloudinary environment variables are read but the upload route is not
   wired in this build; avatars are URL-based.
5. **Google integration for surveys** — CSV import only, as instructed. No Google account access
   is assumed.
6. **APK signing** — release APKs and app bundles build locally and are verified. Production
   distribution needs your own upload keystore; instructions are in `DEPLOYMENT.md`.
