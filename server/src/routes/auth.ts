import bcrypt from "bcrypt";
import { Router, type Request, type Response } from "express";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { prisma } from "../lib/db.js";

const SALT_ROUNDS = 12;

const stateSecret =
  process.env.SESSION_SECRET ?? "dev-session-secret-change-me";

function signState(): string {
  const nonce = crypto.randomBytes(24).toString("hex");
  const sig = crypto
    .createHmac("sha256", stateSecret)
    .update(nonce)
    .digest("hex");
  return `${nonce}.${sig}`;
}

function verifyState(state: string): boolean {
  const dot = state.indexOf(".");
  if (dot === -1) return false;
  const nonce = state.slice(0, dot);
  const sig = state.slice(dot + 1);
  const expected = crypto
    .createHmac("sha256", stateSecret)
    .update(nonce)
    .digest("hex");
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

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

const appOrigin = process.env.APP_ORIGIN ?? "http://localhost:4321";
const stravaClientId = process.env.STRAVA_CLIENT_ID;
const stravaClientSecret = process.env.STRAVA_CLIENT_SECRET;
const stravaRedirectUri =
  process.env.STRAVA_REDIRECT_URI ?? `${appOrigin}/api/auth/strava/callback`;
const successRedirect =
  process.env.STRAVA_SUCCESS_REDIRECT ?? `${appOrigin}/app/dash`;
const failureRedirect =
  process.env.STRAVA_FAILURE_REDIRECT ?? `${appOrigin}/?auth=error`;

// ---------------------------------------------------------------------------
// Local auth: login only (user provisioned via env vars on startup)
// ---------------------------------------------------------------------------
router.post("/login", async (req: Request, res: Response) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res
      .status(400)
      .json({ error: "Username and password are required" });
  }

  try {
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user || !user.passwordHash) {
      return res.status(401).json({ error: "Invalid username or password" });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid username or password" });
    }

    req.session.userId = user.id;

    return res.json({
      ok: true,
      user: {
        id: user.id,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (err) {
    console.error("Login error", err);
    return res.status(500).json({ error: "Internal error" });
  }
});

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
  // User must be logged in before connecting Strava
  if (!req.session.userId) {
    return res.redirect(`${failureRedirect}&reason=not_logged_in`);
  }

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

  const state = signState();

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

  if (!state || !verifyState(state)) {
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

    // User must be logged in to link Strava
    if (!req.session.userId) {
      return res.redirect(`${failureRedirect}&reason=not_logged_in`);
    }

    const tokenData = (await response.json()) as StravaTokenResponse;
    const stravaId = String(tokenData.athlete.id);

    // Upsert auth record linked to the current authenticated user
    await prisma.auth.upsert({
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
        userId: req.session.userId,
        provider: "strava",
        providerId: stravaId,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt: tokenData.expires_at,
        scope: "read,activity:read_all,profile:read_all",
        tokenType: tokenData.token_type,
        athleteJson: JSON.parse(JSON.stringify(tokenData.athlete)),
      },
    });

    // Backfill user profile from Strava if fields are empty
    const user = await prisma.user.findUnique({
      where: { id: req.session.userId },
    });
    if (user) {
      const updates: Record<string, string> = {};
      if (!user.firstName && tokenData.athlete.firstname)
        updates.firstName = tokenData.athlete.firstname;
      if (!user.lastName && tokenData.athlete.lastname)
        updates.lastName = tokenData.athlete.lastname;
      if (!user.avatarUrl && tokenData.athlete.profile)
        updates.avatarUrl = tokenData.athlete.profile;

      if (Object.keys(updates).length > 0) {
        await prisma.user.update({ where: { id: user.id }, data: updates });
      }
    }

    return res.redirect(successRedirect);
  } catch (callbackError) {
    console.error("Unexpected Strava callback error", callbackError);
    return res.redirect(`${failureRedirect}&reason=callback_exception`);
  }
});

// ---------------------------------------------------------------------------
// Mobile auth: username/password login → JWT
// ---------------------------------------------------------------------------
const jwtSecret = process.env.SESSION_SECRET ?? "dev-session-secret-change-me";

