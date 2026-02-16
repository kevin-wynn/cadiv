import { prisma } from "../lib/db.js";
import {
  fetchCyclingActivitiesAfter,
  getValidAccessToken,
  mapActivityToDbRow,
} from "./strava.js";
import {
  fetchWhoopWorkoutsAfter,
  getWhoopAccessToken,
  mapWhoopWorkoutToDbRow,
} from "./whoop.js";

const SYNC_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
let syncTimer: ReturnType<typeof setInterval> | null = null;

/**
 * Sync new Strava activities for a single user.
 * Returns the number of new activities upserted.
 */
export async function syncStravaForUser(userId: string): Promise<string[]> {
  const accessToken = await getValidAccessToken(userId);

  // Get the sync cursor — determines "after" epoch
  const cursor = await prisma.syncCursor.findUnique({
    where: { userId_provider: { userId, provider: "strava" } },
  });

  // If no cursor exists, find the most recent activity we already have
  let afterEpoch: number;
  if (cursor?.lastActivityAt) {
    afterEpoch = Math.floor(cursor.lastActivityAt.getTime() / 1000);
  } else {
    const latest = await prisma.stravaActivity.findFirst({
      where: { userId },
      orderBy: { startDate: "desc" },
      select: { startDate: true },
    });
    afterEpoch = latest
      ? Math.floor(latest.startDate.getTime() / 1000)
      : Math.floor(Date.now() / 1000) - 86400; // fallback: last 24h
  }

  const activities = await fetchCyclingActivitiesAfter(accessToken, afterEpoch);
  if (activities.length === 0) {
    // Update cursor even if nothing new — so lastSyncAt advances
    await prisma.syncCursor.upsert({
      where: { userId_provider: { userId, provider: "strava" } },
      update: { lastSyncAt: new Date() },
      create: {
        userId,
        provider: "strava",
        lastSyncAt: new Date(),
        lastActivityAt: cursor?.lastActivityAt ?? null,
      },
    });
    return [];
  }

  const newNames: string[] = [];
  let latestDate: Date = cursor?.lastActivityAt ?? new Date(0);

  for (const activity of activities) {
    const data = mapActivityToDbRow(userId, activity);
    const { userId: _u, stravaId: _s, ...updateData } = data;

    const result = await prisma.stravaActivity.upsert({
      where: { userId_stravaId: { userId, stravaId: data.stravaId } },
      update: updateData,
      create: data,
    });

    // Track if this was truly new (createdAt ~= updatedAt means new row)
    const isNew =
      Math.abs(result.createdAt.getTime() - result.updatedAt.getTime()) < 2000;
    if (isNew) {
      newNames.push(activity.name);
    }

    const actDate = new Date(activity.start_date);
    if (actDate > latestDate) latestDate = actDate;
  }

  // Update cursor
  await prisma.syncCursor.upsert({
    where: { userId_provider: { userId, provider: "strava" } },
    update: { lastSyncAt: new Date(), lastActivityAt: latestDate },
    create: {
      userId,
      provider: "strava",
      lastSyncAt: new Date(),
      lastActivityAt: latestDate,
    },
  });

  return newNames;
}

/**
 * Sync new Whoop workouts for a single user.
 * Returns the number of new workouts upserted.
 */
export async function syncWhoopForUser(userId: string): Promise<string[]> {
  const accessToken = await getWhoopAccessToken(userId);

  const cursor = await prisma.syncCursor.findUnique({
    where: { userId_provider: { userId, provider: "whoop" } },
  });

  let afterIso: string;
  if (cursor?.lastActivityAt) {
    afterIso = cursor.lastActivityAt.toISOString();
  } else {
    const latest = await prisma.whoopActivity.findFirst({
      where: { userId },
      orderBy: { startTime: "desc" },
      select: { startTime: true },
    });
    afterIso = latest
      ? latest.startTime.toISOString()
      : new Date(Date.now() - 86400 * 1000).toISOString();
  }

  const workouts = await fetchWhoopWorkoutsAfter(accessToken, afterIso);
  if (workouts.length === 0) {
    await prisma.syncCursor.upsert({
      where: { userId_provider: { userId, provider: "whoop" } },
      update: { lastSyncAt: new Date() },
      create: {
        userId,
        provider: "whoop",
        lastSyncAt: new Date(),
        lastActivityAt: cursor?.lastActivityAt ?? null,
      },
    });
    return [];
  }

  const newNames: string[] = [];
  let latestDate: Date = cursor?.lastActivityAt ?? new Date(0);

  for (const workout of workouts) {
    const data = mapWhoopWorkoutToDbRow(userId, workout);
    const { userId: _u, whoopId: _w, ...updateData } = data;

    const result = await prisma.whoopActivity.upsert({
      where: { userId_whoopId: { userId, whoopId: data.whoopId } },
      update: updateData,
      create: data,
    });

    const isNew =
      Math.abs(result.createdAt.getTime() - result.updatedAt.getTime()) < 2000;
    if (isNew) {
      const label =
        workout.sport_name.charAt(0).toUpperCase() +
        workout.sport_name.slice(1);
      newNames.push(`${label} Workout`);
    }

    const wDate = new Date(workout.start);
    if (wDate > latestDate) latestDate = wDate;
  }

  await prisma.syncCursor.upsert({
    where: { userId_provider: { userId, provider: "whoop" } },
    update: { lastSyncAt: new Date(), lastActivityAt: latestDate },
    create: {
      userId,
      provider: "whoop",
      lastSyncAt: new Date(),
      lastActivityAt: latestDate,
    },
  });

  return newNames;
}

