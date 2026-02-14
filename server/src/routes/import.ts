import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/db.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { runStravaImport } from "../services/importJob.js";

const router = Router();

router.use(requireAuth);

/**
 * POST /api/import/strava
 * Trigger a Strava cycling activity import for the current user.
 */
router.post("/strava", async (req: Request, res: Response) => {
  const userId = req.session.userId!;

  try {
    // Check user has Strava connected
    const auth = await prisma.auth.findFirst({
      where: { userId, provider: "strava" },
    });

    if (!auth) {
      return res.status(400).json({ error: "No Strava account connected" });
    }

    // Check for an already-running import
    const running = await prisma.importJob.findFirst({
      where: {
        userId,
        provider: "strava",
        status: { in: ["pending", "running"] },
      },
    });

    if (running) {
      return res
        .status(409)
        .json({ error: "An import is already in progress", job: running });
    }

    // Create job record
    const job = await prisma.importJob.create({
      data: {
        userId,
        provider: "strava",
        status: "pending",
      },
    });

    // Fire and forget — run in background
    runStravaImport(job.id, userId).catch((err) => {
      console.error(
        `[import-route] Background import failed for job ${job.id}:`,
        err,
      );
    });

    return res.status(202).json({ job });
  } catch (err) {
    console.error("Error triggering Strava import", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

/**
 * GET /api/import/jobs
 * List import jobs for the current user (most recent first).
 */
router.get("/jobs", async (req: Request, res: Response) => {
  const userId = req.session.userId!;

  try {
    const jobs = await prisma.importJob.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    return res.json({ jobs });
  } catch (err) {
    console.error("Error fetching import jobs", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

/**
 * GET /api/import/jobs/:id
 * Get a single import job by ID.
 */
router.get("/jobs/:id", async (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const jobId = req.params.id as string;

  try {
    const job = await prisma.importJob.findFirst({
      where: { id: jobId, userId },
    });

    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }

    return res.json({ job });
  } catch (err) {
    console.error("Error fetching import job", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

/**
 * GET /api/import/strava/prompt
 * Check whether the user should be prompted to import Strava data.
 * Returns { shouldPrompt: true } if user has Strava connected but no import jobs.
 */
router.get("/strava/prompt", async (req: Request, res: Response) => {
  const userId = req.session.userId!;

  try {
    const auth = await prisma.auth.findFirst({
      where: { userId, provider: "strava" },
    });

    if (!auth) {
      return res.json({ shouldPrompt: false, reason: "no_strava" });
    }

    const existingJob = await prisma.importJob.findFirst({
      where: { userId, provider: "strava" },
    });

    if (existingJob) {
      return res.json({ shouldPrompt: false, reason: "already_imported" });
    }

    return res.json({ shouldPrompt: true });
  } catch (err) {
    console.error("Error checking import prompt", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

export default router;
