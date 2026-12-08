-- Guardian session visibility, and free first sessions.
--
-- Two changes that belong together: sessions are now free for a member's first
-- few, and a guardian of a minor can see their child's session history.
--
-- The access token is separate from `guardianConsentToken` because consent is
-- single-use (cleared the moment it is given) while visibility is recurring. A
-- guardian should not have to re-consent in order to check a schedule.
--
-- Idempotent, so it can be re-run where part of it already exists.

-- ── Guardian visibility ─────────────────────────────────────
ALTER TABLE "UserProfile"
  ADD COLUMN IF NOT EXISTS "guardianAccessToken" TEXT,
  ADD COLUMN IF NOT EXISTS "guardianAccessExpires" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "guardianAccessLastSeenAt" TIMESTAMP(3);

-- Lookups are by token hash when a guardian opens their link.
CREATE INDEX IF NOT EXISTS "UserProfile_guardianAccessToken_idx"
  ON "UserProfile"("guardianAccessToken");

-- ── Free first sessions ─────────────────────────────────────
-- Records whether a booking consumed part of the free allowance, so the count is
-- auditable rather than inferred from a mutable counter.
ALTER TABLE "Appointment"
  ADD COLUMN IF NOT EXISTS "isFreeSession" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Appointment"
  ADD COLUMN IF NOT EXISTS "freeSessionIndex" INTEGER;
