import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/db.js";
import { requireAuth } from "../middleware/requireAuth.js";
import {
  classifyRide,
  computeActivityBrief,
  estimateFtp,
} from "../services/insights.js";

const router = Router();

router.use(requireAuth);

/**
 * GET /api/activities
 * Returns paginated Strava activities for the current user, newest first.
 * Query params: ?page=1&limit=20&sportType=Ride
 */
router.get("/", async (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(
    50,
    Math.max(1, parseInt(req.query.limit as string) || 20),
  );
  const sportType = req.query.sportType as string | undefined;

  try {
    const where: any = { userId };
    if (sportType) {
      where.sportType = sportType;
    }

    const [activities, total] = await Promise.all([
      prisma.stravaActivity.findMany({
        where,
        orderBy: { startDate: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          sportType: true,
          distance: true,
          movingTime: true,
          elapsedTime: true,
          totalElevationGain: true,
          startDate: true,
          startDateLocal: true,
          timezone: true,
          mapSummaryPolyline: true,
          averageSpeed: true,
          maxSpeed: true,
          averageWatts: true,
          weightedAverageWatts: true,
          maxWatts: true,
          averageHeartrate: true,
          maxHeartrate: true,
          hasHeartrate: true,
          averageCadence: true,
          kilojoules: true,
          calories: true,
          sufferScore: true,
          prCount: true,
          achievementCount: true,
          deviceWatts: true,
          trainer: true,
          startLatlng: true,
          endLatlng: true,
          elevHigh: true,
          elevLow: true,
        },
      }),
      prisma.stravaActivity.count({ where }),
    ]);

    // Fetch recent rides for insight context + FTP estimation
    const recentForContext = await prisma.stravaActivity.findMany({
      where: { userId },
      orderBy: { startDate: "desc" },
      take: 100,
      select: {
        id: true,
        distance: true,
        movingTime: true,
        elapsedTime: true,
        totalElevationGain: true,
        averageWatts: true,
        weightedAverageWatts: true,
        maxWatts: true,
        averageHeartrate: true,
        maxHeartrate: true,
        averageCadence: true,
        averageSpeed: true,
        maxSpeed: true,
        kilojoules: true,
        sufferScore: true,
        startDate: true,
        sportType: true,
        trainer: true,
        prCount: true,
        achievementCount: true,
      },
    });

    const ftpContext = recentForContext.map((a) => ({
      distance: a.distance,
      movingTime: a.movingTime,
      totalElevationGain: a.totalElevationGain,
      averageWatts: a.averageWatts,
      weightedAverageWatts: a.weightedAverageWatts,
      maxWatts: a.maxWatts,
      averageHeartrate: a.averageHeartrate,
      maxHeartrate: a.maxHeartrate,
      kilojoules: a.kilojoules,
      sufferScore: a.sufferScore,
      startDate: a.startDate,
      sportType: a.sportType,
      trainer: a.trainer,
    }));
    const ftp = estimateFtp(ftpContext);

    // Fetch user's coaching personality for voiced insights
    const cpRow = await prisma.coachingProfile.findUnique({
      where: { userId },
      select: { personality: true },
    });
    const personality = cpRow?.personality ?? "balanced";

    const recentCtx = recentForContext.map((a) => ({
      id: a.id,
      distance: a.distance,
      movingTime: a.movingTime,
      elapsedTime: a.elapsedTime,
      totalElevationGain: a.totalElevationGain,
      averageWatts: a.averageWatts,
      weightedAverageWatts: a.weightedAverageWatts,
      maxWatts: a.maxWatts,
      averageHeartrate: a.averageHeartrate,
      maxHeartrate: a.maxHeartrate,
      averageCadence: a.averageCadence,
      averageSpeed: a.averageSpeed ?? 0,
      maxSpeed: a.maxSpeed ?? 0,
      kilojoules: a.kilojoules,
      sufferScore: a.sufferScore,
      startDate: a.startDate,
      sportType: a.sportType,
      trainer: a.trainer,
      prCount: a.prCount,
      achievementCount: a.achievementCount,
    }));

    // Compute brief insight for each activity
    const activitiesWithInsights = activities.map((a) => {
      const ctx = {
        id: a.id,
        distance: a.distance,
        movingTime: a.movingTime,
        elapsedTime: a.elapsedTime,
        totalElevationGain: a.totalElevationGain,
        averageWatts: a.averageWatts,
        weightedAverageWatts: a.weightedAverageWatts,
        maxWatts: a.maxWatts,
        averageHeartrate: a.averageHeartrate,
        maxHeartrate: a.maxHeartrate,
        averageCadence: a.averageCadence,
        averageSpeed: a.averageSpeed ?? 0,
        maxSpeed: a.maxSpeed ?? 0,
        kilojoules: a.kilojoules,
        sufferScore: a.sufferScore,
        startDate: a.startDate,
        sportType: a.sportType,
        trainer: a.trainer,
        prCount: a.prCount,
        achievementCount: a.achievementCount,
      };
      const brief = computeActivityBrief(ctx, recentCtx, ftp, personality);
      return { ...a, cadivInsight: brief };
    });

    return res.json({
      activities: activitiesWithInsights,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error("Error fetching activities", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

/**
 * GET /api/activities/feed
 * Returns a unified activity feed merging Strava + Whoop data, sorted by date desc.
 * Each item has a `source` field ("strava" | "whoop") and a normalized shape.
 * NOTE: Must be defined before /:id to avoid being caught by the wildcard.
 */
router.get("/feed", async (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(
    50,
    Math.max(1, parseInt(req.query.limit as string) || 20),
  );

  try {
    // Fetch Strava activities
    const [stravaActivities, stravaTotal] = await Promise.all([
      prisma.stravaActivity.findMany({
        where: { userId },
        orderBy: { startDate: "desc" },
        select: {
          id: true,
          name: true,
          sportType: true,
          distance: true,
          movingTime: true,
          elapsedTime: true,
          totalElevationGain: true,
          startDate: true,
          startDateLocal: true,
          timezone: true,
          mapSummaryPolyline: true,
          averageSpeed: true,
          maxSpeed: true,
          averageWatts: true,
          weightedAverageWatts: true,
          maxWatts: true,
          averageHeartrate: true,
          maxHeartrate: true,
          hasHeartrate: true,
          averageCadence: true,
          kilojoules: true,
          calories: true,
          sufferScore: true,
          prCount: true,
          achievementCount: true,
          deviceWatts: true,
          trainer: true,
          startLatlng: true,
          endLatlng: true,
          elevHigh: true,
          elevLow: true,
        },
      }),
      prisma.stravaActivity.count({ where: { userId } }),
    ]);

    // Fetch Whoop activities
    const [whoopActivities, whoopTotal] = await Promise.all([
      prisma.whoopActivity.findMany({
        where: { userId },
        orderBy: { startTime: "desc" },
        select: {
          id: true,
          whoopId: true,
          sportName: true,
          sportId: true,
          startTime: true,
          endTime: true,
          timezoneOffset: true,
          scoreState: true,
          strain: true,
          averageHeartRate: true,
          maxHeartRate: true,
          kilojoules: true,
          percentRecorded: true,
          distanceMeters: true,
          altitudeGainMeters: true,
          altitudeChangeMeters: true,
          zoneZeroMilli: true,
          zoneOneMilli: true,
          zoneTwoMilli: true,
          zoneThreeMilli: true,
          zoneFourMilli: true,
          zoneFiveMilli: true,
        },
      }),
      prisma.whoopActivity.count({ where: { userId } }),
    ]);

    // ── Smart dedup: match Strava ↔ Whoop workouts by time proximity ──
    // If two workouts from different sources start within 30 min of each
    // other, they're almost certainly the same ride recorded on both
    // platforms.  We merge them into one feed entry with data from both.
    const MERGE_THRESHOLD_MS = 30 * 60 * 1000; // 30 minutes

    type FeedItem = {
      id: string;
      sources: ("strava" | "whoop")[]; // which platforms contributed data
      name: string;
      sportType: string;
      startDate: Date;
      startDateLocal: string | null; // for display (Strava provides this)
      distance: number | null;
      movingTime: number | null;
      elevationGain: number | null;
      averageHeartrate: number | null;
      maxHeartrate: number | null;
      kilojoules: number | null;
      calories: number | null;
      averageCadence: number | null;
      // Strava data (present when strava is a source)
      averageSpeed: number | null;
      averageWatts: number | null;
      weightedAverageWatts: number | null;
      mapSummaryPolyline: string | null;
      trainer: boolean;
      prCount: number;
      cadivInsight: {
        text: string;
        type: "positive" | "neutral" | "improvement";
      } | null;
      rideType: string | null;
      // Whoop data (present when whoop is a source)
      strain: number | null;
      scoreState: string | null;
      whoopHeartrate: number | null;
      whoopMaxHeartrate: number | null;
      whoopKilojoules: number | null;
      whoopDistance: number | null;
      whoopElevation: number | null;
      zoneDurations: {
        zone0: number;
        zone1: number;
        zone2: number;
        zone3: number;
        zone4: number;
        zone5: number;
      } | null;
    };

    // Build FTP context from strava for insights
    // Use up to 100 most recent rides for FTP (matches activity detail page)
    const recentForContext = stravaActivities.slice(0, 100);
    const ftpContext = recentForContext.map((a) => ({
      distance: a.distance,
      movingTime: a.movingTime,
      totalElevationGain: a.totalElevationGain,
      averageWatts: a.averageWatts,
      weightedAverageWatts: a.weightedAverageWatts,
      maxWatts: a.maxWatts,
      averageHeartrate: a.averageHeartrate,
      maxHeartrate: a.maxHeartrate,
      kilojoules: a.kilojoules,
      sufferScore: a.sufferScore,
      startDate: a.startDate,
      sportType: a.sportType,
      trainer: a.trainer,
    }));
    const ftp = estimateFtp(ftpContext);

    // Fetch user's coaching personality for voiced insights
    const feedCpRow = await prisma.coachingProfile.findUnique({
      where: { userId },
      select: { personality: true },
    });
    const feedPersonality = feedCpRow?.personality ?? "balanced";

    const recentCtx = recentForContext.map((a) => ({
      id: a.id,
      distance: a.distance,
      movingTime: a.movingTime,
      elapsedTime: a.elapsedTime,
      totalElevationGain: a.totalElevationGain,
      averageWatts: a.averageWatts,
      weightedAverageWatts: a.weightedAverageWatts,
      maxWatts: a.maxWatts,
      averageHeartrate: a.averageHeartrate,
      maxHeartrate: a.maxHeartrate,
      averageCadence: a.averageCadence,
      averageSpeed: a.averageSpeed ?? 0,
      maxSpeed: a.maxSpeed ?? 0,
      kilojoules: a.kilojoules,
      sufferScore: a.sufferScore,
      startDate: a.startDate,
      sportType: a.sportType,
      trainer: a.trainer,
      prCount: a.prCount,
      achievementCount: a.achievementCount,
    }));

    // Build Strava feed items
    const stravaItems: (FeedItem & { _stravaStart: number })[] =
      stravaActivities.map((a) => {
        const ctx = {
          id: a.id,
          distance: a.distance,
          movingTime: a.movingTime,
          elapsedTime: a.elapsedTime,
          totalElevationGain: a.totalElevationGain,
          averageWatts: a.averageWatts,
          weightedAverageWatts: a.weightedAverageWatts,
          maxWatts: a.maxWatts,
          averageHeartrate: a.averageHeartrate,
          maxHeartrate: a.maxHeartrate,
          averageCadence: a.averageCadence,
          averageSpeed: a.averageSpeed ?? 0,
          maxSpeed: a.maxSpeed ?? 0,
          kilojoules: a.kilojoules,
          sufferScore: a.sufferScore,
          startDate: a.startDate,
          sportType: a.sportType,
          trainer: a.trainer,
          prCount: a.prCount,
          achievementCount: a.achievementCount,
        };
        const brief = computeActivityBrief(
          ctx,
          recentCtx,
          ftp,
          feedPersonality,
        );

        // Compute ride type for map color
        const np = a.weightedAverageWatts ?? a.averageWatts;
        const iif = np && ftp ? np / ftp : null;
        const hours = a.movingTime / 3600;
        const elevFt = a.totalElevationGain * 3.28084;
        const classification = classifyRide(iif, hours, elevFt, a.prCount);

        return {
          id: a.id,
          sources: ["strava" as const],
          name: a.name,
          sportType: a.sportType,
          startDate: a.startDate,
          startDateLocal:
            a.startDateLocal?.toISOString() ?? a.startDate.toISOString(),
          distance: a.distance,
          movingTime: a.movingTime,
          elevationGain: a.totalElevationGain,
          averageHeartrate: a.averageHeartrate,
          maxHeartrate: a.maxHeartrate,
          kilojoules: a.kilojoules,
          calories: a.calories,
          averageCadence: a.averageCadence,
          averageSpeed: a.averageSpeed,
          averageWatts: a.averageWatts,
          weightedAverageWatts: a.weightedAverageWatts,
          mapSummaryPolyline: a.mapSummaryPolyline,
          trainer: a.trainer,
          prCount: a.prCount,
          cadivInsight: brief,
          rideType: classification.type,
          strain: null,
          scoreState: null,
          whoopHeartrate: null,
          whoopMaxHeartrate: null,
          whoopKilojoules: null,
          whoopDistance: null,
          whoopElevation: null,
          zoneDurations: null,
          _stravaStart: new Date(a.startDate).getTime(),
        };
      });

    // Match Whoop workouts to Strava by time proximity, or create standalone
    const matchedWhoopIds = new Set<string>();

    for (const w of whoopActivities) {
      const wStart = new Date(w.startTime).getTime();

      // Find closest Strava activity within threshold
      let bestMatch: (typeof stravaItems)[number] | null = null;
      let bestDelta = Infinity;

      for (const s of stravaItems) {
        const delta = Math.abs(s._stravaStart - wStart);
        if (delta < MERGE_THRESHOLD_MS && delta < bestDelta) {
          bestDelta = delta;
          bestMatch = s;
        }
      }

      if (bestMatch && !matchedWhoopIds.has(w.id)) {
        // Merge Whoop data into the Strava entry
        matchedWhoopIds.add(w.id);
        bestMatch.sources = ["strava", "whoop"];
        bestMatch.strain = w.strain;
        bestMatch.scoreState = w.scoreState;
        // Store Whoop values for side-by-side comparison
        bestMatch.whoopHeartrate = w.averageHeartRate;
        bestMatch.whoopMaxHeartrate = w.maxHeartRate;
        bestMatch.whoopKilojoules = w.kilojoules;
        bestMatch.whoopDistance = w.distanceMeters;
        bestMatch.whoopElevation = w.altitudeGainMeters;
        // Use Whoop HR if Strava doesn't have it
        if (!bestMatch.averageHeartrate && w.averageHeartRate) {
          bestMatch.averageHeartrate = w.averageHeartRate;
        }
        if (!bestMatch.maxHeartrate && w.maxHeartRate) {
          bestMatch.maxHeartrate = w.maxHeartRate;
        }
        bestMatch.zoneDurations =
          w.zoneZeroMilli != null
            ? {
                zone0: w.zoneZeroMilli!,
                zone1: w.zoneOneMilli!,
                zone2: w.zoneTwoMilli!,
                zone3: w.zoneThreeMilli!,
                zone4: w.zoneFourMilli!,
                zone5: w.zoneFiveMilli!,
              }
            : null;
      }
    }

    // Build standalone Whoop items for unmatched workouts
    const standaloneWhoop: FeedItem[] = whoopActivities
      .filter((w) => !matchedWhoopIds.has(w.id))
      .map((w) => {
        const durationMs =
          new Date(w.endTime).getTime() - new Date(w.startTime).getTime();
        return {
          id: w.id,
          sources: ["whoop" as const],
          name: `${w.sportName.charAt(0).toUpperCase() + w.sportName.slice(1)} Workout`,
          sportType: w.sportName,
          startDate: w.startTime,
          startDateLocal: w.startTime.toISOString(),
          distance: w.distanceMeters,
          movingTime: Math.round(durationMs / 1000),
          elevationGain: w.altitudeGainMeters,
          averageHeartrate: w.averageHeartRate,
          maxHeartrate: w.maxHeartRate,
          kilojoules: w.kilojoules,
          calories: w.kilojoules ? Math.round(w.kilojoules / 4.184) : null,
          averageCadence: null,
          averageSpeed: null,
          averageWatts: null,
          weightedAverageWatts: null,
          mapSummaryPolyline: null,
          trainer: false,
          prCount: 0,
          cadivInsight: null,
          rideType: null,
          strain: w.strain,
          scoreState: w.scoreState,
          whoopHeartrate: w.averageHeartRate,
          whoopMaxHeartrate: w.maxHeartRate,
          whoopKilojoules: w.kilojoules,
          whoopDistance: w.distanceMeters,
          whoopElevation: w.altitudeGainMeters,
          zoneDurations:
            w.zoneZeroMilli != null
              ? {
                  zone0: w.zoneZeroMilli!,
                  zone1: w.zoneOneMilli!,
                  zone2: w.zoneTwoMilli!,
                  zone3: w.zoneThreeMilli!,
                  zone4: w.zoneFourMilli!,
                  zone5: w.zoneFiveMilli!,
                }
              : null,
        };
      });

    // Strip internal fields, merge, sort
    const allItems: FeedItem[] = [
      ...stravaItems.map(({ _stravaStart, ...rest }) => rest),
      ...standaloneWhoop,
    ].sort(
      (a, b) =>
        new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
    );

    const total = allItems.length;
    const paginated = allItems.slice((page - 1) * limit, page * limit);
    const mergedCount = stravaItems.filter((s) => s.sources.length > 1).length;

    return res.json({
      activities: paginated,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      counts: {
        strava: stravaTotal,
        whoop: whoopTotal,
        merged: mergedCount,
      },
    });
  } catch (err) {
    console.error("Error fetching unified feed", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

/**
 * GET /api/activities/stats
 * Returns aggregated training stats: this week, this month, this year, all-time.
 * NOTE: Must be defined before /:id to avoid being caught by the wildcard.
 */
router.get("/stats", async (req: Request, res: Response) => {
  const userId = req.session.userId!;

  try {
    const now = new Date();

    // Start of current week (Monday)
    const weekStart = new Date(now);
    const day = weekStart.getDay();
    const diff = day === 0 ? 6 : day - 1; // Mon=0 offset
    weekStart.setDate(weekStart.getDate() - diff);
    weekStart.setHours(0, 0, 0, 0);

    // Start of current month
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    // Start of current year
    const yearStart = new Date(now.getFullYear(), 0, 1);

    // 4 weeks ago for weekly trend
    const fourWeeksAgo = new Date(now);
    fourWeeksAgo.setDate(fourWeeksAgo.getDate() - 28);
    fourWeeksAgo.setHours(0, 0, 0, 0);

    const baseWhere = { userId };

    // Fetch all activities from the last 4 weeks for trend + current stats
    // and also get all-time aggregates
    const [recentActivities, allTimeAgg, totalRides] = await Promise.all([
      prisma.stravaActivity.findMany({
        where: { ...baseWhere, startDate: { gte: fourWeeksAgo } },
        select: {
          distance: true,
          movingTime: true,
          totalElevationGain: true,
          averageWatts: true,
          weightedAverageWatts: true,
          kilojoules: true,
          averageHeartrate: true,
          sufferScore: true,
          startDate: true,
        },
        orderBy: { startDate: "desc" },
      }),
      prisma.stravaActivity.aggregate({
        where: baseWhere,
        _sum: {
          distance: true,
          movingTime: true,
          totalElevationGain: true,
          kilojoules: true,
        },
        _avg: {
          averageWatts: true,
          averageHeartrate: true,
        },
        _max: {
          distance: true,
          averageWatts: true,
          weightedAverageWatts: true,
        },
      }),
      prisma.stravaActivity.count({ where: baseWhere }),
    ]);

    function aggregate(activities: typeof recentActivities) {
      const rides = activities.length;
      const distance = activities.reduce((s, a) => s + a.distance, 0);
      const time = activities.reduce((s, a) => s + a.movingTime, 0);
      const elevation = activities.reduce(
        (s, a) => s + a.totalElevationGain,
        0,
      );
      const energy = activities.reduce((s, a) => s + (a.kilojoules ?? 0), 0);

      const withPower = activities.filter((a) => a.averageWatts);
      const avgPower =
        withPower.length > 0
          ? withPower.reduce((s, a) => s + (a.averageWatts ?? 0), 0) /
            withPower.length
          : null;

      const withHr = activities.filter((a) => a.averageHeartrate);
      const avgHr =
        withHr.length > 0
          ? withHr.reduce((s, a) => s + (a.averageHeartrate ?? 0), 0) /
            withHr.length
          : null;

      return { rides, distance, time, elevation, energy, avgPower, avgHr };
    }

    const thisWeek = aggregate(
      recentActivities.filter((a) => a.startDate >= weekStart),
    );
    const thisMonth = aggregate(
      recentActivities.filter((a) => a.startDate >= monthStart),
    );

    // Weekly trend: last 4 complete-ish weeks
    const weeks: {
      weekStart: string;
      rides: number;
      distance: number;
      time: number;
      elevation: number;
    }[] = [];
    for (let i = 0; i < 4; i++) {
      const wStart = new Date(weekStart);
      wStart.setDate(wStart.getDate() - i * 7);
      const wEnd = new Date(wStart);
      wEnd.setDate(wEnd.getDate() + 7);

      const weekActivities = recentActivities.filter(
        (a) => a.startDate >= wStart && a.startDate < wEnd,
      );

      weeks.push({
        weekStart: wStart.toISOString(),
        rides: weekActivities.length,
        distance: weekActivities.reduce((s, a) => s + a.distance, 0),
        time: weekActivities.reduce((s, a) => s + a.movingTime, 0),
        elevation: weekActivities.reduce((s, a) => s + a.totalElevationGain, 0),
      });
    }

    return res.json({
      thisWeek,
      thisMonth,
      allTime: {
        rides: totalRides,
        distance: allTimeAgg._sum.distance ?? 0,
        time: allTimeAgg._sum.movingTime ?? 0,
        elevation: allTimeAgg._sum.totalElevationGain ?? 0,
        energy: allTimeAgg._sum.kilojoules ?? 0,
        avgPower: allTimeAgg._avg.averageWatts ?? null,
        avgHr: allTimeAgg._avg.averageHeartrate ?? null,
        longestRide: allTimeAgg._max.distance ?? 0,
        bestPower: allTimeAgg._max.averageWatts ?? null,
        bestNp: allTimeAgg._max.weightedAverageWatts ?? null,
      },
      weeklyTrend: weeks,
    });
  } catch (err) {
    console.error("Error fetching activity stats", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

/**
 * GET /api/activities/:id
 * Returns full detail for a single activity.
 * If a matching Whoop workout exists (within 30 min), includes it as `whoopData`.
 */
router.get("/:id", async (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const activityId = req.params.id as string;
  const MERGE_THRESHOLD_MS = 30 * 60 * 1000;

  try {
    const activity = await prisma.stravaActivity.findFirst({
      where: { id: activityId, userId },
    });

    if (!activity) {
      return res.status(404).json({ error: "Activity not found" });
    }

    // Look for a matching Whoop workout by time proximity
    const stravaStart = new Date(activity.startDate).getTime();
    const whoopActivities = await prisma.whoopActivity.findMany({
      where: { userId },
      select: {
        id: true,
        whoopId: true,
        sportName: true,
        startTime: true,
        endTime: true,
        scoreState: true,
        strain: true,
        averageHeartRate: true,
        maxHeartRate: true,
        kilojoules: true,
        percentRecorded: true,
        distanceMeters: true,
        altitudeGainMeters: true,
        zoneZeroMilli: true,
        zoneOneMilli: true,
        zoneTwoMilli: true,
        zoneThreeMilli: true,
        zoneFourMilli: true,
        zoneFiveMilli: true,
      },
    });

    let whoopMatch: (typeof whoopActivities)[number] | null = null;
    let bestDelta = Infinity;
    for (const w of whoopActivities) {
      const delta = Math.abs(new Date(w.startTime).getTime() - stravaStart);
      if (delta < MERGE_THRESHOLD_MS && delta < bestDelta) {
        bestDelta = delta;
        whoopMatch = w;
      }
    }

    const sources: ("strava" | "whoop")[] = ["strava"];
    if (whoopMatch) sources.push("whoop");

    const whoopData = whoopMatch
      ? {
          whoopId: whoopMatch.whoopId,
          sportName: whoopMatch.sportName,
          strain: whoopMatch.strain,
          scoreState: whoopMatch.scoreState,
          averageHeartRate: whoopMatch.averageHeartRate,
          maxHeartRate: whoopMatch.maxHeartRate,
          kilojoules: whoopMatch.kilojoules,
          percentRecorded: whoopMatch.percentRecorded,
          distanceMeters: whoopMatch.distanceMeters,
          altitudeGainMeters: whoopMatch.altitudeGainMeters,
          zoneDurations:
            whoopMatch.zoneZeroMilli != null
              ? {
                  zone0: whoopMatch.zoneZeroMilli!,
                  zone1: whoopMatch.zoneOneMilli!,
                  zone2: whoopMatch.zoneTwoMilli!,
                  zone3: whoopMatch.zoneThreeMilli!,
                  zone4: whoopMatch.zoneFourMilli!,
                  zone5: whoopMatch.zoneFiveMilli!,
                }
              : null,
        }
      : null;

    // Serialize BigInt fields to strings for JSON
    return res.json({
      activity: {
        ...activity,
        stravaId: activity.stravaId.toString(),
        uploadId: activity.uploadId?.toString() ?? null,
        athleteId: activity.athleteId.toString(),
        sources,
        whoopData,
      },
    });
  } catch (err) {
    console.error("Error fetching activity", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

export default router;
