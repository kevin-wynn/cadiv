-- CreateTable
CREATE TABLE "weather_cache" (
    "id" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "date" DATE NOT NULL,
    "tempHigh" DOUBLE PRECISION NOT NULL,
    "tempLow" DOUBLE PRECISION NOT NULL,
    "tempMean" DOUBLE PRECISION NOT NULL,
    "apparentHigh" DOUBLE PRECISION NOT NULL,
    "apparentLow" DOUBLE PRECISION NOT NULL,
    "weatherCode" INTEGER NOT NULL,
    "precipSum" DOUBLE PRECISION NOT NULL,
    "precipProb" INTEGER NOT NULL,
    "windSpeedMax" DOUBLE PRECISION NOT NULL,
    "windGustMax" DOUBLE PRECISION NOT NULL,
    "windDirection" INTEGER NOT NULL,
    "humidity" INTEGER NOT NULL,
    "uvIndexMax" DOUBLE PRECISION NOT NULL,
    "sunrise" TEXT,
    "sunset" TEXT,
    "isForecast" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "weather_cache_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "weather_cache_date_idx" ON "weather_cache"("date");

-- CreateIndex
CREATE UNIQUE INDEX "weather_cache_lat_lng_date_key" ON "weather_cache"("lat", "lng", "date");
