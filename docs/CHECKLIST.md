# AuraCare — Development Checklist

Status of every requirement in the brief. Honest, not aspirational.

Legend: ✅ done and verified · 🟡 implemented, needs external credentials · ⛔ deliberately not
done (unsafe or unverifiable)

---

## 1. Scope & architecture

- ✅ Three interconnected products (mobile, website, admin)
- ✅ One shared backend, one PostgreSQL database, one `User` table
- ✅ Monorepo with shared types, validation, config and UI packages
- ✅ Cross-platform sync verified live (20/20 checks)

## 2. Technology stack

- ✅ Flutter 3.50 + Dart 3 + Riverpod + flutter_secure_storage
- ✅ Next.js + TypeScript + Tailwind (website and admin)
- ✅ Recharts for admin analytics
- ✅ Node/Express/TypeScript REST API
- ✅ JWT access + rotating refresh tokens
- ✅ PostgreSQL + Prisma ORM with migrations
- ✅ Zod validation, centralised errors, structured Pino logging
- ✅ Automated tests (70 passing)
- 🟡 Cloudinary — upload/delete implemented and verified against a live account, with metadata stripping and delete-on-account-deletion; UI not built yet
- ⚙️ Stack change disclosed: `node-linker: hoisted` is required for Metro (see `pnpm-workspace.yaml`)

## 3. Brand & UI

- ✅ Lavender/soft-purple palette, white and lilac surfaces
- ✅ Consistent typography (Fraunces display + Manrope body)
- ✅ Rounded cards, soft shadows, smooth animations, accessible contrast
- ✅ Shared design system across all three products
- ✅ Distinctive identity — custom SVG aura mark, not a generic dashboard template

## 4. Mobile application

- ✅ Registration, login, logout, forgot password
- ✅ Secure session management (OS keystore + automatic refresh with rotation)
- ✅ Profile creation, age-band derivation
- ✅ Under-18 guardian email requirement; under-13 refused
- ✅ Support/care guidance and consent at registration
- ✅ No direct messaging anywhere, so no minor↔unknown-adult channel exists
- ✅ Dashboard: greeting, circles, AuraCheck, AuraPoints, membership, appointments, notifications
- ✅ Bottom tab navigation (Home, Circles, AuraCheck, Journal, You)
- ✅ AuraCircles: browse, join, leave, feed, create post, comment, appreciate, report
- ✅ Community guidelines surfaced in the join flow
- ✅ Block functionality (API + client)
- ✅ Support Mode — required selection, displayed on every post
- ✅ AuraCheck: daily check-in, weekly support, guided prompts, private journal, history, trend
- ✅ Non-diagnostic framing; self-reported disclaimer on the trend endpoint
- ✅ AuraPoints: badges and balance, policy explicitly excludes disclosure/usage rewards
- ✅ AuraPlus: tier display, feature list, honest pricing label
- ✅ Workshops: browse upcoming sessions, join/leave, AuraPlus gating enforced server-side
- ✅ Specialist directory with demo labelling and disabled booking
- ⛔ Password reset completion in-app (link opens the website — deliberate; reset requires a
  browser session for the token)

## 5. Website

- ✅ Home, About, Explore, AuraPlus, Specialist Support, Safety & Privacy, Contact
- ✅ Login, Sign Up, Forgot Password, Reset Password
- ✅ User dashboard (circles, points, membership, feed, notifications, journal entry point)
- ✅ Hero with logo, tagline, Get Started
- ✅ Five feature sections, three-step "How AuraCare Works"
- ✅ Membership comparison with "Pricing to be announced"
- ✅ Safety & privacy section, FAQ (served from the database on both the homepage and the Safety page)
- ✅ Footer with emergency-service disclaimer
- ✅ Functional contact form → persists to DB → visible in admin inbox
- ✅ No unapproved personal contact details published
- ✅ Responsive, accessible (skip link, focus rings, ARIA, reduced-motion support)

