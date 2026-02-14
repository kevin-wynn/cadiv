-- CreateTable
CREATE TABLE "strava_activities" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "stravaId" BIGINT NOT NULL,
    "uploadId" BIGINT,
    "externalId" TEXT,
    "athleteId" BIGINT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "distance" DOUBLE PRECISION NOT NULL,
    "movingTime" INTEGER NOT NULL,
    "elapsedTime" INTEGER NOT NULL,
    "totalElevationGain" DOUBLE PRECISION NOT NULL,
    "elevHigh" DOUBLE PRECISION,
    "elevLow" DOUBLE PRECISION,
    "type" TEXT NOT NULL,
    "sportType" TEXT NOT NULL,
    "workoutType" INTEGER,
    "startDate" TIMESTAMP(3) NOT NULL,
    "startDateLocal" TIMESTAMP(3) NOT NULL,
    "timezone" TEXT,
    "utcOffset" INTEGER,
    "startLatlng" DOUBLE PRECISION[],
    "endLatlng" DOUBLE PRECISION[],
    "achievementCount" INTEGER NOT NULL DEFAULT 0,
    "kudosCount" INTEGER NOT NULL DEFAULT 0,
    "commentCount" INTEGER NOT NULL DEFAULT 0,
    "athleteCount" INTEGER NOT NULL DEFAULT 1,
    "photoCount" INTEGER NOT NULL DEFAULT 0,
    "totalPhotoCount" INTEGER NOT NULL DEFAULT 0,
    "mapId" TEXT,
    "mapSummaryPolyline" TEXT,
    "mapPolyline" TEXT,
    "trainer" BOOLEAN NOT NULL DEFAULT false,
    "commute" BOOLEAN NOT NULL DEFAULT false,
    "manual" BOOLEAN NOT NULL DEFAULT false,
    "private" BOOLEAN NOT NULL DEFAULT false,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "gearId" TEXT,
    "deviceName" TEXT,
    "averageSpeed" DOUBLE PRECISION,
    "maxSpeed" DOUBLE PRECISION,
    "averageCadence" DOUBLE PRECISION,
    "averageHeartrate" DOUBLE PRECISION,
    "maxHeartrate" DOUBLE PRECISION,
    "hasHeartrate" BOOLEAN NOT NULL DEFAULT false,
    "averageTemp" DOUBLE PRECISION,
    "averageWatts" DOUBLE PRECISION,
    "maxWatts" INTEGER,
    "weightedAverageWatts" INTEGER,
    "kilojoules" DOUBLE PRECISION,
    "deviceWatts" BOOLEAN NOT NULL DEFAULT false,
    "calories" DOUBLE PRECISION,
    "sufferScore" DOUBLE PRECISION,
    "prCount" INTEGER NOT NULL DEFAULT 0,
    "rawJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "strava_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_jobs" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "totalCount" INTEGER,
    "importedCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "import_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "strava_activities_userId_startDate_idx" ON "strava_activities"("userId", "startDate");

-- CreateIndex
CREATE INDEX "strava_activities_userId_sportType_idx" ON "strava_activities"("userId", "sportType");

-- CreateIndex
CREATE UNIQUE INDEX "strava_activities_userId_stravaId_key" ON "strava_activities"("userId", "stravaId");

-- CreateIndex
CREATE INDEX "import_jobs_userId_provider_idx" ON "import_jobs"("userId", "provider");

-- AddForeignKey
ALTER TABLE "strava_activities" ADD CONSTRAINT "strava_activities_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_jobs" ADD CONSTRAINT "import_jobs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
