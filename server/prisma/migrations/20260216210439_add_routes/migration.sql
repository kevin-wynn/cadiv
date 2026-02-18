-- CreateTable
CREATE TABLE "routes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "waypoints" JSONB NOT NULL,
    "polyline" TEXT,
    "coordinates" JSONB,
    "distanceMeters" DOUBLE PRECISION,
    "durationSeconds" INTEGER,
    "elevationGainM" DOUBLE PRECISION,
    "elevationLossM" DOUBLE PRECISION,
    "maxElevationM" DOUBLE PRECISION,
    "minElevationM" DOUBLE PRECISION,
    "maxGradientPct" DOUBLE PRECISION,
    "elevationProfile" JSONB,
    "roadSafety" JSONB,
    "capabilityAssessment" JSONB,
    "surfaceBreakdown" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "routes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "routes_userId_createdAt_idx" ON "routes"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "routes" ADD CONSTRAINT "routes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
