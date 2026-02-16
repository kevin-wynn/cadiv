import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import {
  clearToken,
  fetchServerConfig,
  getApiBase,
  getToken,
  setToken,
} from "./api";

WebBrowser.maybeCompleteAuthSession();

// Build redirect URI the same way expo-auth-session would
const redirectUri = AuthSession.makeRedirectUri({
  scheme: "cadiv",
  path: "auth/callback",
});

/**
 * Login with username and password. Returns JWT on success.
 */
export async function loginWithCredentials(
  username: string,
  password: string,
): Promise<boolean> {
  const apiBase = getApiBase();

  try {
    const res = await fetch(`${apiBase}/api/auth/mobile/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || "Login failed");
    }

    const data = await res.json();
    if (data.token) {
      setToken(data.token);
      return true;
    }
    return false;
  } catch (err) {
    console.error("[auth] login error:", err);
    throw err;
  }
}

/**
 * Launch the Strava OAuth flow via the system browser to LINK Strava
 * to the already-authenticated user. Requires a valid JWT token.
 */
export async function linkStrava(): Promise<boolean> {
  const apiBase = getApiBase();
  const token = getToken();

  if (!token) {
    console.error("[auth] no token — must be logged in to link Strava");
    return false;
  }

  let stravaClientId: string;
  try {
    const config = await fetchServerConfig(apiBase);
    if (!config.auth.strava || !config.auth.stravaClientId) {
      console.error("[auth] server has no Strava auth configured");
      return false;
    }
    stravaClientId = config.auth.stravaClientId;
  } catch (err) {
    console.error("[auth] failed to fetch server config:", err);
    return false;
  }

  // Pass JWT as query param so the server can identify the user
  const serverRedirect = `${apiBase}/api/auth/mobile/strava/redirect`;
  const stravaRedirectUri = `${serverRedirect}?returnTo=${encodeURIComponent(redirectUri)}&jwt=${encodeURIComponent(token)}`;

  const params = new URLSearchParams({
    client_id: stravaClientId,
    redirect_uri: stravaRedirectUri,
    response_type: "code",
    approval_prompt: "auto",
    scope: "read,activity:read_all,profile:read_all",
  });
  const authUrl = `https://www.strava.com/oauth/authorize?${params.toString()}`;

  const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);

  if (result.type !== "success") {
    return false;
  }

  const resultUrl = (result as WebBrowser.WebBrowserRedirectResult).url;
  const linked = new URL(resultUrl).searchParams.get("linked");
  return linked === "strava";
}

export async function logout(): Promise<void> {
  clearToken();
}
