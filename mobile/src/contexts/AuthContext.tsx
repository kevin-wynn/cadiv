import React, { createContext, useContext, useEffect, useState } from "react";
import { apiFetch, clearToken, getToken } from "../lib/api";
import {
  linkStrava as authLinkStrava,
  logout as authLogout,
  loginWithCredentials,
} from "../lib/auth";

interface User {
  id: string;
  email: string | null;
  username: string | null;
  firstName: string | null;
  lastName: string | null;
  avatarUrl: string | null;
}

interface AuthState {
  isLoading: boolean;
  isAuthenticated: boolean;
  user: User | null;
  providers: string[];
  login: (username: string, password: string) => Promise<boolean>;
  linkStrava: () => Promise<boolean>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  isLoading: true,
  isAuthenticated: false,
  user: null,
  providers: [],
  login: async () => false,
  linkStrava: async () => false,
  logout: async () => {},
  refresh: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [providers, setProviders] = useState<string[]>([]);

  async function checkAuth() {
    try {
      const token = getToken();
      if (!token) {
        setUser(null);
        setIsLoading(false);
        return;
      }

      const data = await apiFetch<{
        authenticated: boolean;
        user: User;
        providers?: string[];
      }>("/api/auth/me");

      if (data.authenticated) {
        setUser(data.user);
        setProviders(data.providers ?? []);
      } else {
        clearToken();
        setUser(null);
        setProviders([]);
      }
    } catch {
      clearToken();
      setUser(null);
      setProviders([]);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    checkAuth();
  }, []);

  async function login(username: string, password: string): Promise<boolean> {
    const success = await loginWithCredentials(username, password);
    if (success) {
      await checkAuth();
    }
    return success;
  }

  async function linkStrava(): Promise<boolean> {
    const success = await authLinkStrava();
    if (success) {
      await checkAuth();
    }
    return success;
  }

  async function logout(): Promise<void> {
    await authLogout();
    setUser(null);
    setProviders([]);
  }

  return (
    <AuthContext.Provider
      value={{
        isLoading,
        isAuthenticated: !!user,
        user,
        providers,
        login,
        linkStrava,
        logout,
        refresh: checkAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
