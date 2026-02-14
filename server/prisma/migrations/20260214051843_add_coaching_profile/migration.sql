-- CreateTable
CREATE TABLE "coaching_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "personality" TEXT NOT NULL DEFAULT 'balanced',
    "primaryGoal" TEXT NOT NULL DEFAULT 'general_fitness',
    "goalDescription" TEXT,
    "weeklyHoursAvailable" DOUBLE PRECISION NOT NULL DEFAULT 5,
    "preferredDays" INTEGER[] DEFAULT ARRAY[1, 2, 3, 4, 5]::INTEGER[],
    "hasTrainer" BOOLEAN NOT NULL DEFAULT false,
    "ageBracket" TEXT NOT NULL DEFAULT '30-40',
    "experienceLevel" TEXT NOT NULL DEFAULT 'intermediate',
    "hasPowerMeter" BOOLEAN NOT NULL DEFAULT false,
    "hasHeartRateMonitor" BOOLEAN NOT NULL DEFAULT true,
    "weight" DOUBLE PRECISION,
    "coachName" TEXT NOT NULL DEFAULT 'Coach Cadiv',
    "notificationsOn" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "coaching_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "coaching_profiles_userId_key" ON "coaching_profiles"("userId");

-- AddForeignKey
ALTER TABLE "coaching_profiles" ADD CONSTRAINT "coaching_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
