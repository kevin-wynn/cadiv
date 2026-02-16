import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { clearToken, fetchServerConfig, getApiBase, setToken } from "./api";

WebBrowser.maybeCompleteAuthSession();

// Build redirect URI the same way expo-auth-session would
const redirectUri = AuthSession.makeRedirectUri({
  scheme: "cadiv",
  path: "auth/callback",
});

/**
 * Launch the Strava OAuth flow via the system browser.
 * Fetches the Strava client ID from the connected server's /api/config
 * so each self-hosted instance uses its own Strava app credentials.
 */
export async function loginWithStrava(): Promise<boolean> {
  const apiBase = getApiBase();

  // Fetch Strava client ID from the server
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

  // Server-side redirect flow:
  // 1. Open Strava auth with redirect_uri pointing to our server
  // 2. Strava redirects to server with code
  // 3. Server exchanges code, creates JWT, redirects to app via deep link
  const serverRedirect = `${apiBase}/api/auth/mobile/strava/redirect`;
  const stravaRedirectUri = `${serverRedirect}?returnTo=${encodeURIComponent(redirectUri)}`;

  const params = new URLSearchParams({
    client_id: stravaClientId,
    redirect_uri: stravaRedirectUri,
    response_type: "code",
    approval_prompt: "auto",
    scope: "read,activity:read_all,profile:read_all",
  });
  const authUrl = `https://www.strava.com/oauth/authorize?${params.toString()}`;

  console.log("[auth] serverRedirect:", serverRedirect);
  console.log("[auth] redirectUri (app):", redirectUri);
  console.log("[auth] opening:", authUrl);

  const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);

  console.log("[auth] browser result type:", result.type);

  if (result.type !== "success") {
    return false;
  }

  // Server already exchanged the code and redirected here with ?token=JWT
  const resultUrl = (result as WebBrowser.WebBrowserRedirectResult).url;
  console.log("[auth] result url:", resultUrl.slice(0, 80));

  const token = new URL(resultUrl).searchParams.get("token");
  if (!token) {
    console.error("[auth] no token in redirect URL");
    return false;
  }

  setToken(token);
  console.log("[auth] login success");
  return true;
}

export async function logout(): Promise<void> {
  clearToken();
}
