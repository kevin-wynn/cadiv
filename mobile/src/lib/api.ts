import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// ── Server URL & credential management ──
const SERVER_URL_KEY = "cadiv_server_url";
const TOKEN_KEY = "cadiv_auth_token";
const USERNAME_KEY = "cadiv_username";
const PASSWORD_KEY = "cadiv_password";

function getDevFallback(): string {
  const debuggerHost = Constants.expoGoConfig?.debuggerHost;
  if (debuggerHost) {
    const host = debuggerHost.split(":")[0];
    return `http://${host}:4000`;
  }
  return "http://localhost:4000";
}

let _cachedServerUrl: string | null = null;

export function getServerUrl(): string | null {
  if (_cachedServerUrl) return _cachedServerUrl;
  if (isSecureStoreAvailable()) {
    const stored = SecureStore.getItem(SERVER_URL_KEY);
    if (stored) {
      _cachedServerUrl = stored;
      return stored;
    }
  }
  // In dev mode, fall back to Metro host so existing dev workflow works
  if (__DEV__) return getDevFallback();
  return null;
}

export function setServerUrl(url: string): void {
  // Normalise: strip trailing slash
  const normalised = url.replace(/\/+$/, "");
  _cachedServerUrl = normalised;
  if (isSecureStoreAvailable()) {
    SecureStore.setItem(SERVER_URL_KEY, normalised);
  }
}

export function clearServerUrl(): void {
  _cachedServerUrl = null;
  _cachedUsername = null;
  _cachedPassword = null;
  if (isSecureStoreAvailable()) {
    SecureStore.setItem(SERVER_URL_KEY, "");
    SecureStore.setItem(USERNAME_KEY, "");
    SecureStore.setItem(PASSWORD_KEY, "");
  }
}

export function hasServerUrl(): boolean {
  return !!getServerUrl();
}

// ── Credential helpers ──
let _cachedUsername: string | null = null;
let _cachedPassword: string | null = null;

export function setCredentials(username: string, password: string): void {
  _cachedUsername = username;
  _cachedPassword = password;
  if (isSecureStoreAvailable()) {
    SecureStore.setItem(USERNAME_KEY, username);
    SecureStore.setItem(PASSWORD_KEY, password);
  }
}

export function getCredentials(): {
  username: string;
  password: string;
} | null {
  if (_cachedUsername && _cachedPassword) {
    return { username: _cachedUsername, password: _cachedPassword };
  }
  if (isSecureStoreAvailable()) {
    const u = SecureStore.getItem(USERNAME_KEY);
    const p = SecureStore.getItem(PASSWORD_KEY);
    if (u && p) {
      _cachedUsername = u;
      _cachedPassword = p;
      return { username: u, password: p };
    }
  }
  return null;
}

export function hasCredentials(): boolean {
  return !!getCredentials();
}

export function getApiBase(): string {
  return getServerUrl() ?? getDevFallback();
}

export interface ServerConfig {
  server: string;
  version: string;
  auth: {
    strava: boolean;
    stravaClientId: string;
    whoop: boolean;
  };
}

export async function fetchServerConfig(
  baseUrl: string,
): Promise<ServerConfig> {
  const url = baseUrl.replace(/\/+$/, "");
  const res = await fetch(`${url}/api/config`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Server returned ${res.status}`);
  const data = await res.json();
  if (data.server !== "cadiv") throw new Error("Not a Cadiv server");
  return data as ServerConfig;
}

// SecureStore native bindings may not exist in Expo Go.
// Fall back to in-memory storage for dev; real builds use the native module.
let _memToken: string | null = null;
let _secureStoreAvailable: boolean | null = null;

function isSecureStoreAvailable(): boolean {
  if (_secureStoreAvailable !== null) return _secureStoreAvailable;
  try {
    SecureStore.getItem(TOKEN_KEY);
    _secureStoreAvailable = true;
  } catch {
    _secureStoreAvailable = false;
  }
  return _secureStoreAvailable;
}

export function getToken(): string | null {
  if (isSecureStoreAvailable()) {
    const val = SecureStore.getItem(TOKEN_KEY);
    return val || null;
  }
  return _memToken;
}

export function setToken(token: string): void {
  _memToken = token;
  if (isSecureStoreAvailable()) {
    SecureStore.setItem(TOKEN_KEY, token);
  }
}

export function clearToken(): void {
  _memToken = null;
  if (isSecureStoreAvailable()) {
    SecureStore.setItem(TOKEN_KEY, "");
  }
}

function getDeviceId(): string {
  // expo-constants installationId is stable per-install on each device
  return Constants.installationId ?? "unknown";
}

function getDeviceName(): string {
  const name = Constants.deviceName;
  if (name) return name;
  return Platform.OS === "ios" ? "iPhone" : "Android device";
}

function authHeaders(): Record<string, string> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
    // Device tracking headers for mobile device registry
    headers["X-Cadiv-Device-Id"] = getDeviceId();
    headers["X-Cadiv-Device-Name"] = getDeviceName();
    headers["X-Cadiv-Device-Platform"] = Platform.OS;
    headers["X-Cadiv-Device-Model"] =
      Constants.platform?.ios?.model ??
      Constants.platform?.android?.model ??
      Platform.OS;
    headers["X-Cadiv-App-Version"] = Constants.expoConfig?.version ?? "0.1.0";
  }
  return headers;
}

export async function apiFetch<T>(path: string): Promise<T> {
  const headers = authHeaders();
  const res = await fetch(`${getApiBase()}${path}`, { headers });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

export async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const headers = authHeaders();
  const res = await fetch(`${getApiBase()}${path}`, {
    method: "POST",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

export async function apiDelete<T>(path: string): Promise<T> {
  const headers = authHeaders();
  const res = await fetch(`${getApiBase()}${path}`, {
    method: "DELETE",
    headers,
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

export async function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  const headers = authHeaders();
  const res = await fetch(`${getApiBase()}${path}`, {
    method: "PATCH",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}
