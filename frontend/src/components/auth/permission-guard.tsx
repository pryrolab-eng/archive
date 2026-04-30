"use client";

import { SystemPermission } from "@/lib/types";
import { useAuth } from "@/components/auth/auth-provider";

interface PermissionGuardProps {
  permissions: SystemPermission | SystemPermission[];
  mode?: "all" | "any";
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export function PermissionGuard({
  permissions,
  mode = "all",
  fallback = null,
  children,
}: PermissionGuardProps) {
  const { hasPermission, loading } = useAuth();

  if (loading) return null;

  const permArray = Array.isArray(permissions) ? permissions : [permissions];

  const allowed =
    mode === "any"
      ? permArray.some((p) => hasPermission(p))
      : permArray.every((p) => hasPermission(p));

  return allowed ? <>{children}</> : <>{fallback}</>;
}
