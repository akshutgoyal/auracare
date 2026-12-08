-- A cancelled booking had to free its slot, but availabilityId was UNIQUE on
-- Appointment, so at most one appointment could ever reference a slot. Cancelling
-- cleared isBooked yet left the row pointing at the slot, so the slot reappeared
-- as bookable in the directory while every attempt to book it failed with
-- "That availabilityId is already in use."
--
-- A slot now supports one *active* booking plus historical cancelled ones.
-- isBooked remains the single source of truth for current occupancy and is
-- already flipped inside the same transaction that claims the slot.
DROP INDEX IF EXISTS "Appointment_availabilityId_key";

CREATE INDEX IF NOT EXISTS "Appointment_availabilityId_idx" ON "Appointment"("availabilityId");