/**
 * Create a notification for newly synced activities.
 */
export async function notifyNewActivities(
  userId: string,
  provider: "strava" | "whoop",
  activityNames: string[],
) {
  if (activityNames.length === 0) return;

  const providerLabel = provider === "strava" ? "Strava" : "Whoop";
  const count = activityNames.length;
  const title =
    count === 1
      ? `New ${providerLabel} activity`
      : `${count} new ${providerLabel} activities`;

  const preview = activityNames.slice(0, 3).join(", ");
  const body = count <= 3 ? preview : `${preview} and ${count - 3} more`;

  await prisma.notification.create({
    data: {
      userId,
      type: "new_activities",
      title,
      body,
      meta: { provider, count, activityNames: activityNames.slice(0, 10) },
    },
  });
}

/**
 * Run a single sync cycle for all users with connected providers.
 */
export async function runSyncCycle() {
  const startTime = Date.now();
  console.log("[sync] Starting sync cycle...");

  try {
    // Find all users with at least one connected provider
    const auths = await prisma.auth.findMany({
      where: {
        provider: { in: ["strava", "whoop"] },
        accessToken: { not: null },
      },
      select: { userId: true, provider: true },
    });

    // Group by user
    const userProviders = new Map<string, Set<string>>();
    for (const auth of auths) {
      if (!userProviders.has(auth.userId)) {
        userProviders.set(auth.userId, new Set());
      }
      userProviders.get(auth.userId)!.add(auth.provider);
    }

    console.log(
      `[sync] Found ${userProviders.size} users with connected providers`,
    );

    for (const [userId, providers] of userProviders) {
      // Strava sync
      if (providers.has("strava")) {
        try {
          const newNames = await syncStravaForUser(userId);
          if (newNames.length > 0) {
            console.log(
              `[sync] User ${userId.slice(0, 8)}...: ${newNames.length} new Strava activities`,
            );
            await notifyNewActivities(userId, "strava", newNames);
          }
        } catch (err) {
          console.error(
            `[sync] Strava sync failed for user ${userId.slice(0, 8)}...:`,
            err instanceof Error ? err.message : err,
          );
        }
      }

      // Whoop sync
      if (providers.has("whoop")) {
        try {
          const newNames = await syncWhoopForUser(userId);
          if (newNames.length > 0) {
            console.log(
              `[sync] User ${userId.slice(0, 8)}...: ${newNames.length} new Whoop workouts`,
            );
            await notifyNewActivities(userId, "whoop", newNames);
          }
        } catch (err) {
          console.error(
            `[sync] Whoop sync failed for user ${userId.slice(0, 8)}...:`,
            err instanceof Error ? err.message : err,
          );
        }
      }
    }
  } catch (err) {
    console.error("[sync] Sync cycle error:", err);
  }

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`[sync] Sync cycle completed in ${elapsed}s`);
}

/**
 * Start the background sync scheduler (runs every 5 minutes).
 */
export function startSyncScheduler() {
  if (syncTimer) {
    console.warn("[sync] Scheduler already running");
    return;
  }

  console.log(
    `[sync] Background sync scheduler started (every ${SYNC_INTERVAL_MS / 1000}s)`,
  );

  // Run first cycle after a short delay (let server finish starting)
  setTimeout(() => {
    runSyncCycle().catch((err) =>
      console.error("[sync] Initial sync cycle error:", err),
    );
  }, 10_000);

  // Then repeat on interval
  syncTimer = setInterval(() => {
    runSyncCycle().catch((err) =>
      console.error("[sync] Scheduled sync cycle error:", err),
    );
  }, SYNC_INTERVAL_MS);
}

/**
 * Stop the background sync scheduler.
 */
export function stopSyncScheduler() {
  if (syncTimer) {
    clearInterval(syncTimer);
    syncTimer = null;
    console.log("[sync] Background sync scheduler stopped");
  }
}
