import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";

function getApiBase(): string {
  if (!__DEV__) return "https://api.cadiv.cc";
  // Extract the host IP from the Metro dev server connection.
  // The phone is already talking to this IP for the JS bundle, so it's reachable.
  const debuggerHost = Constants.expoGoConfig?.debuggerHost;
  if (debuggerHost) {
    const host = debuggerHost.split(":")[0];
    return `http://${host}:4000`;
  }
  return "http://localhost:4000";
}

export const API_BASE = getApiBase();

const TOKEN_KEY = "cadiv_auth_token";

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
  const res = await fetch(`${API_BASE}${path}`, { headers });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

export async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const headers = authHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

export async function apiDelete<T>(path: string): Promise<T> {
  const headers = authHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    method: "DELETE",
    headers,
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

export async function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  const headers = authHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    method: "PATCH",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}
