-- Add explicit cancellation status for interest requests.
ALTER TYPE "InterestStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

-- Faster sent-request lists and admin interest analytics.
CREATE INDEX IF NOT EXISTS "interests_sender_profile_id_status_idx"
  ON "interests"("sender_profile_id", "status");

CREATE INDEX IF NOT EXISTS "interests_status_created_at_idx"
  ON "interests"("status", "created_at");
