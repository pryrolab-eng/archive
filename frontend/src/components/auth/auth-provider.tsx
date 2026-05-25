"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { User, SystemPermission } from "@/lib/types";
import { api } from "@/lib/api";
import { getAuthToken, clearAuthToken, setAuthToken } from "@/lib/auth";
import { useRouter, usePathname } from "next/navigation";

interface AuthContextType {
  user: User | null;
  permissions: Set<SystemPermission>;
  hasPermission: (p: SystemPermission) => boolean;
  isAdmin: boolean;
  loading: boolean;
  refreshUser: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<Set<SystemPermission>>(
    new Set(),
  );
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  const refreshUser = async () => {
    let token = getAuthToken();
    if (!token) {
      try {
        const response = await api.post<{ accessToken: string }>(
          "/auth/refresh",
        );
        setAuthToken(response.data.accessToken);
        token = response.data.accessToken;
      } catch {
        setUser(null);
        setPermissions(new Set());
        setLoading(false);
        if (
          pathname !== "/login" &&
          pathname !== "/register" &&
          pathname !== "/forgot-password" &&
          pathname !== "/reset-password" &&
          !pathname.startsWith("/shared/")
        ) {
          router.replace("/login?reason=session-expired");
        }
        return;
      }
    }

    try {
      const [userRes, permsRes] = await Promise.all([
        api.get<User>("/auth/me"),
        api.get<SystemPermission[]>("/users/me/permissions"),
      ]);
      setUser(userRes.data);
      setPermissions(new Set(permsRes.data));
    } catch (error: any) {
      if (error.response?.status === 401 || error.response?.status === 403) {
        clearAuthToken();
        setUser(null);
        setPermissions(new Set());
        if (pathname !== "/login" && pathname !== "/register") {
          router.replace("/login");
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, [pathname]);

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch (err) {
      console.error("Logout API failed", err);
    } finally {
      clearAuthToken();
      setUser(null);
      setPermissions(new Set());
      router.replace("/login");
    }
  };

  const isAdmin = user?.role === "ADMIN";
  const hasPermission = (p: SystemPermission) => isAdmin || permissions.has(p);

  return (
    <AuthContext.Provider
      value={{
        user,
        permissions,
        hasPermission,
        isAdmin,
        loading,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
