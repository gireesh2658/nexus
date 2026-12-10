-- Add persisted AI opt-in/opt-out preferences for users
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "aiPreferences" JSONB;
