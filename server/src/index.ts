import connectPgSimple from "connect-pg-simple";
import cors from "cors";
import "dotenv/config";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import session from "express-session";
import jwt from "jsonwebtoken";
import { pool, prisma } from "./lib/db.js";
import { requireAuth } from "./middleware/requireAuth.js";
import activitiesRoutes from "./routes/activities.js";
import authRoutes from "./routes/auth.js";
import coachingRoutes from "./routes/coaching.js";
import devicesRoutes from "./routes/devices.js";
import importRoutes from "./routes/import.js";
import insightsRoutes from "./routes/insights.js";
import notificationRoutes from "./routes/notifications.js";
import nutritionRoutes from "./routes/nutrition.js";
import syncRoutes from "./routes/sync.js";
import userRoutes from "./routes/user.js";
import weatherRoutes from "./routes/weather.js";
import { provisionUser } from "./services/provision.js";
import { startSyncScheduler } from "./services/sync.js";

const PgSession = connectPgSimple(session);

const app = express();
const port = Number(process.env.PORT ?? 4000);
const appOrigin = process.env.APP_ORIGIN ?? "http://localhost:4321";
const sessionSecret =
  process.env.SESSION_SECRET ?? "dev-session-secret-change-me";

app.use(cors());
app.use(express.json());
app.use(
  session({
    store: new PgSession({
      pool,
      tableName: "session",
      createTableIfMissing: false,
    }),
    name: "cadiv.sid",
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.COOKIE_SECURE === "true",
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  }),
);

// If a Bearer JWT is present and no session exists, populate session.userId
// so existing session-based routes work for mobile clients too.
// Also upsert the mobile device record when X-Cadiv-Device-Id header is present.
const jwtSecret = sessionSecret;
app.use((req: Request, _res: Response, next: NextFunction) => {
  if (req.session.userId) return next();
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) return next();
  try {
    const decoded = jwt.verify(authHeader.slice(7), jwtSecret) as {
      userId: string;
    };
    req.session.userId = decoded.userId;

    // Track mobile device (fire-and-forget, don't block request)
    const deviceId = req.headers["x-cadiv-device-id"] as string | undefined;
    if (deviceId) {
      const deviceName =
        (req.headers["x-cadiv-device-name"] as string) || "Unknown device";
      const platform =
        (req.headers["x-cadiv-device-platform"] as string) || "unknown";
      const model = req.headers["x-cadiv-device-model"] as string | undefined;
      const appVersion = req.headers["x-cadiv-app-version"] as
        | string
        | undefined;

      prisma.mobileDevice
        .upsert({
          where: { userId_deviceId: { userId: decoded.userId, deviceId } },
          create: {
            userId: decoded.userId,
            deviceId,
            name: deviceName,
            platform,
            model,
            appVersion,
          },
          update: {
            name: deviceName,
            platform,
            model,
            appVersion,
            lastSeenAt: new Date(),
          },
        })
        .catch(() => {
          /* non-critical — don't break the request */
        });
    }
  } catch {
    // invalid token — let downstream routes handle 401
  }
  next();
});

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: "cadiv-server",
  });
});

app.get("/api/config", (_req: Request, res: Response) => {
  res.json({
    server: "cadiv",
    version: "0.1.0",
    auth: {
      strava: !!process.env.STRAVA_CLIENT_ID,
      stravaClientId: process.env.STRAVA_CLIENT_ID ?? "",
      whoop: !!process.env.WHOOP_CLIENT_ID,
    },
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/import", importRoutes);
app.use("/api/activities", activitiesRoutes);
app.use("/api/insights", insightsRoutes);
app.use("/api/coaching", coachingRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/nutrition", nutritionRoutes);
app.use("/api/weather", weatherRoutes);
app.use("/api/devices", devicesRoutes);
app.use("/api/sync", syncRoutes);

app.use("/api/app", requireAuth);

app.get("/api/app/dash", async (req: Request, res: Response) => {
  return res.json({
    message: "Welcome to your dashboard",
    userId: req.session.userId,
  });
});

app.listen(port, "0.0.0.0", async () => {
  console.log(`Cadiv server running on http://0.0.0.0:${port}`);
  console.log(`Expected frontend origin: ${appOrigin}`);

  // Provision the admin user from env vars (CADIV_USERNAME / CADIV_PASSWORD)
  await provisionUser();

  // Start background sync (Strava + Whoop every 5 min)
  startSyncScheduler();
});
