import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/db.js";
import { requireAuth } from "../middleware/requireAuth.js";
import {
  addGoal,
  checkReEngagement,
  createTrainingPlan,
  generateDailyBriefing,
  generateMotivation,
  generatePostRideFeedback,
  generateWeekSummary,
  getCoachDashboard,
  markMessageRead,
  markWorkoutSkipped,
  saveProfile,
  updateStreak,
} from "../services/coaching.js";

const router = Router();
router.use(requireAuth);

// GET /api/coaching — full coaching dashboard
router.get("/", async (req: Request, res: Response) => {
  try {
    const dashboard = await getCoachDashboard(req.session.userId!);
    res.json(dashboard);
  } catch (err) {
    console.error("Error fetching coaching dashboard:", err);
    res.status(500).json({ error: "Failed to load coaching data" });
  }
});

// POST /api/coaching/plan — generate a new training plan
router.post("/plan", async (req: Request, res: Response) => {
  try {
    const plan = await createTrainingPlan(req.session.userId!);
    res.json({ plan });
  } catch (err) {
    console.error("Error creating training plan:", err);
    res.status(500).json({ error: "Failed to create training plan" });
  }
});

// POST /api/coaching/briefing — generate daily briefing
router.post("/briefing", async (req: Request, res: Response) => {
  try {
    const message = await generateDailyBriefing(req.session.userId!);
    res.json({ message });
  } catch (err) {
    console.error("Error generating briefing:", err);
    res.status(500).json({ error: "Failed to generate briefing" });
  }
});

// POST /api/coaching/feedback/:activityId — post-ride feedback + streak update
router.post("/feedback/:activityId", async (req: Request, res: Response) => {
  try {
    // Update streak on every ride feedback (Nudge: commitment device)
    await updateStreak(req.session.userId!);
    const message = await generatePostRideFeedback(
      req.session.userId!,
      req.params.activityId as string,
    );
    res.json({ message });
  } catch (err) {
    console.error("Error generating feedback:", err);
    res.status(500).json({ error: "Failed to generate feedback" });
  }
});

// POST /api/coaching/motivation — kick in the ass (with cooldown)
router.post("/motivation", async (req: Request, res: Response) => {
  try {
    const result = await generateMotivation(req.session.userId!);
    if ("cooldown" in result) {
      return res.status(429).json(result);
    }
    res.json({ message: result });
  } catch (err) {
    console.error("Error generating motivation:", err);
    res.status(500).json({ error: "Failed to generate motivation" });
  }
});

// POST /api/coaching/profile — save coaching profile (onboarding + updates)
router.post("/profile", async (req: Request, res: Response) => {
  try {
    const profile = await saveProfile(req.session.userId!, req.body);
    res.json({ profile });
  } catch (err) {
    console.error("Error saving coaching profile:", err);
    res.status(500).json({ error: "Failed to save coaching profile" });
  }
});

// POST /api/coaching/goals — add a goal
router.post("/goals", async (req: Request, res: Response) => {
  try {
    const { type, title, target, unit, deadline } = req.body;
    if (!type || !title || !target || !unit) {
      return res
        .status(400)
        .json({ error: "Missing required fields: type, title, target, unit" });
    }
    const goal = await addGoal(
      req.session.userId!,
      type,
      title,
      target,
      unit,
      deadline,
    );
    res.json({ goal });
  } catch (err) {
    console.error("Error adding goal:", err);
    res.status(500).json({ error: "Failed to add goal" });
  }
});

// POST /api/coaching/workouts/:id/skip — mark a workout as skipped
router.post("/workouts/:id/skip", async (req: Request, res: Response) => {
  try {
    await markWorkoutSkipped(req.session.userId!, req.params.id as string);
    res.json({ ok: true });
  } catch (err) {
    console.error("Error skipping workout:", err);
    res.status(500).json({ error: "Failed to skip workout" });
  }
});

// POST /api/coaching/messages/:id/read — mark a message as read
router.post("/messages/:id/read", async (req: Request, res: Response) => {
  try {
    await markMessageRead(req.session.userId!, req.params.id as string);
    res.json({ ok: true });
  } catch (err) {
    console.error("Error marking message read:", err);
    res.status(500).json({ error: "Failed to mark message read" });
  }
});

// POST /api/coaching/week-summary — generate weekly summary (GROW + SFBC exception finding)
router.post("/week-summary", async (req: Request, res: Response) => {
  try {
    const message = await generateWeekSummary(req.session.userId!);
    if (!message) {
      return res.json({ message: null, note: "Already sent this week" });
    }
    res.json({ message });
  } catch (err) {
    console.error("Error generating week summary:", err);
    res.status(500).json({ error: "Failed to generate week summary" });
  }
});

// POST /api/coaching/re-engage — check re-engagement (MI + SDT + Stages of Change)
router.post("/re-engage", async (req: Request, res: Response) => {
  try {
    const message = await checkReEngagement(req.session.userId!);
    res.json({ message });
  } catch (err) {
    console.error("Error checking re-engagement:", err);
    res.status(500).json({ error: "Failed to check re-engagement" });
  }
});

// POST /api/coaching/streak — update streak from activity sync
router.post("/streak", async (req: Request, res: Response) => {
  try {
    await updateStreak(req.session.userId!);
    res.json({ ok: true });
  } catch (err) {
    console.error("Error updating streak:", err);
    res.status(500).json({ error: "Failed to update streak" });
  }
});

// DELETE /api/coaching/reset — reset coaching (delete profile, plans, messages, workouts)
router.delete("/reset", async (req: Request, res: Response) => {
  try {
    const userId = req.session.userId!;

    // Delete in order: workouts → plans, messages, goals, profile
    const plans = await prisma.coachingPlan.findMany({
      where: { userId },
      select: { id: true },
    });
    const planIds = plans.map((p) => p.id);
    if (planIds.length > 0) {
      await prisma.coachingWorkout.deleteMany({
        where: { planId: { in: planIds } },
      });
    }
    await prisma.coachingPlan.deleteMany({ where: { userId } });
    await prisma.coachMessage.deleteMany({ where: { userId } });
    await prisma.coachingGoal.deleteMany({ where: { userId } });
    await prisma.coachingProfile.deleteMany({ where: { userId } });

    res.json({ ok: true });
  } catch (err) {
    console.error("Error resetting coaching:", err);
    res.status(500).json({ error: "Failed to reset coaching" });
  }
});

// PATCH /api/coaching/profile — update specific coaching profile fields (e.g. personality)
router.patch("/profile", async (req: Request, res: Response) => {
  try {
    const profile = await saveProfile(req.session.userId!, req.body);
    res.json({ profile });
  } catch (err) {
    console.error("Error updating coaching profile:", err);
    res.status(500).json({ error: "Failed to update coaching profile" });
  }
});

export default router;
