import { prisma } from "../lib/db.js";
import {
  fetchAllWhoopWorkouts,
  getWhoopAccessToken,
  mapWhoopWorkoutToDbRow,
} from "./whoop.js";

/**
 * Run a Whoop import job in the background.
 * Fetches all workouts and upserts them into whoop_activities.
 */
export async function runWhoopImport(jobId: string, userId: string) {
  try {
    // Mark job as running
    await prisma.importJob.update({
      where: { id: jobId },
      data: { status: "running", startedAt: new Date() },
    });

    // Get a valid token
    const accessToken = await getWhoopAccessToken(userId);

    // Fetch all workouts
    const workouts = await fetchAllWhoopWorkouts(accessToken);

    // Update total count
    await prisma.importJob.update({
      where: { id: jobId },
      data: { totalCount: workouts.length },
    });

    console.log(
      `[whoop-import:${jobId}] Found ${workouts.length} workouts`,
    );

    let importedCount = 0;
    let failedCount = 0;

    // Process in batches of 50
    const BATCH_SIZE = 50;
    for (let i = 0; i < workouts.length; i += BATCH_SIZE) {
      const batch = workouts.slice(i, i + BATCH_SIZE);

      for (const workout of batch) {
        try {
          const data = mapWhoopWorkoutToDbRow(userId, workout);

          const { userId: _u, whoopId: _w, ...updateData } = data;

          await prisma.whoopActivity.upsert({
            where: {
              userId_whoopId: {
                userId,
                whoopId: data.whoopId,
              },
            },
            update: updateData,
            create: data,
          });

          importedCount++;
        } catch (err) {
          console.error(
            `[whoop-import:${jobId}] Failed to import workout ${workout.id}:`,
            err,
          );
          failedCount++;
        }
      }

      // Update progress after each batch
      await prisma.importJob.update({
        where: { id: jobId },
        data: { importedCount, failedCount },
      });

      console.log(
        `[whoop-import:${jobId}] Progress: ${importedCount}/${workouts.length} imported, ${failedCount} failed`,
      );
    }

    // Mark as completed
    await prisma.importJob.update({
      where: { id: jobId },
      data: {
        status: "completed",
        importedCount,
        failedCount,
        completedAt: new Date(),
      },
    });

    console.log(`[whoop-import:${jobId}] Completed`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[whoop-import:${jobId}] Fatal error:`, err);

    await prisma.importJob.update({
      where: { id: jobId },
      data: {
        status: "failed",
        error: message,
        completedAt: new Date(),
      },
    });
  }
}
