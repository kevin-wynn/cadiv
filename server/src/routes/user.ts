import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/db.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();

router.use(requireAuth);

router.get("/settings", async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.session.userId },
      include: {
        auths: {
          select: {
            provider: true,
            providerId: true,
            createdAt: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    return res.json({ user });
  } catch (err) {
    console.error("Error fetching user settings", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

router.patch("/settings", async (req: Request, res: Response) => {
  const { email, username, firstName, lastName, bio } = req.body;

  try {
    // Check uniqueness if email or username changed
    if (email) {
      const existing = await prisma.user.findFirst({
        where: { email, id: { not: req.session.userId } },
      });
      if (existing) {
        return res.status(409).json({ error: "Email already in use" });
      }
    }

    if (username) {
      const existing = await prisma.user.findFirst({
        where: { username, id: { not: req.session.userId } },
      });
      if (existing) {
        return res.status(409).json({ error: "Username already taken" });
      }
    }

    const user = await prisma.user.update({
      where: { id: req.session.userId },
      data: {
        ...(email !== undefined && { email }),
        ...(username !== undefined && { username }),
        ...(firstName !== undefined && { firstName }),
        ...(lastName !== undefined && { lastName }),
        ...(bio !== undefined && { bio }),
      },
    });

    return res.json({ user });
  } catch (err) {
    console.error("Error updating user settings", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

// GET /api/user/preferences — get user preferences
router.get("/preferences", async (req: Request, res: Response) => {
  try {
    let prefs = await prisma.userPreferences.findUnique({
      where: { userId: req.session.userId },
    });
    if (!prefs) {
      // Create defaults
      prefs = await prisma.userPreferences.create({
        data: { userId: req.session.userId! },
      });
    }
    return res.json({ preferences: prefs });
  } catch (err) {
    console.error("Error fetching preferences", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

// PATCH /api/user/preferences — update user preferences
router.patch("/preferences", async (req: Request, res: Response) => {
  try {
    const allowed = [
      "units",
      "dateFormat",
      "darkMode",
      "profilePublic",
      "activitiesPublic",
      "showAge",
      "showWeight",
      "showInsightsInFeed",
      "emailNotifications",
      "coachingEnabled",
      "showCoachOnDash",
      "zipCode",
    ];

    const data: Record<string, any> = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        data[key] = req.body[key];
      }
    }

    const prefs = await prisma.userPreferences.upsert({
      where: { userId: req.session.userId },
      update: data,
      create: { userId: req.session.userId!, ...data },
    });

    return res.json({ preferences: prefs });
  } catch (err) {
    console.error("Error updating preferences", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

export default router;
