-- Additive indexes for the hottest read paths. No data is modified.
CREATE INDEX IF NOT EXISTS "member_profiles_profile_status_visibility_mode_created_at_idx"
  ON "member_profiles"("profile_status", "visibility_mode", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "memberships_user_id_status_expiry_date_idx"
  ON "memberships"("user_id", "status", "expiry_date");

CREATE INDEX IF NOT EXISTS "notifications_user_id_created_at_idx"
  ON "notifications"("user_id", "created_at" DESC);
