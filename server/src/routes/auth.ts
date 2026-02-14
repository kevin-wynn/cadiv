import { Router, type Request, type Response } from "express";
import crypto from "node:crypto";
import { prisma } from "../lib/db.js";

interface StravaTokenResponse {
  token_type: string;
  expires_at: number;
  expires_in: number;
  refresh_token: string;
  access_token: string;
  athlete: {
    id: number;
    username: string | null;
    firstname: string | null;
    lastname: string | null;
    profile: string | null;
    city: string | null;
    state: string | null;
    country: string | null;
    sex: string | null;
  };
}

const router = Router();

const stravaClientId = process.env.STRAVA_CLIENT_ID;
const stravaClientSecret = process.env.STRAVA_CLIENT_SECRET;
const stravaRedirectUri = process.env.STRAVA_REDIRECT_URI;
const appOrigin = process.env.APP_ORIGIN ?? "http://localhost:4321";
const successRedirect =
  process.env.STRAVA_SUCCESS_REDIRECT ?? `${appOrigin}/app/dash`;
const failureRedirect =
  process.env.STRAVA_FAILURE_REDIRECT ?? `${appOrigin}/?auth=error`;

router.get("/me", async (req: Request, res: Response) => {
  if (!req.session.userId) {
    return res.status(401).json({ authenticated: false });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.session.userId },
      include: {
        auths: {
          select: { provider: true, providerId: true, athleteJson: true },
        },
        preferences: true,
      },
    });

    if (!user) {
      return res.status(401).json({ authenticated: false });
    }

    // Auto-create preferences if they don't exist
    let prefs = user.preferences;
    if (!prefs) {
      prefs = await prisma.userPreferences.create({
        data: { userId: user.id },
      });
    }

    return res.json({
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        avatarUrl: user.avatarUrl,
        bio: user.bio,
        createdAt: user.createdAt,
      },
      providers: user.auths.map((a) => a.provider),
      preferences: {
        units: prefs.units,
        dateFormat: prefs.dateFormat,
        profilePublic: prefs.profilePublic,
        activitiesPublic: prefs.activitiesPublic,
        showInsightsInFeed: prefs.showInsightsInFeed,
        emailNotifications: prefs.emailNotifications,
        coachingEnabled: prefs.coachingEnabled,
        showCoachOnDash: prefs.showCoachOnDash,
      },
    });
  } catch (err) {
    console.error("Error fetching user", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

router.post("/logout", (req: Request, res: Response) => {
  req.session.destroy((sessionError: Error | null) => {
    if (sessionError) {
      return res.status(500).json({ error: "Failed to log out" });
    }

    res.clearCookie("cadiv.sid");
    return res.json({ ok: true });
  });
});

router.get("/strava", (req: Request, res: Response) => {
  if (!stravaClientId || !stravaClientSecret || !stravaRedirectUri) {
    return res.status(500).json({
      error: "Strava OAuth is not configured",
      missing: [
        !stravaClientId ? "STRAVA_CLIENT_ID" : null,
        !stravaClientSecret ? "STRAVA_CLIENT_SECRET" : null,
        !stravaRedirectUri ? "STRAVA_REDIRECT_URI" : null,
      ].filter(Boolean),
    });
  }

  const state = crypto.randomBytes(24).toString("hex");
  req.session.oauthState = state;

  const authUrl = new URL("https://www.strava.com/oauth/authorize");
  authUrl.searchParams.set("client_id", stravaClientId);
  authUrl.searchParams.set("redirect_uri", stravaRedirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("approval_prompt", "auto");
  authUrl.searchParams.set("scope", "read,activity:read_all,profile:read_all");
  authUrl.searchParams.set("state", state);

  return res.redirect(authUrl.toString());
});

router.get("/strava/callback", async (req: Request, res: Response) => {
  const code = typeof req.query.code === "string" ? req.query.code : undefined;
  const error =
    typeof req.query.error === "string" ? req.query.error : undefined;
  const state =
    typeof req.query.state === "string" ? req.query.state : undefined;

  if (error) {
    return res.redirect(
      `${failureRedirect}&reason=${encodeURIComponent(error)}`,
    );
  }

  if (!code) {
    return res.redirect(`${failureRedirect}&reason=missing_code`);
  }

  if (!state || !req.session.oauthState || req.session.oauthState !== state) {
    return res.redirect(`${failureRedirect}&reason=state_mismatch`);
  }

  if (!stravaClientId || !stravaClientSecret || !stravaRedirectUri) {
    return res.redirect(`${failureRedirect}&reason=missing_config`);
  }

  try {
    const response = await fetch("https://www.strava.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: stravaClientId,
        client_secret: stravaClientSecret,
        code,
        grant_type: "authorization_code",
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error("Strava token exchange failed", {
        status: response.status,
        body: errorBody,
      });
      return res.redirect(`${failureRedirect}&reason=token_exchange_failed`);
    }

    const tokenData = (await response.json()) as StravaTokenResponse;
    const stravaId = String(tokenData.athlete.id);

    // Upsert auth record + user in a transaction
    const auth = await prisma.auth.upsert({
      where: {
        provider_providerId: { provider: "strava", providerId: stravaId },
      },
      update: {
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt: tokenData.expires_at,
        scope: "read,activity:read_all,profile:read_all",
        tokenType: tokenData.token_type,
        athleteJson: JSON.parse(JSON.stringify(tokenData.athlete)),
      },
      create: {
        provider: "strava",
        providerId: stravaId,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt: tokenData.expires_at,
        scope: "read,activity:read_all,profile:read_all",
        tokenType: tokenData.token_type,
        athleteJson: JSON.parse(JSON.stringify(tokenData.athlete)),
        user: {
          create: {
            username: tokenData.athlete.username,
            firstName: tokenData.athlete.firstname,
            lastName: tokenData.athlete.lastname,
            avatarUrl: tokenData.athlete.profile,
          },
        },
      },
      include: { user: true },
    });

    // Backfill user details if they were empty (returning user)
    const user = auth.user;
    const updates: Record<string, string> = {};
    if (!user.firstName && tokenData.athlete.firstname)
      updates.firstName = tokenData.athlete.firstname;
    if (!user.lastName && tokenData.athlete.lastname)
      updates.lastName = tokenData.athlete.lastname;
    if (!user.avatarUrl && tokenData.athlete.profile)
      updates.avatarUrl = tokenData.athlete.profile;
    if (!user.username && tokenData.athlete.username)
      updates.username = tokenData.athlete.username;

    if (Object.keys(updates).length > 0) {
      await prisma.user.update({ where: { id: user.id }, data: updates });
    }

    req.session.userId = user.id;
    delete req.session.oauthState;

    return res.redirect(successRedirect);
  } catch (callbackError) {
    console.error("Unexpected Strava callback error", callbackError);
    return res.redirect(`${failureRedirect}&reason=callback_exception`);
  }
});

router.get("/garmin", (_req: Request, res: Response) => {
  res.status(501).json({
    message:
      "Garmin direct OAuth is not generally available for consumer apps.",
    options: [
      "Apply for Garmin Health API partnership",
      "Import from linked providers",
      "Support GPX/FIT file upload in future",
    ],
  });
});

export default router;
