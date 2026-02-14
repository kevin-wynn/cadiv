import { prisma } from "../lib/db.js";
import {
  fetchAllCyclingActivities,
  getValidAccessToken,
  mapActivityToDbRow,
} from "./strava.js";

/**
 * Run a Strava import job in the background.
 * This fetches all cycling activities and upserts them into strava_activities.
 */
export async function runStravaImport(jobId: string, userId: string) {
  try {
    // Mark job as running
    await prisma.importJob.update({
      where: { id: jobId },
      data: { status: "running", startedAt: new Date() },
    });

    // Get a valid token
    const accessToken = await getValidAccessToken(userId);

    // Fetch all cycling activities
    const activities = await fetchAllCyclingActivities(accessToken);

    // Update total count
    await prisma.importJob.update({
      where: { id: jobId },
      data: { totalCount: activities.length },
    });

    console.log(
      `[import-job:${jobId}] Found ${activities.length} cycling activities`,
    );

    let importedCount = 0;
    let failedCount = 0;

    // Process in batches of 50
    const BATCH_SIZE = 50;
    for (let i = 0; i < activities.length; i += BATCH_SIZE) {
      const batch = activities.slice(i, i + BATCH_SIZE);

      for (const activity of batch) {
        try {
          const data = mapActivityToDbRow(userId, activity);

          const { userId: _u, stravaId: _s, ...updateData } = data;

          await prisma.stravaActivity.upsert({
            where: {
              userId_stravaId: {
                userId,
                stravaId: data.stravaId,
              },
            },
            update: updateData,
            create: data,
          });

          importedCount++;
        } catch (err) {
          console.error(
            `[import-job:${jobId}] Failed to import activity ${activity.id}:`,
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
        `[import-job:${jobId}] Progress: ${importedCount}/${activities.length} imported, ${failedCount} failed`,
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

    console.log(`[import-job:${jobId}] Completed`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[import-job:${jobId}] Fatal error:`, err);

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
