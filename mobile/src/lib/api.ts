import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";

// ── Server URL management ──
const SERVER_URL_KEY = "cadiv_server_url";
const TOKEN_KEY = "cadiv_auth_token";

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
  if (isSecureStoreAvailable()) {
    SecureStore.setItem(SERVER_URL_KEY, "");
  }
}

export function hasServerUrl(): boolean {
  return !!getServerUrl();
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

function authHeaders(): Record<string, string> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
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