## 6. Admin control panel

- ✅ Separate protected app on its own port/host
- ✅ Sidebar layout, role-aware navigation
- ✅ Overview: real DB stats + user growth, membership, community activity, moderation charts
- ✅ Never invents statistics; revenue is `null` without payments
- ✅ Demonstration data labelled
- ✅ User management: list, search, filters, status, restrictions, deletion requests
- ✅ Least privilege — no journal access for any staff role
- ✅ AuraCircles: create, edit, archive, view activity, guidelines, single-audience enforcement
- ✅ Moderation: queue, categories, target preview, review status, notes, actions, escalation
- ✅ Tamper-evident moderation history (hash chain + verify endpoint)
- ✅ Specialist management: applications, credentials, approve/reject, suspend
- ✅ Demo profiles kept separate and un-approvable
- ✅ Appointment management (specialists see only their own)
- ✅ Workshop management: schedule, list, delete, with capacity and Plus-only gating
- ✅ AuraPlus management: tiers, status, cancellations, payment history, refund status
- ✅ Never stores raw card data
- ✅ Survey analytics: CSV import, aggregate charts, PII stripped, suggestions anonymised
- ✅ AuraPoints: badge catalogue and reward rules
- ✅ Website content: draft/publish workflow, FAQ management (create/edit/reorder/publish/delete), contact inbox
- ✅ Notifications: broadcast respecting member preferences

## 7. Role-based access control

- ✅ Super Admin, Moderator, Specialist, Member
- ✅ Enforced on the backend for every route
- ✅ Moderators excluded from financial data, audit logs, deletion requests
- ✅ Specialists see only their own profile and appointments
- ✅ Members cannot reach any admin route (403 verified)
- ✅ Super Admin accounts protected from modification via admin endpoints

## 8. Safety & privacy

- ✅ bcrypt (cost 12) password hashing
- ✅ HTTPS assumed at the edge; `trust proxy` configured
- ✅ Secure token storage (httpOnly cookie web / secure storage mobile)
- ✅ RBAC middleware on all protected routes
- ✅ Zod input validation everywhere
- ✅ Rate limiting (global, auth, registration, writes, reports)
- ✅ Role-gated file type validation for CSV uploads
- ✅ Audit logging with tamper-evident chain
- ✅ Data retention: soft delete + journal purge path
- ✅ Account deletion workflow with password confirmation
- ✅ Consent records with version, timestamp, hashed IP
- ✅ Minor-specific safeguards (age bands, isolated communities)
- ✅ Guardian consent: dedicated single-use token, emailed link, `/guardian-consent` page, enrolment blocked until granted, resend endpoint. Consent is only ever written by the guardian, never by the member's client
- ✅ Private journals encrypted and structurally inaccessible to staff
- ✅ Sensitive data absent from public APIs and analytics
- ✅ Report and block on every surface
- ✅ Safeguarding escalation workflow with immediate moderator + admin alerts
- ✅ Trusted-adult / professional-support guidance shown at key points
- ✅ "Not an emergency service" stated on every product
- ✅ No diagnosis, no automated clinical decisions
- ✅ Data minimisation (PII stripping in survey import, hashed IPs)
- ✅ DPDP-aligned consent and rights language on the public site

## 9. Backend & database

- ✅ All entities present: Users, UserProfiles, Roles (enum), Permissions (enforced via middleware),
  ConsentRecords, Communities, CommunityMemberships, Posts, Comments, Reactions, Reports,
  ModerationActions, Notifications, JournalEntries, WellbeingCheckIns, AuraPointsTransactions,
  Badges, Memberships, Subscriptions (Membership + status), Specialists, SpecialistCredentials,
  SpecialistAvailability, Appointments, Payments, Workshops, SurveyImports, SurveyResponses,
  WebsitePages, AuditLogs
