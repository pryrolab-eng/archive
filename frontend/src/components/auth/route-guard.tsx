"use client";

import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { AccessDeniedPage } from "@/components/auth/access-denied-page";
import { SystemPermission } from "@/lib/types";

interface RouteGuardProps {
  permission: SystemPermission | SystemPermission[];
  children: React.ReactNode;
}

export function RouteGuard({ permission, children }: RouteGuardProps) {
  const { hasPermission, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="animate-spin text-zinc-400" size={32} />
      </div>
    );
  }

  const permitted = Array.isArray(permission)
    ? permission.every((p) => hasPermission(p))
    : hasPermission(permission);

  if (!permitted) {
    return <AccessDeniedPage />;
  }

  return <>{children}</>;
}
