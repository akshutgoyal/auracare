# AuraCare API

Base URL: `http://localhost:4000` (development)
Interactive docs: **`/api/docs`** · Raw OpenAPI JSON: **`/api/openapi.json`**

## Conventions

**Success**

```json
{ "success": true, "data": { … }, "meta": { "page": 1, "pageSize": 20, "total": 42, "totalPages": 3 } }
```

`meta` is present only on paginated endpoints.

**Error**

```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Please check the highlighted fields", "details": [ { "field": "email", "message": "Enter a valid email address" } ] } }
```

**Error codes:** `VALIDATION_ERROR` · `UNAUTHORIZED` · `FORBIDDEN` · `NOT_FOUND` · `CONFLICT` ·
`RATE_LIMITED` · `ACCOUNT_SUSPENDED` · `ACCOUNT_RESTRICTED` · `EMAIL_NOT_VERIFIED` ·
`CONSENT_REQUIRED` · `AGE_RESTRICTED` · `TOKEN_INVALID` · `TOKEN_EXPIRED` · `INTERNAL_ERROR`

**Authentication.** `Authorization: Bearer <accessToken>` on every protected route. Access tokens
live 15 minutes. Refresh with `POST /api/auth/refresh`, which also rotates the refresh token.
Clients send `X-Client: auracare-website | auracare-mobile | auracare-admin` for audit context.

**Rate limits.** 300 req/min per IP globally; 20 login attempts / 15 min; 10 registrations / hour;
40 writes/min per user; 30 reports/hour per user.

---

## Auth — `/api/auth`

| Method | Path | Auth | Description |
|---|---|:--:|---|
| POST | `/register` | — | Create account. Requires `acceptedTerms` + `acceptedPrivacy`. Under-18 requires `guardianEmail`. Under-13 refused. |
| POST | `/login` | — | Returns user + tokens. Identical failure message for unknown email and wrong password. |
| POST | `/refresh` | cookie/body | Rotates tokens. Reuse of a rotated token revokes the whole family. |
| POST | `/logout` | — | Revokes the refresh family. |
| GET | `/me` | ✅ | Current user. |
| POST | `/forgot-password` | — | Always 200, whether or not the account exists. |
| POST | `/reset-password` | — | Consumes token, changes password, revokes all sessions. |
| POST | `/verify-email` | — | Consumes verification token. |
| POST | `/resend-verification` | ✅ | Issues a new verification email. |

---

## Users — `/api/users`

| Method | Path | Auth | Description |
|---|---|:--:|---|
| GET | `/me/profile` | ✅ | Profile + points balance + membership tier. |
| PATCH | `/me/profile` | ✅ | Display name, bio, pronouns, interests. |
| GET | `/me/dashboard` | ✅ | Aggregated home payload in one call. |
| GET | `/me/consents` | ✅ | Consent history. |
| POST | `/me/consents` | ✅ | Record consent with document version. |
| GET/PATCH | `/me/notification-preferences` | ✅ | Per-category opt in/out. |
| GET | `/me/blocks` | ✅ | Blocked members. |
| POST | `/me/blocks` | ✅ | Block a member. |
| DELETE | `/me/blocks/:userId` | ✅ | Unblock. |
| DELETE | `/me` | ✅ | Request deletion (password required). Journals purge within 30 days. |
| GET | `/:id/public` | ✅ | Minimal public profile — no email, no journal data. |

---

## Communities — `/api/communities`

| Method | Path | Auth | Description |
|---|---|:--:|---|
| GET | `/` | ✅ | Communities visible to **your age band only**. |
| GET | `/:slug` | ✅ | Detail. `403 AGE_RESTRICTED` outside your band. |
| POST | `/:slug/join` | ✅ | Join an eligible community. |
| DELETE | `/:slug/leave` | ✅ | Leave. |
| POST | `/` | moderator+ | Create a community. |
| PATCH | `/:id` | moderator+ | Update. |
| POST | `/:id/moderators` | moderator+ | Assign a moderator. |
| DELETE | `/:id` | moderator+ | Archive (soft). |

**Age isolation rule:** a community with both `adult` and a teen band is closed to *everyone*.
Adults never see teen circles; teens never see adult circles; a 13–15 member cannot enter a
16–17 circle.

---

