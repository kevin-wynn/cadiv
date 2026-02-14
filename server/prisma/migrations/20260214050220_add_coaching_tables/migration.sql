-- CreateTable
CREATE TABLE "coaching_plans" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phase" TEXT NOT NULL,
    "levelTarget" INTEGER NOT NULL,
    "weekCount" INTEGER NOT NULL,
    "weekCurrent" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'active',
    "weeklyHoursTarget" DOUBLE PRECISION NOT NULL,
    "weeklyTssTarget" INTEGER NOT NULL,
    "ftpTarget" INTEGER,
    "distanceGoalMiles" DOUBLE PRECISION,
    "summary" TEXT NOT NULL,
    "methodology" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "coaching_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coaching_workouts" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "weekNumber" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "durationMin" INTEGER NOT NULL,
    "tssTarget" INTEGER,
    "intensityLow" DOUBLE PRECISION,
    "intensityHigh" DOUBLE PRECISION,
    "powerTargetLow" INTEGER,
    "powerTargetHigh" INTEGER,
    "intervals" JSONB,
    "status" TEXT NOT NULL DEFAULT 'scheduled',
    "activityId" TEXT,
    "actualTss" INTEGER,
    "coachNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "coaching_workouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coaching_goals" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "deadline" TIMESTAMP(3),
    "current" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "coachTake" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "achievedAt" TIMESTAMP(3),

    CONSTRAINT "coaching_goals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coach_messages" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "mood" TEXT NOT NULL,
    "relatedWorkoutId" TEXT,
    "relatedActivityId" TEXT,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coach_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "coaching_plans_userId_status_idx" ON "coaching_plans"("userId", "status");

-- CreateIndex
CREATE INDEX "coaching_workouts_userId_date_idx" ON "coaching_workouts"("userId", "date");

-- CreateIndex
CREATE INDEX "coaching_workouts_planId_weekNumber_idx" ON "coaching_workouts"("planId", "weekNumber");

-- CreateIndex
CREATE INDEX "coaching_goals_userId_status_idx" ON "coaching_goals"("userId", "status");

-- CreateIndex
CREATE INDEX "coach_messages_userId_createdAt_idx" ON "coach_messages"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "coach_messages_userId_read_idx" ON "coach_messages"("userId", "read");

-- AddForeignKey
ALTER TABLE "coaching_plans" ADD CONSTRAINT "coaching_plans_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coaching_workouts" ADD CONSTRAINT "coaching_workouts_planId_fkey" FOREIGN KEY ("planId") REFERENCES "coaching_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coaching_goals" ADD CONSTRAINT "coaching_goals_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coach_messages" ADD CONSTRAINT "coach_messages_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
