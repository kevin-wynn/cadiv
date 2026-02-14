import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/db.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { computeActivityBrief, estimateFtp } from "../services/insights.js";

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
      take: 30,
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
      const brief = computeActivityBrief(ctx, recentCtx, ftp);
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
 */
router.get("/:id", async (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const activityId = req.params.id as string;

  try {
    const activity = await prisma.stravaActivity.findFirst({
      where: { id: activityId, userId },
    });

    if (!activity) {
      return res.status(404).json({ error: "Activity not found" });
    }

    // Serialize BigInt fields to strings for JSON
    return res.json({
      activity: {
        ...activity,
        stravaId: activity.stravaId.toString(),
        uploadId: activity.uploadId?.toString() ?? null,
        athleteId: activity.athleteId.toString(),
      },
    });
  } catch (err) {
    console.error("Error fetching activity", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

export default router;
