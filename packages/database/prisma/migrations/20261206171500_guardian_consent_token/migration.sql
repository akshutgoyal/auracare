-- Dedicated guardian-consent token.
--
-- The guardian link previously reused the member's own email-verification
-- token, which is single-use: whichever party clicked first spent it and the
-- other was rejected. It was also a credential the member held, letting them
-- grant their own guardian's consent. These columns give the guardian their own
-- hashed token with their own expiry.
--
-- Written idempotently (IF NOT EXISTS) because the columns were added by hand to
-- the hosted database while this migration was being written. Re-running where
-- they already exist must be a no-op, not a hard failure that blocks a deploy.
ALTER TABLE "UserProfile"
  ADD COLUMN IF NOT EXISTS "guardianConsentToken" TEXT,
  ADD COLUMN IF NOT EXISTS "guardianConsentExpires" TIMESTAMP(3);

-- Lookups are by token hash when a guardian opens the link.
CREATE INDEX IF NOT EXISTS "UserProfile_guardianConsentToken_idx"
  ON "UserProfile"("guardianConsentToken");
