-- Add TEST_MODE enum values and is_test_mode flag on memberships
ALTER TYPE "PaymentMethod" ADD VALUE IF NOT EXISTS 'TEST_MODE';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'TEST_MODE';

ALTER TABLE "memberships"
ADD COLUMN IF NOT EXISTS "is_test_mode" BOOLEAN NOT NULL DEFAULT false;
