import { Router, type Request, type Response } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import {
  addFoodLog,
  deleteFoodLog,
  getDailySummary,
  getNutritionDashboard,
  getWeeklySummary,
  recalculateTargetFromActivity,
  saveNutritionGoal,
  updateFoodLog,
} from "../services/nutrition.js";
import { getProductByBarcode, searchFoods } from "../services/openfoodfacts.js";

const router = Router();
router.use(requireAuth);

// GET /api/nutrition — full nutrition dashboard
router.get("/", async (req: Request, res: Response) => {
  try {
    // Periodically recalculate calorie target based on actual training data
    try {
      await recalculateTargetFromActivity(req.session.userId!);
    } catch {
      /* non-critical */
    }

    const dashboard = await getNutritionDashboard(req.session.userId!);
    res.json(dashboard);
  } catch (err) {
    console.error("Error fetching nutrition dashboard:", err);
    res.status(500).json({ error: "Failed to load nutrition data" });
  }
});

// GET /api/nutrition/day/:date — daily summary for a specific date
router.get("/day/:date", async (req: Request, res: Response) => {
  try {
    const summary = await getDailySummary(
      req.session.userId!,
      req.params.date as string,
    );
    res.json(summary);
  } catch (err) {
    console.error("Error fetching daily summary:", err);
    res.status(500).json({ error: "Failed to load daily summary" });
  }
});

// GET /api/nutrition/week — weekly summary (optional ?date=YYYY-MM-DD)
router.get("/week", async (req: Request, res: Response) => {
  try {
    const summary = await getWeeklySummary(
      req.session.userId!,
      (req.query.date as string) || undefined,
    );
    res.json(summary);
  } catch (err) {
    console.error("Error fetching weekly summary:", err);
    res.status(500).json({ error: "Failed to load weekly summary" });
  }
});

// POST /api/nutrition/goal — save nutrition goal
router.post("/goal", async (req: Request, res: Response) => {
  try {
    const { goal } = req.body;
    if (!goal) {
      return res.status(400).json({ error: "Missing required field: goal" });
    }
    const saved = await saveNutritionGoal(req.session.userId!, req.body);
    res.json({ goal: saved });
  } catch (err) {
    console.error("Error saving nutrition goal:", err);
    res.status(500).json({ error: "Failed to save nutrition goal" });
  }
});

// POST /api/nutrition/log — add a food log entry
router.post("/log", async (req: Request, res: Response) => {
  try {
    const { date, meal, name, servingSize, servingUnit, calories } = req.body;
    if (
      !date ||
      !meal ||
      !name ||
      servingSize == null ||
      !servingUnit ||
      calories == null
    ) {
      return res.status(400).json({
        error:
          "Missing required fields: date, meal, name, servingSize, servingUnit, calories",
      });
    }
    const entry = await addFoodLog(req.session.userId!, req.body);
    res.json({ entry });
  } catch (err) {
    console.error("Error adding food log:", err);
    res.status(500).json({ error: "Failed to add food log" });
  }
});

// PATCH /api/nutrition/log/:id — update a food log entry
router.patch("/log/:id", async (req: Request, res: Response) => {
  try {
    const entry = await updateFoodLog(
      req.session.userId!,
      req.params.id as string,
      req.body,
    );
    if (!entry) {
      return res.status(404).json({ error: "Food log entry not found" });
    }
    res.json({ entry });
  } catch (err) {
    console.error("Error updating food log:", err);
    res.status(500).json({ error: "Failed to update food log" });
  }
});

// DELETE /api/nutrition/log/:id — delete a food log entry
router.delete("/log/:id", async (req: Request, res: Response) => {
  try {
    const ok = await deleteFoodLog(
      req.session.userId!,
      req.params.id as string,
    );
    if (!ok) {
      return res.status(404).json({ error: "Food log entry not found" });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("Error deleting food log:", err);
    res.status(500).json({ error: "Failed to delete food log" });
  }
});

// GET /api/nutrition/search?q=...&page=1 — search Open Food Facts
router.get("/search", async (req: Request, res: Response) => {
  try {
    const q = (req.query.q as string) || "";
    const page = parseInt((req.query.page as string) || "1", 10);
    if (!q.trim()) {
      return res.json({ foods: [], total: 0 });
    }
    const result = await searchFoods(q, page, 20);
    res.json(result);
  } catch (err) {
    console.error("Error searching foods:", err);
    res.status(500).json({ error: "Failed to search foods" });
  }
});

// GET /api/nutrition/barcode/:code — lookup by barcode
router.get("/barcode/:code", async (req: Request, res: Response) => {
  try {
    const product = await getProductByBarcode(req.params.code as string);
    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }
    res.json({ product });
  } catch (err) {
    console.error("Error looking up barcode:", err);
    res.status(500).json({ error: "Failed to lookup barcode" });
  }
});

export default router;