router.post("/mobile/login", async (req: Request, res: Response) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res
      .status(400)
      .json({ error: "Username and password are required" });
  }

  try {
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user || !user.passwordHash) {
      return res.status(401).json({ error: "Invalid username or password" });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid username or password" });
    }

    const token = jwt.sign({ userId: user.id }, jwtSecret, {
      expiresIn: "30d",
    });

    return res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (err) {
    console.error("Mobile login error", err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// ---------------------------------------------------------------------------
// Mobile: link Strava to authenticated user (code exchange → upsert auth)
// ---------------------------------------------------------------------------
router.post("/mobile/callback", async (req: Request, res: Response) => {
  const { code } = req.body;

  if (!code || typeof code !== "string") {
    return res.status(400).json({ error: "Missing auth code" });
  }

  // Must be authenticated (JWT middleware populates session.userId)
  if (!req.session.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }

  if (!stravaClientId || !stravaClientSecret) {
    return res.status(500).json({ error: "Strava OAuth not configured" });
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
      console.error("Strava mobile token exchange failed", {
        status: response.status,
        body: errorBody,
      });
      return res.status(502).json({ error: "Strava token exchange failed" });
    }

    const tokenData = (await response.json()) as StravaTokenResponse;
    const stravaId = String(tokenData.athlete.id);

    await prisma.auth.upsert({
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
        userId: req.session.userId,
        provider: "strava",
        providerId: stravaId,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt: tokenData.expires_at,
        scope: "read,activity:read_all,profile:read_all",
        tokenType: tokenData.token_type,
        athleteJson: JSON.parse(JSON.stringify(tokenData.athlete)),
      },
    });

    // Backfill user profile from Strava if fields are empty
    const user = await prisma.user.findUnique({
      where: { id: req.session.userId },
    });
    if (user) {
      const updates: Record<string, string> = {};
      if (!user.firstName && tokenData.athlete.firstname)
        updates.firstName = tokenData.athlete.firstname;
      if (!user.lastName && tokenData.athlete.lastname)
        updates.lastName = tokenData.athlete.lastname;
      if (!user.avatarUrl && tokenData.athlete.profile)
        updates.avatarUrl = tokenData.athlete.profile;

      if (Object.keys(updates).length > 0) {
        await prisma.user.update({ where: { id: user.id }, data: updates });
      }
    }

    return res.json({ ok: true });
  } catch (err) {
    console.error("Mobile Strava callback error", err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

// ---------------------------------------------------------------------------
// Mobile: server-side Strava redirect flow (link-only, requires JWT)
// ---------------------------------------------------------------------------
router.get("/mobile/strava/redirect", async (req: Request, res: Response) => {
  const code = typeof req.query.code === "string" ? req.query.code : undefined;
  const returnTo =
    typeof req.query.returnTo === "string" ? req.query.returnTo : undefined;
  const jwtParam =
    typeof req.query.jwt === "string" ? req.query.jwt : undefined;
  const error =
    typeof req.query.error === "string" ? req.query.error : undefined;

  if (error || !code || !returnTo) {
    return res.status(400).send("OAuth failed: missing code or returnTo");
  }

  // Verify the JWT passed as a query param to identify the user
  if (!jwtParam) {
    return res.status(401).send("Authentication required");
  }

  let userId: string;
  try {
    const decoded = jwt.verify(jwtParam, jwtSecret) as { userId: string };
    userId = decoded.userId;
  } catch {
    return res.status(401).send("Invalid or expired token");
  }

  if (!stravaClientId || !stravaClientSecret) {
    return res.status(500).send("Strava not configured");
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
      console.error("Strava mobile token exchange failed", {
        status: response.status,
        body: errorBody,
      });
      return res.status(502).send("Strava token exchange failed");
    }

    const tokenData = (await response.json()) as StravaTokenResponse;
    const stravaId = String(tokenData.athlete.id);

    await prisma.auth.upsert({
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
        userId,
        provider: "strava",
        providerId: stravaId,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt: tokenData.expires_at,
        scope: "read,activity:read_all,profile:read_all",
        tokenType: tokenData.token_type,
        athleteJson: JSON.parse(JSON.stringify(tokenData.athlete)),
      },
    });

    // Backfill user profile from Strava if fields are empty
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user) {
      const updates: Record<string, string> = {};
      if (!user.firstName && tokenData.athlete.firstname)
        updates.firstName = tokenData.athlete.firstname;
      if (!user.lastName && tokenData.athlete.lastname)
        updates.lastName = tokenData.athlete.lastname;
      if (!user.avatarUrl && tokenData.athlete.profile)
        updates.avatarUrl = tokenData.athlete.profile;

      if (Object.keys(updates).length > 0) {
        await prisma.user.update({ where: { id: user.id }, data: updates });
      }
    }

    // Redirect back to the Expo app via deep link
    const deepLink = `${returnTo}?linked=strava`;
    return res.redirect(deepLink);
  } catch (err) {
    console.error("Mobile Strava redirect error", err);
    return res.status(500).send("Internal server error");
  }
});

// ---------------------------------------------------------------------------
// Whoop OAuth
// ---------------------------------------------------------------------------
const whoopClientId = process.env.WHOOP_CLIENT_ID;
const whoopClientSecret = process.env.WHOOP_CLIENT_SECRET;
const whoopRedirectUri =
  process.env.WHOOP_REDIRECT_URI ?? `${appOrigin}/api/auth/whoop/callback`;
const whoopSuccessRedirect =
  process.env.WHOOP_SUCCESS_REDIRECT ?? `${appOrigin}/app/dash`;
const whoopFailureRedirect =
  process.env.WHOOP_FAILURE_REDIRECT ?? `${appOrigin}/app/settings?whoop=error`;

const WHOOP_AUTH_URL = "https://api.prod.whoop.com/oauth/oauth2/auth";
const WHOOP_TOKEN_URL = "https://api.prod.whoop.com/oauth/oauth2/token";
const WHOOP_SCOPES =
  "offline read:recovery read:cycles read:workout read:sleep read:profile read:body_measurement";

router.get("/whoop", (req: Request, res: Response) => {
  if (!whoopClientId || !whoopClientSecret || !whoopRedirectUri) {
    return res.status(500).json({
      error: "Whoop OAuth is not configured",
      missing: [
        !whoopClientId ? "WHOOP_CLIENT_ID" : null,
        !whoopClientSecret ? "WHOOP_CLIENT_SECRET" : null,
        !whoopRedirectUri ? "WHOOP_REDIRECT_URI" : null,
      ].filter(Boolean),
    });
  }

  const state = signState();

  const authUrl = new URL(WHOOP_AUTH_URL);
  authUrl.searchParams.set("client_id", whoopClientId);
  authUrl.searchParams.set("redirect_uri", whoopRedirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", WHOOP_SCOPES);
  authUrl.searchParams.set("state", state);

  return res.redirect(authUrl.toString());
});

router.get("/whoop/callback", async (req: Request, res: Response) => {
  const code = typeof req.query.code === "string" ? req.query.code : undefined;
  const error =
    typeof req.query.error === "string" ? req.query.error : undefined;
  const state =
    typeof req.query.state === "string" ? req.query.state : undefined;

  if (error) {
    console.error("Whoop OAuth error param:", error);
    return res.redirect(
      `${whoopFailureRedirect}&reason=${encodeURIComponent(error)}`,
    );
  }

  if (!code) {
    console.error("Whoop OAuth callback missing code param");
    return res.redirect(`${whoopFailureRedirect}&reason=missing_code`);
  }

  if (!state || !verifyState(state)) {
    console.error("Whoop OAuth state verification failed");
    return res.redirect(`${whoopFailureRedirect}&reason=state_mismatch`);
  }

  if (!whoopClientId || !whoopClientSecret || !whoopRedirectUri) {
    console.error("Whoop OAuth missing server config");
    return res.redirect(`${whoopFailureRedirect}&reason=missing_config`);
  }

  try {
    // Exchange authorization code for tokens
    const response = await fetch(WHOOP_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: whoopClientId,
        client_secret: whoopClientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: whoopRedirectUri,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error("Whoop token exchange failed", {
        status: response.status,
        body: errorBody,
      });
      return res.redirect(
        `${whoopFailureRedirect}&reason=token_exchange_failed`,
      );
    }

    const tokenData = (await response.json()) as {
      access_token: string;
      expires_in: number;
      refresh_token: string;
      scope: string;
      token_type: string;
    };

    // Fetch Whoop user profile to get their user_id
    const profileRes = await fetch(
      "https://api.prod.whoop.com/developer/v1/user/profile/basic",
      { headers: { Authorization: `Bearer ${tokenData.access_token}` } },
    );

    if (!profileRes.ok) {
      const profileBody = await profileRes.text();
      console.error("Whoop profile fetch failed", {
        status: profileRes.status,
        body: profileBody,
      });
      return res.redirect(
        `${whoopFailureRedirect}&reason=profile_fetch_failed`,
      );
    }

    const profile = (await profileRes.json()) as {
      user_id: number;
      email: string;
      first_name: string;
      last_name: string;
    };

    const whoopProviderId = String(profile.user_id);
    const expiresAt = Math.floor(Date.now() / 1000) + tokenData.expires_in;

    // The user must already be logged in (Whoop is a secondary connection, not primary auth)
    if (!req.session.userId) {
      console.error(
        "Whoop OAuth callback: no session userId — user not logged in. Session ID:",
        req.sessionID,
        "Cookies present:",
        !!req.headers.cookie,
      );
      return res.redirect(`${whoopFailureRedirect}&reason=not_logged_in`);
    }

    // Upsert auth record linked to the current user
    await prisma.auth.upsert({
      where: {
        provider_providerId: { provider: "whoop", providerId: whoopProviderId },
      },
      update: {
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt,
        scope: tokenData.scope,
        tokenType: tokenData.token_type,
        athleteJson: JSON.parse(JSON.stringify(profile)),
      },
      create: {
        userId: req.session.userId,
        provider: "whoop",
        providerId: whoopProviderId,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt,
        scope: tokenData.scope,
        tokenType: tokenData.token_type,
        athleteJson: JSON.parse(JSON.stringify(profile)),
      },
    });

    return res.redirect(whoopSuccessRedirect);
  } catch (callbackError) {
    console.error("Unexpected Whoop callback error", callbackError);
    return res.redirect(`${whoopFailureRedirect}&reason=callback_exception`);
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