## Posts — `/api/posts`

| Method | Path | Auth | Description |
|---|---|:--:|---|
| GET | `/` | ✅ | Feed. Age-filtered, block-aware, removed content excluded. Query: `page`, `pageSize`, `communityId`, `supportPreference`. |
| GET | `/:id` | ✅ | Post detail (age-gated). |
| POST | `/` | ✅ + active | Create. **`supportPreference` is required.** Must have joined the community. |
| PATCH | `/:id` | ✅ | Author only. |
| DELETE | `/:id` | ✅ | Author only (soft delete). |
| POST | `/:id/appreciate` | ✅ | Toggle appreciation. |
| GET | `/:id/comments` | ✅ | Comment list (age-gated, block-aware). |
| POST | `/:id/comments` | ✅ | Add a comment. |

---

## Comments — `/api/comments`
`PATCH /:id` (author) · `DELETE /:id` (author) · `POST /:id/appreciate`

---

## Reports — `/api/reports`

| Method | Path | Auth | Description |
|---|---|:--:|---|
| POST | `/` | ✅ | Report a post, comment or user. Age-gated: you cannot report content you may not see. Duplicate open reports rejected. `self_harm_concern` auto-escalates. |
| GET | `/mine` | ✅ | Your report statuses. |

---

## Moderation — `/api/moderation` (moderator, super_admin)

| Method | Path | Description |
|---|---|---|
| GET | `/reports` | Queue. Query: `status`, `category`, `page`, `pageSize`. |
| GET | `/reports/:id` | Full case with target content and decision history. |
| POST | `/decisions` | Record a decision. Actions: `none`, `content_removed`, `account_restricted`, `account_suspended`, `escalated_safeguarding`. Writes a hash-chained `ModerationCase`. |
| GET | `/cases` | Decision history. |
| GET | `/chain/verify` | Verify the hash chain is intact. |

**Journals are unreachable from every moderation endpoint.** This is a structural absence.

---

## AuraCheck — `/api/checkins`

| Method | Path | Description |
|---|---|---|
| POST | `/` | Submit check-in. One per day per kind. |
| GET | `/` | History (paginated). |
| GET | `/today` | Whether today's check-in is complete. |
| GET | `/trend` | Self-reported mood trend. Response includes a non-clinical disclaimer. |
| GET | `/prompts` | Active reflection prompts. |

---

## Journals — `/api/journals`

Owner-only. Bodies are AES-256-GCM encrypted at rest and returned decrypted only to the owner.

`GET /` · `GET /prompts/active` · `GET /:id` · `POST /` · `PATCH /:id` · `DELETE /:id`

---

## AuraPoints — `/api/points`
`GET /me` (balance, badges, recent, policy) · `GET /badges` · `GET /leaderboard`

Points are awarded for kindness, constructive contribution and community appreciation — never for
disclosure, journaling or time spent.

---

## Memberships — `/api/memberships`

| Method | Path | Auth | Description |
|---|---|:--:|---|
| GET | `/plans` | — (public) | Plan comparison. Returns `pricingLabel: "Pricing to be announced"`, `priceInr: null`, `paymentsEnabled: false`. |
| GET | `/me` | ✅ | Your plan and included features. |
| POST | `/me/cancel` | ✅ | Cancel renewal at period end. |
| POST | `/me/resume` | ✅ | Undo a pending cancellation. |
| GET | `/me/payment-history` | ✅ | Payment records (no card data, ever). |
| GET | `/admin/all` | super_admin | All memberships with financials. |

---

## Specialists — `/api/specialists`

| Method | Path | Auth | Description |
|---|---|:--:|---|
| GET | `/` | optional | Public directory. Demo profiles labelled `isDemo: true`. Returns `bookingsEnabled: false`. |
| GET | `/:id` | optional | Profile, qualifications, availability. |
| GET/PATCH | `/me/profile` | specialist | Own profile. |
| POST/DELETE | `/me/availability` | specialist | Manage own slots. |
| GET | `/admin/applications` | super_admin | All applications with credentials. |
| POST | `/admin/:id/verify` | super_admin | Approve or reject. **Refuses demo profiles.** |
| POST | `/admin/:id/suspend` | super_admin | Suspend a specialist. |

---

## Appointments — `/api/appointments`

