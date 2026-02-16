-- Add passwordHash column
ALTER TABLE "users" ADD COLUMN "passwordHash" TEXT;

-- Backfill NULL usernames with a generated value from id
UPDATE "users" SET "username" = 'user_' || LEFT("id", 8) WHERE "username" IS NULL;

-- Now make username required
ALTER TABLE "users" ALTER COLUMN "username" SET NOT NULL;
