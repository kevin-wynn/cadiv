import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/db.js";
import { requireAuth } from "../middleware/requireAuth.js";
import {
  getActivityWeather,
  getForecastReport,
  getUserLocation,
  getWeatherForActivities,
} from "../services/weather.js";

const router = Router();
router.use(requireAuth);

/**
 * GET /api/weather/activity/:id
 * Returns weather for a specific activity's date and location.
 */
router.get("/activity/:id", async (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const activityId = req.params.id as string;

  try {
    const activity = await prisma.stravaActivity.findFirst({
      where: { id: activityId, userId },
      select: { startLatlng: true, startDateLocal: true },
    });

    if (!activity) {
      return res.status(404).json({ error: "Activity not found" });
    }

    if (!activity.startLatlng || activity.startLatlng.length < 2) {
      return res.json({ weather: null });
    }

    const dateStr = activity.startDateLocal.toISOString().slice(0, 10);
    const report = await getActivityWeather(
      activity.startLatlng[0],
      activity.startLatlng[1],
      dateStr,
    );

    return res.json({ weather: report });
  } catch (err) {
    console.error("Error fetching activity weather:", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

/**
 * GET /api/weather/forecast
 * Returns 7-day forecast with ride-ability scoring.
 * Uses the user's most recent activity location.
 */
router.get("/forecast", async (req: Request, res: Response) => {
  const userId = req.session.userId!;

  try {
    const loc = await getUserLocation(userId);
    if (!loc) {
      return res.json({ forecast: null });
    }

    const report = await getForecastReport(loc.lat, loc.lng);
    return res.json({ forecast: report });
  } catch (err) {
    console.error("Error fetching weather forecast:", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

/**
 * POST /api/weather/batch
 * Returns weather for multiple activity IDs at once (for feed).
 * Body: { activityIds: string[] }
 */
router.post("/batch", async (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const { activityIds } = req.body as { activityIds: string[] };

  if (!activityIds || !Array.isArray(activityIds) || activityIds.length === 0) {
    return res.json({ weather: {} });
  }

  try {
    const activities = await prisma.stravaActivity.findMany({
      where: { id: { in: activityIds }, userId },
      select: { id: true, startLatlng: true, startDateLocal: true },
    });

    const weather = await getWeatherForActivities(activities);
    return res.json({ weather });
  } catch (err) {
    console.error("Error fetching batch weather:", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

export default router;
