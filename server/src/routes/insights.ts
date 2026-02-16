import { Router, type Request, type Response } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import {
  computeTrainingProfile,
  getActivityInsights,
} from "../services/insights.js";
import {
  getDailySummary,
  getNutritionGoal,
  getWeeklySummary,
} from "../services/nutrition.js";

const router = Router();

router.use(requireAuth);

/**
 * GET /api/insights
 * Returns the full training profile with insights, load curve, and metrics.
 * Also includes nutrition snapshot if the user has a nutrition goal.
 */
router.get("/", async (req: Request, res: Response) => {
  const userId = req.session.userId!;

  try {
    const profile = await computeTrainingProfile(userId);

    // Attach nutrition snapshot for training page integration
    let nutritionSnapshot = null;
    try {
      const goal = await getNutritionGoal(userId);
      if (goal) {
        const todayStr = new Date().toISOString().slice(0, 10);
        const today = await getDailySummary(userId, todayStr);
        const week = await getWeeklySummary(userId);
        nutritionSnapshot = {
          goal: {
            dailyCalorieTarget: goal.dailyCalorieTarget,
            proteinGrams: goal.proteinGrams,
            carbGrams: goal.carbGrams,
            fatGrams: goal.fatGrams,
            goalType: goal.goal,
            computedTdee: goal.computedTdee,
            autoCalories: goal.autoCalories,
          },
          today: {
            calories: today.totals.calories,
            protein: today.totals.protein,
            carbs: today.totals.carbs,
            fat: today.totals.fat,
            caloriesBurned: today.caloriesBurned,
            netCalories: today.netCalories,
            goalDelta: today.goalDelta,
            mealsLogged: today.meals.length,
          },
          week: {
            avgCalories: week.avgCalories,
            avgProtein: week.avgProtein,
            totalCaloriesBurned: week.totalCaloriesBurned,
            totalCaloriesConsumed: week.totalCaloriesConsumed,
            netWeeklyCalories: week.netWeeklyCalories,
            daysLogged: week.daysLogged,
            compliancePct: week.compliancePct,
            goalAdherence: week.goalAdherence,
          },
        };
      }
    } catch {
      /* nutrition is optional */
    }

    return res.json({ ...profile, nutritionSnapshot });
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
