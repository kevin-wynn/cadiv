import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/db.js";
import { requireAuth } from "../middleware/requireAuth.js";
import {
  notifyNewActivities,
  syncStravaForUser,
  syncWhoopForUser,
} from "../services/sync.js";

const router = Router();

router.use(requireAuth);

/**
 * GET /api/sync/status
 * Return last sync time per provider for the current user.
 */
router.get("/status", async (req: Request, res: Response) => {
  const userId = req.session.userId!;

  try {
    const cursors = await prisma.syncCursor.findMany({
      where: { userId },
      select: { provider: true, lastSyncAt: true, lastActivityAt: true },
    });

    const auths = await prisma.auth.findMany({
      where: { userId, provider: { in: ["strava", "whoop"] } },
      select: { provider: true },
    });

    const providers: Record<
      string,
      { connected: boolean; lastSyncAt: string | null; lastActivityAt: string | null }
    > = {};

    for (const auth of auths) {
      const cursor = cursors.find((c) => c.provider === auth.provider);
      providers[auth.provider] = {
        connected: true,
        lastSyncAt: cursor?.lastSyncAt?.toISOString() ?? null,
        lastActivityAt: cursor?.lastActivityAt?.toISOString() ?? null,
      };
    }

    return res.json({ providers });
  } catch (err) {
    console.error("Error fetching sync status", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

// Track in-flight manual syncs to prevent double-triggering
const activeSyncs = new Set<string>();

/**
 * POST /api/sync
 * Manually trigger a sync for the current user.
 * Optional body: { provider?: "strava" | "whoop" }
 * If no provider specified, syncs all connected providers.
 */
router.post("/", async (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const requestedProvider = req.body?.provider as string | undefined;

  if (activeSyncs.has(userId)) {
    return res.status(409).json({ error: "Sync already in progress" });
  }

  try {
    activeSyncs.add(userId);

    const auths = await prisma.auth.findMany({
      where: {
        userId,
        provider: { in: ["strava", "whoop"] },
        accessToken: { not: null },
      },
      select: { provider: true },
    });

    const connectedProviders = auths.map((a) => a.provider);

    if (connectedProviders.length === 0) {
      activeSyncs.delete(userId);
      return res.status(400).json({ error: "No providers connected" });
    }

    const results: Record<string, { newActivities: number; names: string[] }> = {};

    // Strava
    if (
      connectedProviders.includes("strava") &&
      (!requestedProvider || requestedProvider === "strava")
    ) {
      try {
        const names = await syncStravaForUser(userId);
        if (names.length > 0) {
          await notifyNewActivities(userId, "strava", names);
        }
        results.strava = { newActivities: names.length, names };
      } catch (err) {
        console.error(
          `[sync-route] Strava sync failed for user ${userId.slice(0, 8)}...:`,
          err instanceof Error ? err.message : err,
        );
        results.strava = { newActivities: 0, names: [] };
      }
    }

    // Whoop
    if (
      connectedProviders.includes("whoop") &&
      (!requestedProvider || requestedProvider === "whoop")
    ) {
      try {
        const names = await syncWhoopForUser(userId);
        if (names.length > 0) {
          await notifyNewActivities(userId, "whoop", names);
        }
        results.whoop = { newActivities: names.length, names };
      } catch (err) {
        console.error(
          `[sync-route] Whoop sync failed for user ${userId.slice(0, 8)}...:`,
          err instanceof Error ? err.message : err,
        );
        results.whoop = { newActivities: 0, names: [] };
      }
    }

    activeSyncs.delete(userId);

    const totalNew = Object.values(results).reduce(
      (sum, r) => sum + r.newActivities,
      0,
    );

    return res.json({ ok: true, totalNew, results });
  } catch (err) {
    activeSyncs.delete(userId);
    console.error("Error during manual sync", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

export default router;