- ✅ Primary keys, foreign keys, indexes, constraints, timestamps
- ✅ Soft deletion where appropriate
- ✅ Journal access strictly restricted
- ✅ Schema, Prisma models, migrations, seed script, API docs

## 10. API

- ✅ All modules mounted: auth, users, communities, posts, comments, reports, moderation, checkins,
  journals, points, memberships, specialists, appointments, workshops, notifications, surveys,
  admin, content
- ✅ Authentication middleware, role verification, validation, pagination, filtering
- ✅ Centralised error handling, consistent response envelope
- ✅ OpenAPI 3.0 spec + Swagger UI at `/api/docs`

## 11. Integration

- ✅ Website registration → mobile login (verified)
- ✅ Mobile post → admin queue (verified)
- ✅ Moderator removal → disappears from all feeds (verified)
- ✅ Membership change → syncs across platforms (verified)
- ✅ Specialist availability → public booking view (verified)
- ✅ Appointment → specialist and admin visibility (verified)
- ✅ Website content updates → public site (verified)
- ✅ All operations persist to PostgreSQL — none are simulated frontend state

## 12. Project structure

- ✅ Monorepo with `apps/` and `packages/`, plus `docs/` and `scripts/`
- ✅ Reusable components and shared TypeScript types

## 13. Testing

- ✅ Registration and login
- ✅ Password reset
- ✅ Authentication persistence (refresh rotation, reuse detection)
- ✅ Role-based access (positive and negative)
- ✅ Community and post creation
- ✅ Comment creation, reporting, moderation
- ✅ Journal privacy boundary
- ✅ Membership permissions
- ✅ Specialist verification (including demo refusal)
- ✅ Appointment booking and double-booking prevention
- ✅ Admin dashboard access
- ✅ Cross-platform synchronisation
- ✅ 70 automated tests actually executed and passing
- ✅ 20 live integration checks actually executed and passing

## 14. Phases

- ✅ Phase 1 Architecture → `docs/ARCHITECTURE.md`, `docs/ER-DIAGRAM.md`
- ✅ Phase 2 Backend → API, Prisma, auth, RBAC, validation
- ✅ Phase 3 Website → built, serves live data
- ✅ Phase 4 Mobile → implemented, Android bundle verified
- ✅ Phase 5 Admin → all role dashboards and management modules
- ✅ Phase 6 Integration → 20/20 live checks
- ✅ Phase 7 QA → tests, typecheck, runtime verification
- ✅ Phase 8 Deployment prep → `docs/DEPLOYMENT.md`, env template, APK instructions

## 15. Development rules

- ✅ No UI-only prototype — every control hits the API
- ✅ No fake buttons (booking is disabled *and* labelled, not silently broken)
- ✅ No hardcoded statistics — admin figures are live database queries
- ✅ No invented specialist credentials — demo profiles say "Demo"
- ✅ No invented prices — "Pricing to be announced" comes from the API
- ✅ No secrets in source — validated env, `.env` gitignored
- ✅ No backend bypass — RBAC enforced server-side
- ⚠️ Email transport and payments are structured but not connected; documented. Cloudinary uploads work against the live account; only the client UI remains.
  rather than faked
- ✅ Clean modular code, consistent naming, shared types

---

## Deliberate limitations

| Item | Why |
|---|---|
| SMTP transport | Requires real provider credentials. Dev mailer logs and says so. |
| Payment provider | Pricing unapproved per brief; structure ready, no invented amounts. |
| Cloudinary uploads | Route implemented and verified live (format sniffing, metadata stripping, delete-on-account-deletion). Upload UI on website and mobile is still to build. |
| In-app password reset | The reset token flow intentionally lands on the website. |
| Signed APK for Play Store | Builds locally; distribution needs your own upload keystore. |
| Google Forms API | Brief said CSV first, no Google account assumed. CSV import implemented. |

---

*AuraCare — You deserve to be heard.*
