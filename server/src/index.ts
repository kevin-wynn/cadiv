import connectPgSimple from "connect-pg-simple";
import "dotenv/config";
import express, { type Request, type Response } from "express";
import session from "express-session";
import { pool } from "./lib/db.js";
import { requireAuth } from "./middleware/requireAuth.js";
import activitiesRoutes from "./routes/activities.js";
import authRoutes from "./routes/auth.js";
import coachingRoutes from "./routes/coaching.js";
import importRoutes from "./routes/import.js";
import insightsRoutes from "./routes/insights.js";
import userRoutes from "./routes/user.js";
import weatherRoutes from "./routes/weather.js";

const PgSession = connectPgSimple(session);

const app = express();
const port = Number(process.env.PORT ?? 4000);
const appOrigin = process.env.APP_ORIGIN ?? "http://localhost:4321";
const sessionSecret =
  process.env.SESSION_SECRET ?? "dev-session-secret-change-me";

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
      secure: process.env.NODE_ENV === "production",
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  }),
);

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: "cadiv-server",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/import", importRoutes);
app.use("/api/activities", activitiesRoutes);
app.use("/api/insights", insightsRoutes);
app.use("/api/coaching", coachingRoutes);
app.use("/api/weather", weatherRoutes);

app.use("/api/app", requireAuth);

app.get("/api/app/dash", async (req: Request, res: Response) => {
  return res.json({
    message: "Welcome to your dashboard",
    userId: req.session.userId,
  });
});

app.listen(port, () => {
  console.log(`Cadiv server running on http://localhost:${port}`);
  console.log(`Expected frontend origin: ${appOrigin}`);
  console.log("Strava auth endpoints ready at /api/auth/strava");
});
