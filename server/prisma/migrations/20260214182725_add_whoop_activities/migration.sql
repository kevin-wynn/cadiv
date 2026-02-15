-- CreateTable
CREATE TABLE "whoop_activities" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "whoopId" TEXT NOT NULL,
    "whoopUserId" INTEGER NOT NULL,
    "scoreState" TEXT NOT NULL,
    "sportId" INTEGER NOT NULL,
    "sportName" TEXT NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3) NOT NULL,
    "timezoneOffset" TEXT,
    "strain" DOUBLE PRECISION,
    "averageHeartRate" INTEGER,
    "maxHeartRate" INTEGER,
    "kilojoules" DOUBLE PRECISION,
    "percentRecorded" DOUBLE PRECISION,
    "distanceMeters" DOUBLE PRECISION,
    "altitudeGainMeters" DOUBLE PRECISION,
    "altitudeChangeMeters" DOUBLE PRECISION,
    "zoneZeroMilli" INTEGER,
    "zoneOneMilli" INTEGER,
    "zoneTwoMilli" INTEGER,
    "zoneThreeMilli" INTEGER,
    "zoneFourMilli" INTEGER,
    "zoneFiveMilli" INTEGER,
    "rawJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whoop_activities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "whoop_activities_userId_startTime_idx" ON "whoop_activities"("userId", "startTime");

-- CreateIndex
CREATE INDEX "whoop_activities_userId_sportName_idx" ON "whoop_activities"("userId", "sportName");

-- CreateIndex
CREATE UNIQUE INDEX "whoop_activities_userId_whoopId_key" ON "whoop_activities"("userId", "whoopId");

-- AddForeignKey
ALTER TABLE "whoop_activities" ADD CONSTRAINT "whoop_activities_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
