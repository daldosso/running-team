ALTER TABLE "audit_logs"
  ADD COLUMN IF NOT EXISTS "username" text,
  ADD COLUMN IF NOT EXISTS "city" text,
  ADD COLUMN IF NOT EXISTS "region" text,
  ADD COLUMN IF NOT EXISTS "country" text,
  ADD COLUMN IF NOT EXISTS "latitude" text,
  ADD COLUMN IF NOT EXISTS "longitude" text,
  ADD COLUMN IF NOT EXISTS "result" text;
