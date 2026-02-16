import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/db.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();

router.use(requireAuth);

// List all mobile devices for the current user
router.get("/", async (req: Request, res: Response) => {
  try {
    const devices = await prisma.mobileDevice.findMany({
      where: { userId: req.session.userId! },
      orderBy: { lastSeenAt: "desc" },
      select: {
        id: true,
        deviceId: true,
        name: true,
        platform: true,
        model: true,
        appVersion: true,
        lastSeenAt: true,
        createdAt: true,
      },
    });
    return res.json({ devices });
  } catch (err) {
    console.error("Error listing devices:", err);
    return res.status(500).json({ error: "Failed to list devices" });
  }
});

// Remove a mobile device
router.delete("/:id", async (req: Request, res: Response) => {
  try {
    const deviceId = req.params.id;
    if (!deviceId || typeof deviceId !== "string") {
      return res.status(400).json({ error: "Invalid device ID" });
    }
    const device = await prisma.mobileDevice.findFirst({
      where: { id: deviceId, userId: req.session.userId! },
    });
    if (!device) {
      return res.status(404).json({ error: "Device not found" });
    }
    await prisma.mobileDevice.delete({ where: { id: device.id } });
    return res.json({ ok: true });
  } catch (err) {
    console.error("Error removing device:", err);
    return res.status(500).json({ error: "Failed to remove device" });
  }
});

export default router;
