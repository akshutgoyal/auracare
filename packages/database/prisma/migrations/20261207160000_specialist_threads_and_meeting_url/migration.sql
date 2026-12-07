-- Meeting links and appointment-scoped specialist chat.
--
-- Two things a confirmed appointment could not previously do: tell either party
-- where the session happens, and let them talk before or after it.
--
-- `meetingUrl` is nullable because it is published by the specialist after the
-- booking is confirmed. The chat tables are scoped to an appointment by a unique
-- constraint on `appointmentId`: a thread cannot exist without a booking, which
-- is what prevents a specialist messaging a member they are not treating.
--
-- Written idempotently (IF NOT EXISTS) so it can be re-run against an
-- environment where part of it has already been applied by hand.

-- ── Meeting link ────────────────────────────────────────────
ALTER TABLE "Appointment"
  ADD COLUMN IF NOT EXISTS "meetingUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "meetingUrlSetAt" TIMESTAMP(3);

-- ── Specialist chat ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "SpecialistThread" (
  "id"            UUID         NOT NULL,
  "appointmentId" UUID         NOT NULL,
  "memberId"      UUID         NOT NULL,
  "specialistId"  UUID         NOT NULL,
  "closesAt"      TIMESTAMP(3) NOT NULL,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP(3) NOT NULL,
  "lastMessageAt" TIMESTAMP(3),

  CONSTRAINT "SpecialistThread_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "SpecialistThread_appointmentId_key"
  ON "SpecialistThread"("appointmentId");
CREATE INDEX IF NOT EXISTS "SpecialistThread_memberId_lastMessageAt_idx"
  ON "SpecialistThread"("memberId", "lastMessageAt");
CREATE INDEX IF NOT EXISTS "SpecialistThread_specialistId_lastMessageAt_idx"
  ON "SpecialistThread"("specialistId", "lastMessageAt");

CREATE TABLE IF NOT EXISTS "SpecialistMessage" (
  "id"         UUID         NOT NULL,
  "threadId"   UUID         NOT NULL,
  "senderId"   UUID         NOT NULL,
  "senderRole" "Role"       NOT NULL,
  "body"       TEXT         NOT NULL,
  "readAt"     TIMESTAMP(3),
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "SpecialistMessage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SpecialistMessage_threadId_createdAt_idx"
  ON "SpecialistMessage"("threadId", "createdAt");

-- ── Foreign keys ────────────────────────────────────────────
-- Added separately so a re-run can skip ones that already exist.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'SpecialistThread_appointmentId_fkey'
  ) THEN
    ALTER TABLE "SpecialistThread"
      ADD CONSTRAINT "SpecialistThread_appointmentId_fkey"
      FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'SpecialistThread_memberId_fkey'
  ) THEN
    ALTER TABLE "SpecialistThread"
      ADD CONSTRAINT "SpecialistThread_memberId_fkey"
      FOREIGN KEY ("memberId") REFERENCES "User"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'SpecialistThread_specialistId_fkey'
  ) THEN
    ALTER TABLE "SpecialistThread"
      ADD CONSTRAINT "SpecialistThread_specialistId_fkey"
      FOREIGN KEY ("specialistId") REFERENCES "Specialist"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'SpecialistMessage_threadId_fkey'
  ) THEN
    ALTER TABLE "SpecialistMessage"
      ADD CONSTRAINT "SpecialistMessage_threadId_fkey"
      FOREIGN KEY ("threadId") REFERENCES "SpecialistThread"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'SpecialistMessage_senderId_fkey'
  ) THEN
    ALTER TABLE "SpecialistMessage"
      ADD CONSTRAINT "SpecialistMessage_senderId_fkey"
      FOREIGN KEY ("senderId") REFERENCES "User"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;
