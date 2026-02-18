import { Router, type Request, type Response } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import {
  computeTrainingProfile,
  getActivityInsights,
} from "../services/insights.js";

const router = Router();

router.use(requireAuth);

/**
 * GET /api/insights
 * Returns the full training profile with insights, load curve, and metrics.
 */
router.get("/", async (req: Request, res: Response) => {
  const userId = req.session.userId!;

  try {
    const profile = await computeTrainingProfile(userId);

    return res.json(profile);
  } catch (err) {
    console.error("Error computing insights", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

/**
 * GET /api/insights/activity/:id
 * Returns per-activity training insights for a single ride.
 */
router.get("/activity/:id", async (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const activityId = req.params.id as string;

  try {
    const result = await getActivityInsights(userId, activityId);
    return res.json(result);
  } catch (err) {
    console.error("Error computing activity insights", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

export default router;
