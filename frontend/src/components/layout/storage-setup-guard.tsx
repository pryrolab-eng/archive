"use client";

import { usePathname } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import { useStorageStatus } from "@/hooks/use-storage-status";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { Database, Settings, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";

export function StorageSetupGuard({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const { data: storageStatus, isLoading: statusLoading } = useStorageStatus();
  const pathname = usePathname();

  // Only enforce for admins — non-admins can't fix it anyway
  const isAdminUser = isAdmin || user?.role === "ADMIN";

  // LOCAL is always considered configured (ephemeral but functional)
  const needsSetup =
    isAdminUser &&
    !authLoading &&
    !statusLoading &&
    storageStatus &&
    !storageStatus.configured &&
    storageStatus.provider !== "LOCAL";

  // Allow access to settings page so admin can fix it
  const isSettingsPage = pathname?.startsWith("/settings");

  if ((authLoading || statusLoading) && isAdminUser) {
    return <>{children}</>;
  }

  if (needsSetup && !isSettingsPage) {
    return (
      <AlertDialog open>
        <AlertDialogContent className="max-w-lg rounded border-zinc-200 p-0 shadow-xl">
          <div className="space-y-6 p-6">
            <AlertDialogHeader className="text-left">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <AlertDialogTitle className="text-xl text-zinc-900">
                    Storage setup required
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-sm text-zinc-500">
                    The current storage provider is not configured, so document uploads are blocked until an admin fixes it.
                  </AlertDialogDescription>
                </div>
              </div>
            </AlertDialogHeader>

            <div className="rounded border border-zinc-200 bg-zinc-50/80 p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-zinc-700">
                <Database className="h-4 w-4 text-zinc-400" />
                <span>
                  Current provider:{" "}
                  <span className="font-semibold text-zinc-900">
                    {storageStatus?.provider}
                  </span>
                </span>
              </div>
              <p className="mt-2 pl-6 text-sm text-zinc-500">
                {storageStatus?.message || "Storage credentials are missing or incomplete."}
              </p>
            </div>

            <div className="rounded border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Configure the provider credentials in System Settings, or switch to a storage option that is already available for this environment.
            </div>
          </div>

          <AlertDialogFooter className="border-t border-zinc-100 px-6 py-4">
            <Link
              href="/settings?tab=system"
              className={cn(
                buttonVariants(),
                "w-full gap-2 sm:w-auto"
              )}
            >
              <Settings className="h-4 w-4" />
              Open System Settings
            </Link>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }

  return <>{children}</>;
}
