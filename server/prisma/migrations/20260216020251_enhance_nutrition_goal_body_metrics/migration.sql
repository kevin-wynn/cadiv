-- AlterTable
ALTER TABLE "nutrition_goals" ADD COLUMN     "activityLevel" TEXT NOT NULL DEFAULT 'moderate',
ADD COLUMN     "age" INTEGER,
ADD COLUMN     "autoCalories" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "computedBmr" INTEGER,
ADD COLUMN     "computedTdee" INTEGER,
ADD COLUMN     "heightCm" DOUBLE PRECISION,
ADD COLUMN     "sex" TEXT,
ADD COLUMN     "weightKg" DOUBLE PRECISION;
