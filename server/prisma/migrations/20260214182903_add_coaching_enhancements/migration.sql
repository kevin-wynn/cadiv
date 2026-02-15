-- AlterTable
ALTER TABLE "coach_messages" ADD COLUMN     "technique" TEXT;

-- AlterTable
ALTER TABLE "coaching_profiles" ADD COLUMN     "currentStreak" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastRideDate" TIMESTAMP(3),
ADD COLUMN     "lastWeekSummaryDate" TIMESTAMP(3),
ADD COLUMN     "longestStreak" INTEGER NOT NULL DEFAULT 0;