| Method | Path | Auth | Description |
|---|---|:--:|---|
| POST | `/` | ✅ AuraPlus | Book. Refused for demo/unverified specialists; requires Plus; claims slot atomically. |
| GET | `/me` | ✅ | Your appointments. |
| GET | `/specialist/me` | specialist | **Your own** appointments only. |
| POST | `/:id/cancel` | ✅ | Member or owning specialist. Frees the slot. |
| POST | `/:id/confirm` | specialist | Confirm a request (own appointments only). |
| POST | `/:id/complete` | specialist | Mark completed (own appointments only). |

---

## Uploads — `/api/uploads`
`GET /capabilities` · `POST /avatar` (multipart, field `avatar`) · `DELETE /avatar`

Avatars are member-only: staff cannot change them. Images are capped at 5 MB, their format is
sniffed from the bytes (JPEG/PNG/WebP only), and metadata is stripped locally before upload.
Returns `503 NOT_CONFIGURED` when no Cloudinary credentials are set, and `capabilities` reports
`avatarUpload: false` so clients can hide the control. See `docs/CLOUDINARY.md`.

---

## Workshops — `/api/workshops`
`GET /` · `POST /:id/register` (Plus required when `plusOnly`) · `DELETE /:id/register` ·
`GET /admin/all` · `POST /` · `PATCH /:id` · `DELETE /:id` (super_admin)

Members only see upcoming sessions; admins see every session including past ones. Create,
update and delete are written to the audit chain.

---

## Notifications — `/api/notifications`
`GET /` · `POST /:id/read` · `POST /read-all` · `DELETE /:id` · `POST /broadcast` (super_admin)

Broadcasts filter recipients by `NotificationPreference` — members who opted out of a category do
not receive it.

---

## Surveys — `/api/surveys` (super_admin)

| Method | Path | Description |
|---|---|---|
| POST | `/import` | `multipart/form-data` with `file`. CSV ≤ 5 MB / 5,000 rows. Email/phone/name columns and PII-patterned cells are dropped before storage. |
| GET | `/` | Import history. |
| GET | `/:id/aggregate` | Age groups, challenges, peer-support interest, preferred features, specialist interest, AuraPlus interest, anonymised suggestions. |
| DELETE | `/:id` | Delete an import and its responses. |

---

## Admin — `/api/admin`

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/stats` | moderator+ | Live counts. `revenueInr: null` and `paymentsConnected: false` when no payments exist. `isDemonstrationData` flags seeded environments. |
| GET | `/analytics` | moderator+ | User growth, membership split, community activity, moderation breakdown. |
| GET | `/users` | moderator+ | Search + filter. Never returns journal data. |
| PATCH | `/users/:id/status` | moderator+ | Restrict/suspend. Super Admin required for deactivation. Super Admin accounts are protected. |
| POST | `/users/:id/role` | super_admin | Assign role. Cannot change your own. |
| GET | `/communities` | moderator+ | All communities with counts. |
| GET | `/memberships` | super_admin | Plans, cancellation state, revenue summary. |
| PATCH | `/memberships/:userId` | super_admin | Change tier or status. |
| GET | `/audit-logs` | super_admin | Recent audit entries with hashes. |
| GET | `/audit-verify` | super_admin | Verify the audit hash chain. |
| GET | `/deletion-requests` | super_admin | Pending account deletions. |

---

## Content — `/api/content`

| Method | Path | Auth | Description |
|---|---|:--:|---|
| GET | `/pages/:slug` | optional | Published page. Drafts are 404 for non-staff. |
| GET | `/faqs` | — | Published FAQs. |
| GET | `/resources` | optional | Plus-only bodies are gated **server-side**, not hidden in the UI. |
| POST | `/contact` | — | Contact form. Rate limited. |
| GET | `/admin/pages` | super_admin | All pages including drafts. |
| PUT | `/admin/pages/:slug` | super_admin | Save with draft/publish workflow. |
| GET | `/admin/faqs` | super_admin | All FAQs. |
| POST/PATCH/DELETE | `/admin/faqs` | super_admin | Manage FAQs. |
| GET | `/admin/contact-messages` | super_admin | Contact inbox. |
| PATCH | `/admin/contact-messages/:id` | super_admin | Update message status. |
