import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/db.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();

router.use(requireAuth);

/**
 * GET /api/notifications
 * Returns recent notifications for the current user (undismissed by default).
 * Query params: ?dismissed=true to include dismissed, ?limit=20
 */
router.get("/", async (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const includeDismissed = req.query.dismissed === "true";
  const limit = Math.min(
    50,
    Math.max(1, parseInt(req.query.limit as string) || 20),
  );

  try {
    const where: any = { userId };
    if (!includeDismissed) {
      where.dismissed = false;
    }

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
      prisma.notification.count({
        where: { userId, read: false, dismissed: false },
      }),
    ]);

    return res.json({ notifications, unreadCount });
  } catch (err) {
    console.error("Error fetching notifications", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

/**
 * POST /api/notifications/read
 * Mark all unread notifications as read.
 */
router.post("/read", async (req: Request, res: Response) => {
  const userId = req.session.userId!;

  try {
    await prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });

    return res.json({ ok: true });
  } catch (err) {
    console.error("Error marking notifications read", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

/**
 * POST /api/notifications/:id/dismiss
 * Dismiss a single notification.
 */
router.post("/:id/dismiss", async (req: Request, res: Response) => {
  const userId = req.session.userId!;
  const notificationId = req.params.id as string;

  try {
    const notification = await prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });

    if (!notification) {
      return res.status(404).json({ error: "Notification not found" });
    }

    await prisma.notification.update({
      where: { id: notificationId },
      data: { dismissed: true, read: true },
    });

    return res.json({ ok: true });
  } catch (err) {
    console.error("Error dismissing notification", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

/**
 * POST /api/notifications/dismiss-all
 * Dismiss all notifications for the current user.
 */
router.post("/dismiss-all", async (req: Request, res: Response) => {
  const userId = req.session.userId!;

  try {
    await prisma.notification.updateMany({
      where: { userId, dismissed: false },
      data: { dismissed: true, read: true },
    });

    return res.json({ ok: true });
  } catch (err) {
    console.error("Error dismissing all notifications", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

export default router;
