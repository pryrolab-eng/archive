"use client";

import React, { useState, useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/components/auth/auth-provider";
import { TwoFactorSetupModal } from "@/components/auth/two-factor-setup-modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import {
  Shield,
  Lock,
  Bell,
  User,
  History,
  ShieldAlert,
  Loader2,
  KeyRound,
  Camera,
  Check,
  X,
  Upload,
  Link2,
  Mail,
  AlertTriangle,
  ZoomIn,
  Building2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { useUpdateMe, useUpdateAvatar } from "@/hooks/use-users";
import { useChangePassword, useDisable2FA } from "@/hooks/use-auth-actions";
import { useSettings, useUpdateSettings } from "@/hooks/use-settings";
import { useMySessions, useRevokeMySession } from "@/hooks/use-sessions";
import { useDashboardSummary } from "@/hooks/use-dashboard-summary";
import { StorageHealthMonitor } from "@/components/dashboard/storage-health-monitor";
import { RolesSettings } from "@/components/settings/roles-settings";
import { DepartmentsSettings } from "@/components/settings/departments-settings";
import { NotificationsSettings } from "@/components/settings/notifications-settings";
import { useAuditLogs, useMyAuditLogs } from "@/hooks/use-audit";
import { ActivityItem } from "@/components/audit/activity-item";
import type { UserSession } from "@/lib/types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type SettingsTab =
  | "general"
  | "security"
  | "notifications"
  | "audit"
  | "system"
  | "roles"
  | "departments";

const SMTP_PASSWORD_MASK = "********";

const EMAIL_PROVIDER_PRESETS = {
  CUSTOM_SMTP: { label: "Custom SMTP", host: "", port: "587", secure: false },
  GMAIL: { label: "Gmail", host: "smtp.gmail.com", port: "587", secure: false },
  DOMAIN_SMTP: { label: "Domain SMTP", host: "", port: "587", secure: false },
  MAILJET_SMTP: {
    label: "Mailjet SMTP",
    host: "in-v3.mailjet.com",
    port: "587",
    secure: false,
  },
  SENDGRID_SMTP: {
    label: "SendGrid SMTP",
    host: "smtp.sendgrid.net",
    port: "587",
    secure: false,
  },
  AWS_SES_SMTP: { label: "AWS SES SMTP", host: "", port: "587", secure: false },
} as const;

type EmailProviderPreset = keyof typeof EMAIL_PROVIDER_PRESETS;

const AUDIT_ACTION_LABELS: Record<string, string> = {
  USER_LOGIN: "User Login",
  USER_LOGIN_FAILED: "Failed Login",
  USER_LOGOUT: "User Logout",
  PASSWORD_RESET_REQUESTED: "Password Reset Requested",
  PASSWORD_RESET_COMPLETED: "Password Reset Completed",
  PASSWORD_RESET_FAILED: "Password Reset Failed",
  EMAIL_SETTINGS_UPDATED: "Email Settings Updated",
  EMAIL_TEST_SENT: "Test Email Sent",
  EMAIL_TEST_FAILED: "Test Email Failed",
  SETTINGS_UPDATED: "System Settings Updated",
  DOCUMENT_SHARED: "Document Shared",
  DOCUMENT_UNSHARED: "Document Unshared",
  SESSION_CREATED: "Session Created",
  SESSION_REFRESHED: "Session Refreshed",
  SESSION_REVOKED: "Session Revoked",
  SESSION_EXPIRED: "Session Expired",
  REFRESH_TOKEN_REUSED: "Refresh Token Reuse Detected",
};

const AUDIT_ACTION_OPTIONS = [
  "USER_LOGIN_FAILED",
  "PASSWORD_RESET_REQUESTED",
  "PASSWORD_RESET_COMPLETED",
  "PASSWORD_RESET_FAILED",
  "EMAIL_SETTINGS_UPDATED",
  "EMAIL_TEST_SENT",
  "EMAIL_TEST_FAILED",
  "SETTINGS_UPDATED",
  "DOCUMENT_SHARED",
  "DOCUMENT_UNSHARED",
  "SESSION_CREATED",
  "SESSION_REFRESHED",
  "SESSION_REVOKED",
  "SESSION_EXPIRED",
  "REFRESH_TOKEN_REUSED",
];

const AUDIT_CATEGORY_OPTIONS = [
  "security",
  "auth",
  "settings",
  "email",
  "document",
  "access",
  "permission",
  "user",
  "system",
];

function auditActionLabel(action: string) {
  return (
    AUDIT_ACTION_LABELS[action] ??
    action
      .replace(/_/g, " ")
      .toLowerCase()
      .replace(/\b\w/g, (l) => l.toUpperCase())
  );
}

function auditSubtitle(log: any) {
  const details = log.details ?? {};
  if (Array.isArray(details.changedKeys) && details.changedKeys.length > 0) {
    return `Changed: ${details.changedKeys.join(", ")}`;
  }
  if (details.recipient && details.providerPreset) {
    return `${details.recipient} via ${String(details.providerPreset).replace(/_/g, " ")}`;
  }
  if (details.email && details.status) {
    return `${details.email} · ${details.status}`;
  }
  if (details.message) return details.message;
  return `Performed ${auditActionLabel(log.action).toLowerCase()}`;
}

function formatSessionDate(value: string) {
  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function ActiveSessionsCard({
  onCurrentRevoked,
}: {
  onCurrentRevoked: () => void;
}) {
  const { data: sessions = [], isLoading } = useMySessions();
  const revokeSession = useRevokeMySession();

  const handleRevoke = async (session: UserSession) => {
    const result = await revokeSession.mutateAsync(session.id);
    if (session.isCurrent || result.revokedCurrent) onCurrentRevoked();
  };

  return (
    <div className="space-y-4 pt-4">
      <h4 className="border-b border-zinc-100 pb-2 text-sm font-medium text-zinc-900">
        Active Sessions
      </h4>
      {isLoading ? (
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <Loader2 className="h-3 w-3 animate-spin" />
          Loading active sessions...
        </div>
      ) : sessions.length > 0 ? (
        <div className="space-y-3">
          {sessions.map((session) => (
            <div
              key={session.id}
              className="flex flex-col gap-3 border border-zinc-100 bg-zinc-50/50 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-zinc-900">
                    {session.deviceLabel}
                  </p>
                  {session.isCurrent && (
                    <Badge className="rounded bg-emerald-50 text-[10px] font-bold text-emerald-700 hover:bg-emerald-50">
                      Current
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-zinc-500">
                  Last active {formatSessionDate(session.lastUsedAt)}
                </p>
                <p className="text-xs text-zinc-400">
                  IP {session.lastIpAddress || session.ipAddress || "Unknown"} ·
                  Expires {formatSessionDate(session.expiresAt)}
                </p>
              </div>
              <Button
                variant="outline"
                className="self-start rounded border-zinc-200 text-xs text-red-600 hover:bg-red-50 hover:text-red-700 sm:self-auto"
                disabled={revokeSession.isPending}
                onClick={() => handleRevoke(session)}
              >
                {revokeSession.isPending && (
                  <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                )}
                Revoke
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-zinc-400">No active sessions found.</p>
      )}
    </div>
  );
}

export default function SettingsPage() {
  const { user, refreshUser, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
  const isAdmin = user?.role === "ADMIN";
  const [auditFilters, setAuditFilters] = useState({
    action: "",
    category: "",
    dateFrom: "",
    dateTo: "",
    userId: "",
  });

  // Auto-open system tab if ?tab=system is in the URL
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab") as SettingsTab | null;
    if (
      tab &&
      [
        "general",
        "security",
        "notifications",
        "audit",
        "system",
        "roles",
        "departments",
      ].includes(tab)
    ) {
      setActiveTab(tab);
    }
  }, []);
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [disableDialogOpen, setDisableDialogOpen] = useState(false);
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const disable2FAMutation = useDisable2FA();
  const globalAuditQuery = useAuditLogs(
    { ...auditFilters, limit: 100 },
    Boolean(isAdmin),
  );
  const myAuditQuery = useMyAuditLogs(!isAdmin);
  const auditLogs = isAdmin
    ? (globalAuditQuery.data ?? [])
    : (myAuditQuery.data ?? []);
  const loadingAudit = isAdmin
    ? globalAuditQuery.isLoading
    : myAuditQuery.isLoading;
  const [loading, setLoading] = useState(false);

  const handleDisable2FA = async () => {
    try {
      await disable2FAMutation.mutateAsync();
      await refreshUser();
      setDisableDialogOpen(false);
    } catch (err) {
      console.error("Failed to disable 2FA", err);
    }
  };

  if (!user) return null;

  const tabs: {
    key: SettingsTab;
    label: string;
    icon: any;
    adminOnly?: boolean;
  }[] = [
    { key: "general", label: "General", icon: User },
    { key: "security", label: "Security", icon: Shield },
    { key: "notifications", label: "Notifications", icon: Bell },
    { key: "audit", label: "Audit Log", icon: History },
    {
      key: "roles",
      label: "Roles & Permissions",
      icon: ShieldAlert,
      adminOnly: true,
    },
    {
      key: "departments",
      label: "Departments",
      icon: Building2,
      adminOnly: true,
    },
    { key: "system", label: "System", icon: Lock, adminOnly: true },
  ];

  return (
    <div className="max-w-7xl space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 sm:space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
          Settings
        </h1>
        <p className="text-sm text-zinc-500">
          Manage your account settings, security preferences and notifications.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-4 md:gap-8">
        {/* Navigation Sidebar */}
        <div className="md:space-y-1">
          <div className="-mx-1 overflow-x-auto pb-1 md:mx-0 md:overflow-visible md:pb-0">
            <div className="inline-flex min-w-max gap-1 md:flex md:min-w-0 md:flex-col">
              {tabs
                .filter((t) => !t.adminOnly || isAdmin)
                .map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={cn(
                      "flex items-center gap-2 whitespace-nowrap px-3 py-2 text-sm font-medium transition-colors md:w-full md:gap-3 md:whitespace-normal",
                      activeTab === tab.key
                        ? "bg-zinc-100 text-zinc-900"
                        : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-700",
                    )}
                  >
                    <tab.icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                ))}
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div className="space-y-6 md:col-span-3">
          {activeTab === "general" && <GeneralSettings />}

          {activeTab === "security" && (
            <>
              {/* 2FA Card */}
              <Card className="rounded border-zinc-200">
                <CardHeader>
                  <CardTitle className="text-xl font-semibold">
                    Two-Factor Authentication (2FA)
                  </CardTitle>
                  <CardDescription>
                    Add an extra layer of security to your account by requiring
                    more than just a password to log in.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex flex-col gap-4 border border-zinc-100 bg-zinc-50/50 p-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex items-start gap-4">
                      <div
                        className={cn(
                          "flex h-12 w-12 items-center justify-center rounded-full shrink-0",
                          user.twoFactorEnabled
                            ? "bg-green-100 text-green-700"
                            : "bg-amber-100 text-amber-700",
                        )}
                      >
                        {user.twoFactorEnabled ? (
                          <Shield className="h-6 w-6" />
                        ) : (
                          <ShieldAlert className="h-6 w-6" />
                        )}
                      </div>
                      <div>
                        <h3 className="font-medium text-zinc-900">
                          TOTP Authentication{" "}
                          {user.twoFactorEnabled ? "(Active)" : "(Inactive)"}
                        </h3>
                        <p className="text-sm text-zinc-500 max-w-sm">
                          {user.twoFactorEnabled
                            ? "Your account is protected with 2FA using an authenticator app."
                            : "Enable 2FA to protect your account from unauthorized access."}
                        </p>
                      </div>
                    </div>
                    <div className="self-start lg:self-auto">
                      {user.twoFactorEnabled ? (
                        <Button
                          variant="outline"
                          onClick={() => setDisableDialogOpen(true)}
                          className="rounded text-red-600 border-red-100 hover:bg-red-50 hover:text-red-700"
                        >
                          Disable
                        </Button>
                      ) : (
                        <Button
                          onClick={() => setSetupModalOpen(true)}
                          className="rounded bg-primary text-white hover:bg-[#0070d9]"
                        >
                          Set up 2FA
                        </Button>
                      )}
                    </div>
                  </div>

                  <ActiveSessionsCard onCurrentRevoked={logout} />
                </CardContent>
              </Card>

              {/* Password Management Card */}
              <Card className="rounded border-zinc-200">
                <CardHeader>
                  <CardTitle className="text-xl font-semibold">
                    Password Management
                  </CardTitle>
                  <CardDescription>
                    Ensure your account is using a strong, unique password.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-col gap-4 border border-zinc-100 bg-zinc-50/50 p-4 sm:flex-row sm:items-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 shrink-0">
                      <Lock className="h-6 w-6" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium text-zinc-900">Password</h3>
                      <p className="text-sm text-zinc-500">
                        Last changed: Unknown · Use a strong, unique password
                        with at least 8 characters.
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      className="self-start rounded gap-2 sm:self-auto"
                      onClick={() => setPasswordDialogOpen(true)}
                    >
                      <KeyRound className="h-4 w-4" />
                      Change Password
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Default Reset Password Card (admin only) */}
              {isAdmin && <DefaultResetPasswordCard />}
            </>
          )}

          {activeTab === "notifications" && <NotificationsSettings />}

          {activeTab === "audit" && (
            <Card className="rounded border-zinc-200">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl font-semibold">
                      Audit Log
                    </CardTitle>
                    <CardDescription>
                      {isAdmin
                        ? "Review system activity and security events."
                        : "Review your account activity and security events."}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-1.5 px-3 py-1 bg-zinc-50 border border-zinc-100 rounded">
                    <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-tight">
                      Live Stream
                    </span>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {isAdmin && (
                  <div className="mb-6 grid gap-3 border border-zinc-100 bg-zinc-50/50 p-4 sm:grid-cols-2 lg:grid-cols-5">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Action</Label>
                      <Select
                        value={auditFilters.action || "all"}
                        onValueChange={(value) =>
                          setAuditFilters((prev) => ({
                            ...prev,
                            action: value === "all" ? "" : value,
                          }))
                        }
                      >
                        <SelectTrigger className="h-9 rounded border-zinc-200 text-xs">
                          <SelectValue placeholder="All actions" />
                        </SelectTrigger>
                        <SelectContent className="rounded border-zinc-200">
                          <SelectItem value="all" className="text-xs">
                            All actions
                          </SelectItem>
                          {AUDIT_ACTION_OPTIONS.map((action) => (
                            <SelectItem
                              key={action}
                              value={action}
                              className="text-xs"
                            >
                              {auditActionLabel(action)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Category</Label>
                      <Select
                        value={auditFilters.category || "all"}
                        onValueChange={(value) =>
                          setAuditFilters((prev) => ({
                            ...prev,
                            category: value === "all" ? "" : value,
                          }))
                        }
                      >
                        <SelectTrigger className="h-9 rounded border-zinc-200 text-xs">
                          <SelectValue placeholder="All categories" />
                        </SelectTrigger>
                        <SelectContent className="rounded border-zinc-200">
                          <SelectItem value="all" className="text-xs">
                            All categories
                          </SelectItem>
                          {AUDIT_CATEGORY_OPTIONS.map((category) => (
                            <SelectItem
                              key={category}
                              value={category}
                              className="text-xs capitalize"
                            >
                              {category}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">From</Label>
                      <Input
                        type="date"
                        value={auditFilters.dateFrom}
                        onChange={(event) =>
                          setAuditFilters((prev) => ({
                            ...prev,
                            dateFrom: event.target.value,
                          }))
                        }
                        className="h-9 rounded border-zinc-200 text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">To</Label>
                      <Input
                        type="date"
                        value={auditFilters.dateTo}
                        onChange={(event) =>
                          setAuditFilters((prev) => ({
                            ...prev,
                            dateTo: event.target.value,
                          }))
                        }
                        className="h-9 rounded border-zinc-200 text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">User ID</Label>
                      <Input
                        value={auditFilters.userId}
                        onChange={(event) =>
                          setAuditFilters((prev) => ({
                            ...prev,
                            userId: event.target.value.trim(),
                          }))
                        }
                        placeholder="Any user"
                        className="h-9 rounded border-zinc-200 text-xs"
                      />
                    </div>
                  </div>
                )}
                <div className="flex flex-col gap-6 relative before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-px before:bg-zinc-100 min-h-[400px]">
                  {loadingAudit ? (
                    <div className="flex items-center gap-3 p-6 text-zinc-400 border border-dashed border-zinc-200">
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <p className="text-sm">Fetching your activity trail...</p>
                    </div>
                  ) : auditLogs.length > 0 ? (
                    auditLogs.map((log) => (
                      <ActivityItem
                        key={log.id}
                        action={log.action}
                        title={auditActionLabel(log.action)}
                        subtitle={auditSubtitle(log)}
                        time={log.createdAt}
                        user={log.user || "System"}
                      />
                    ))
                  ) : (
                    <div className="flex items-center gap-3 p-6 text-zinc-400 border border-dashed border-zinc-200">
                      <History className="h-5 w-5" />
                      <p className="text-sm">
                        No activity has been recorded for your account yet.
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === "roles" && isAdmin && <RolesSettings />}

          {activeTab === "departments" && isAdmin && <DepartmentsSettings />}

          {activeTab === "system" && isAdmin && <SystemSettings />}
        </div>
      </div>

      {/* Modals */}
      <TwoFactorSetupModal
        open={setupModalOpen}
        onOpenChange={setSetupModalOpen}
      />
      <PasswordChangeDialog
        open={passwordDialogOpen}
        onOpenChange={setPasswordDialogOpen}
      />

      <AlertDialog open={disableDialogOpen} onOpenChange={setDisableDialogOpen}>
        <AlertDialogContent className="rounded">
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              Disabling two-factor authentication will make your account
              significantly less secure. You will only need your password to log
              in.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDisable2FA}
              className="rounded bg-red-600 text-white hover:bg-red-700"
              disabled={disable2FAMutation.isPending}
            >
              {disable2FAMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Yes, disable it
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/* ─── General Settings (Profile) ─── */
function GeneralSettings() {
  const { user, refreshUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar ?? "");
  const [avatarMode, setAvatarMode] = useState<"upload" | "url">("upload");
  const [photoPreviewOpen, setPhotoPreviewOpen] = useState(false);
  const updateAvatarMutation = useUpdateAvatar();
  const updateProfileMutation = useUpdateMe();
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const emailChanged = email !== (user?.email ?? "");

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg("");
    try {
      const formData = new FormData();
      formData.append("avatar", file);
      const res = await updateAvatarMutation.mutateAsync(formData);
      setAvatarUrl(res.avatar);
      await refreshUser();
      setSuccessMsg("Avatar updated successfully.");
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || "Failed to upload avatar.");
    }
  };

  const handleSaveProfile = async () => {
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const payload: Record<string, string> = { name };

      if (avatarMode === "url" && avatarUrl !== (user?.avatar ?? "")) {
        payload.avatar = avatarUrl;
      }

      if (emailChanged) {
        payload.email = email;
      }

      await updateProfileMutation.mutateAsync(payload);
      await refreshUser();
      setSuccessMsg(
        emailChanged
          ? "Profile updated. Email change requires re-verification in a future update."
          : "Profile updated successfully.",
      );
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || "Failed to update profile.");
    }
  };

  if (!user) return null;

  const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
  const resolvedAvatar = user.avatar
    ? user.avatar.startsWith("http")
      ? user.avatar
      : `${apiBaseUrl}${user.avatar}`
    : null;

  return (
    <Card className="rounded border-zinc-200">
      <CardHeader>
        <CardTitle className="text-xl font-semibold">Profile</CardTitle>
        <CardDescription>
          Manage your personal information. This is how others see you in the
          archive.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-8">
        {/* Avatar Section */}
        <div className="space-y-4">
          <Label className="text-sm font-medium text-zinc-700">
            Profile Photo
          </Label>
          <div className="flex items-start gap-6">
            <div className="relative group">
              <button
                type="button"
                onClick={() => resolvedAvatar && setPhotoPreviewOpen(true)}
                className={cn(
                  "h-32 w-32 bg-zinc-100 border-2 border-zinc-200 flex items-center justify-center overflow-hidden shrink-0",
                  resolvedAvatar ? "cursor-zoom-in" : "cursor-default",
                )}
                title={resolvedAvatar ? "Click to view full size" : undefined}
              >
                {resolvedAvatar ? (
                  <img
                    src={resolvedAvatar}
                    alt={user.name ?? "Avatar"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-4xl font-semibold text-zinc-400 uppercase select-none rounded">
                    {(user.name ?? user.email).charAt(0)}
                  </span>
                )}
              </button>
              {resolvedAvatar && (
                <div className="absolute bottom-1 right-1 bg-black/50 p-1 rounded-sm opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                  <ZoomIn className="h-3.5 w-3.5 text-white" />
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                className="hidden"
                onChange={handleAvatarUpload}
              />
            </div>

            <div className="flex-1 space-y-3">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setAvatarMode("upload")}
                  className={cn(
                    "text-xs px-2.5 py-1 border transition-colors rounded",
                    avatarMode === "upload"
                      ? "bg-primary text-white border-primary"
                      : "text-zinc-500 border-zinc-200 hover:border-zinc-400",
                  )}
                >
                  <Upload className="h-3 w-3 inline mr-1" />
                  Upload
                </button>
                <button
                  onClick={() => setAvatarMode("url")}
                  className={cn(
                    "text-xs px-2.5 py-1 border transition-colors rounded",
                    avatarMode === "url"
                      ? "bg-primary text-white border-primary"
                      : "text-zinc-500 border-zinc-200 hover:border-zinc-400",
                  )}
                >
                  <Link2 className="h-3 w-3 inline mr-1" />
                  URL
                </button>
              </div>

              {avatarMode === "upload" ? (
                <div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded text-xs"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={updateAvatarMutation.isPending}
                  >
                    {updateAvatarMutation.isPending ? (
                      <>
                        <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                        Uploading…
                      </>
                    ) : (
                      "Choose File"
                    )}
                  </Button>
                  <p className="text-[11px] text-zinc-400 mt-1.5">
                    JPEG, PNG, GIF, or WebP · Max 5MB
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Input
                    placeholder="https://example.com/avatar.png"
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    className="rounded text-sm h-9"
                  />
                  <p className="text-[11px] text-zinc-400">
                    Direct link to an image file
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Name */}
        <div className="space-y-2">
          <Label
            htmlFor="settings-name"
            className="text-sm font-medium text-zinc-700"
          >
            Full Name
          </Label>
          <Input
            id="settings-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
            className="rounded max-w-md"
          />
        </div>

        {/* Email */}
        <div className="space-y-2">
          <Label
            htmlFor="settings-email"
            className="text-sm font-medium text-zinc-700"
          >
            <Mail className="h-3.5 w-3.5 inline mr-1.5" />
            Email Address
          </Label>
          <Input
            id="settings-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="rounded max-w-md"
          />
          {emailChanged && (
            <div className="flex items-center gap-1.5 text-amber-600 text-xs mt-1">
              <AlertTriangle className="h-3 w-3" />
              Changing your email will require re-verification.
            </div>
          )}
        </div>

        {/* Account Info */}
        <div className="grid max-w-md grid-cols-1 gap-4 border border-zinc-100 bg-zinc-50/50 p-4 sm:grid-cols-2">
          <div>
            <p className="text-[11px] text-zinc-400 uppercase tracking-wider font-medium">
              Role
            </p>
            <p className="text-sm font-medium text-zinc-900 mt-0.5">
              {user.role ?? "—"}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-400 uppercase tracking-wider font-medium">
              Status
            </p>
            <p className="text-sm font-medium text-zinc-900 mt-0.5">
              {user.status}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-400 uppercase tracking-wider font-medium">
              Member Since
            </p>
            <p className="text-sm font-medium text-zinc-900 mt-0.5">
              {new Date(user.createdAt).toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-400 uppercase tracking-wider font-medium">
              User ID
            </p>
            <p className="text-xs font-mono text-zinc-500 mt-0.5 truncate">
              {user.id}
            </p>
          </div>
        </div>

        {/* Feedback Messages */}
        {successMsg && (
          <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-100 px-3 py-2">
            <Check className="h-4 w-4" />
            {successMsg}
          </div>
        )}
        {errorMsg && (
          <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-100 px-3 py-2">
            <X className="h-4 w-4" />
            {errorMsg}
          </div>
        )}

        {/* Save */}
        <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
          <Button
            onClick={handleSaveProfile}
            disabled={updateProfileMutation.isPending}
            className="rounded bg-primary text-white hover:bg-[#0070d9] px-6"
          >
            {updateProfileMutation.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Save Changes
          </Button>
        </div>
      </CardContent>

      {/* Full-size photo preview lightbox */}
      <Dialog open={photoPreviewOpen} onOpenChange={setPhotoPreviewOpen}>
        <DialogContent className="sm:max-w-lg p-2 bg-black/95 border-zinc-800 rounded">
          <DialogHeader className="sr-only">
            <DialogTitle>Profile Photo Preview</DialogTitle>
            <DialogDescription>
              Full size view of your profile photo
            </DialogDescription>
          </DialogHeader>
          {resolvedAvatar && (
            <img
              src={resolvedAvatar}
              alt={user.name ?? "Avatar"}
              className="w-full h-auto max-h-[80vh] object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

/* ─── Password Change Dialog ─── */
function PasswordChangeDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const changePasswordMutation = useChangePassword();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const resetForm = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError("");
    setSuccess(false);
  };

  const handleClose = (v: boolean) => {
    if (!v) resetForm();
    onOpenChange(v);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("New password must be different from current password.");
      return;
    }

    setLoading(true);
    try {
      await changePasswordMutation.mutateAsync({
        currentPassword,
        newPassword,
      });
      setSuccess(true);
      setTimeout(() => handleClose(false), 1500);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to change password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="rounded sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5" />
            Change Password
          </DialogTitle>
          <DialogDescription>
            Enter your current password and choose a new one. Minimum 8
            characters.
          </DialogDescription>
        </DialogHeader>

        {success ? (
          <div className="flex items-center gap-2 text-green-700 bg-green-50 border border-green-100 px-3 py-4 my-4">
            <Check className="h-5 w-5" />
            <span className="font-medium">Password changed successfully!</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label htmlFor="current-password" className="text-sm">
                Current Password
              </Label>
              <PasswordInput
                id="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="new-password" className="text-sm">
                New Password
              </Label>
              <PasswordInput
                id="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                required
              />
              {newPassword.length > 0 && newPassword.length < 8 && (
                <p className="text-xs text-amber-600">
                  Password must be at least 8 characters
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm-password" className="text-sm">
                Confirm New Password
              </Label>
              <PasswordInput
                id="confirm-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                required
              />
              {confirmPassword.length > 0 &&
                newPassword !== confirmPassword && (
                  <p className="text-xs text-red-600">Passwords do not match</p>
                )}
            </div>

            {error && (
              <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-100 px-3 py-2">
                <X className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                className="rounded"
                onClick={() => handleClose(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  loading ||
                  !currentPassword ||
                  !newPassword ||
                  !confirmPassword
                }
                className="rounded bg-primary text-white hover:bg-[#0070d9]"
              >
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Update Password
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ─── Default Reset Password Card (Admin Only) ─── */
function DefaultResetPasswordCard() {
  const { data: settings = {}, isLoading } = useSettings();
  const updateSettingsMutation = useUpdateSettings();
  const [defaultResetPassword, setDefaultResetPassword] = useState("");
  const [validationError, setValidationError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (Object.keys(settings).length > 0) {
      if (settings.DEFAULT_RESET_PASSWORD !== undefined) {
        setDefaultResetPassword(settings.DEFAULT_RESET_PASSWORD.value ?? "");
      }
    }
  }, [settings]);

  const handleSave = async () => {
    setValidationError("");
    setSuccessMsg("");
    setErrorMsg("");

    if (defaultResetPassword.length < 8) {
      setValidationError("Password must be at least 8 characters.");
      return;
    }

    try {
      await updateSettingsMutation.mutateAsync({
        DEFAULT_RESET_PASSWORD: defaultResetPassword,
      });
      setSuccessMsg("Default reset password updated successfully.");
    } catch (err: any) {
      setErrorMsg(
        err.response?.data?.message ||
          "Failed to update default reset password.",
      );
    }
  };

  if (isLoading) {
    return (
      <Card className="rounded border-zinc-200">
        <CardContent className="p-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded border-zinc-200">
      <CardHeader>
        <CardTitle className="text-xl font-semibold">
          Default Reset Password
        </CardTitle>
        <CardDescription>
          The password applied when an admin resets a user's password from the
          Users page.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label
            htmlFor="default-reset-password"
            className="text-sm font-medium text-zinc-700"
          >
            Default Password
          </Label>
          <PasswordInput
            id="default-reset-password"
            value={defaultResetPassword}
            onChange={(e) => setDefaultResetPassword(e.target.value)}
            placeholder="Enter default reset password"
            className="max-w-md"
          />
          {defaultResetPassword.length > 0 &&
            defaultResetPassword.length < 8 && (
              <p className="text-xs text-amber-600">
                Password must be at least 8 characters
              </p>
            )}
          {validationError && (
            <p className="text-xs text-amber-600">{validationError}</p>
          )}
        </div>

        {successMsg && (
          <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-100 px-3 py-2">
            <Check className="h-4 w-4 shrink-0" />
            {successMsg}
          </div>
        )}
        {errorMsg && (
          <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-100 px-3 py-2">
            <X className="h-4 w-4 shrink-0" />
            {errorMsg}
          </div>
        )}

        <Button
          onClick={handleSave}
          disabled={updateSettingsMutation.isPending}
          className="rounded bg-primary text-white hover:bg-[#0070d9] px-6"
        >
          {updateSettingsMutation.isPending && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          )}
          Save
        </Button>
      </CardContent>
    </Card>
  );
}

/* ─── System Settings (Admin Only) ─── */
function SystemSettings() {
  const { data: settings = {}, isLoading } = useSettings();
  const queryClient = useQueryClient();
  const updateSettingsMutation = useUpdateSettings();
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [dropboxOauthPending, setDropboxOauthPending] = useState(false);
  const dropboxOauthHandledRef = useRef(false);

  const [storageProvider, setStorageProvider] = useState("LOCAL");
  const [maxUploadSize, setMaxUploadSize] = useState("50");
  const [localStorageLimitGB, setLocalStorageLimitGB] = useState("10");
  const [localStoragePath, setLocalStoragePath] = useState("");
  const [allowedMimeTypes, setAllowedMimeTypes] = useState("");
  const [gcsBucketName, setGcsBucketName] = useState("");
  const [gcsServiceAccountKey, setGcsServiceAccountKey] = useState("");
  const [s3BucketName, setS3BucketName] = useState("");
  const [s3Region, setS3Region] = useState("auto");
  const [s3AccessKeyId, setS3AccessKeyId] = useState("");
  const [s3SecretAccessKey, setS3SecretAccessKey] = useState("");
  const [s3Endpoint, setS3Endpoint] = useState("");
  const [dropboxClientId, setDropboxClientId] = useState("");
  const [dropboxClientSecret, setDropboxClientSecret] = useState("");
  const [dropboxRefreshToken, setDropboxRefreshToken] = useState("");
  const [dropboxAccessToken, setDropboxAccessToken] = useState("");
  const [dropboxFolderPath, setDropboxFolderPath] = useState("/ubumwe-archive");
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [emailProviderPreset, setEmailProviderPreset] =
    useState<EmailProviderPreset>("CUSTOM_SMTP");
  const [emailFromName, setEmailFromName] = useState("Ubumwe Archive");
  const [emailFromAddress, setEmailFromAddress] = useState("");
  const [emailReplyTo, setEmailReplyTo] = useState("");
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [smtpUsername, setSmtpUsername] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");
  const [testEmailTo, setTestEmailTo] = useState("");
  const [testEmailPending, setTestEmailPending] = useState(false);
  const dropboxOauthConfigured = Boolean(
    dropboxClientId.trim() &&
    dropboxClientSecret.trim() &&
    dropboxRefreshToken.trim(),
  );

  const clearDropboxOauthParams = useCallback(() => {
    const url = new URL(window.location.href);
    ["code", "state", "error", "error_description", "dropbox_oauth"].forEach(
      (key) => {
        url.searchParams.delete(key);
      },
    );
    window.history.replaceState({}, "", url.toString());
  }, []);

  const buildSettingsPayload = useCallback(() => {
    const mimeArray = allowedMimeTypes
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean);
    const payload: Record<string, any> = {
      STORAGE_PROVIDER: storageProvider,
      MAX_UPLOAD_SIZE_MB: maxUploadSize,
      LOCAL_STORAGE_LIMIT_GB: localStorageLimitGB,
      LOCAL_STORAGE_PATH: localStoragePath,
      ALLOWED_MIME_TYPES: mimeArray,
    };
    if (storageProvider === "GCS") {
      payload.GCS_BUCKET_NAME = gcsBucketName;
      payload.GCS_SERVICE_ACCOUNT_KEY = gcsServiceAccountKey;
    }
    if (storageProvider === "S3") {
      payload.S3_BUCKET_NAME = s3BucketName;
      payload.S3_REGION = s3Region;
      payload.S3_ACCESS_KEY_ID = s3AccessKeyId;
      payload.S3_SECRET_ACCESS_KEY = s3SecretAccessKey;
      payload.S3_ENDPOINT = s3Endpoint;
    }
    if (storageProvider === "DROPBOX") {
      payload.DROPBOX_CLIENT_ID = dropboxClientId;
      payload.DROPBOX_CLIENT_SECRET = dropboxClientSecret;
      payload.DROPBOX_REFRESH_TOKEN = dropboxRefreshToken;
      payload.DROPBOX_ACCESS_TOKEN = dropboxAccessToken;
      payload.DROPBOX_FOLDER_PATH = dropboxFolderPath;
    }
    payload.EMAIL_ENABLED = String(emailEnabled);
    payload.EMAIL_PROVIDER_PRESET = emailProviderPreset;
    payload.EMAIL_FROM_NAME = emailFromName;
    payload.EMAIL_FROM_ADDRESS = emailFromAddress;
    payload.EMAIL_REPLY_TO = emailReplyTo;
    payload.SMTP_HOST = smtpHost;
    payload.SMTP_PORT = smtpPort;
    payload.SMTP_SECURE = String(smtpSecure);
    payload.SMTP_USERNAME = smtpUsername;
    if (smtpPassword !== SMTP_PASSWORD_MASK) {
      payload.SMTP_PASSWORD = smtpPassword;
    }
    return payload;
  }, [
    allowedMimeTypes,
    dropboxAccessToken,
    dropboxClientId,
    dropboxClientSecret,
    dropboxFolderPath,
    dropboxRefreshToken,
    emailEnabled,
    emailFromAddress,
    emailFromName,
    emailProviderPreset,
    emailReplyTo,
    gcsBucketName,
    gcsServiceAccountKey,
    localStorageLimitGB,
    localStoragePath,
    maxUploadSize,
    s3AccessKeyId,
    s3BucketName,
    s3Endpoint,
    s3Region,
    s3SecretAccessKey,
    smtpHost,
    smtpPassword,
    smtpPort,
    smtpSecure,
    smtpUsername,
    storageProvider,
  ]);

  useEffect(() => {
    if (Object.keys(settings).length > 0) {
      if (settings.STORAGE_PROVIDER)
        setStorageProvider(settings.STORAGE_PROVIDER.value);
      if (settings.MAX_UPLOAD_SIZE_MB)
        setMaxUploadSize(String(settings.MAX_UPLOAD_SIZE_MB.value));
      if (settings.LOCAL_STORAGE_LIMIT_GB)
        setLocalStorageLimitGB(String(settings.LOCAL_STORAGE_LIMIT_GB.value));
      if (settings.LOCAL_STORAGE_PATH !== undefined)
        setLocalStoragePath(settings.LOCAL_STORAGE_PATH.value ?? "");
      if (settings.GCS_BUCKET_NAME !== undefined)
        setGcsBucketName(settings.GCS_BUCKET_NAME?.value ?? "");
      if (settings.GCS_SERVICE_ACCOUNT_KEY !== undefined)
        setGcsServiceAccountKey(settings.GCS_SERVICE_ACCOUNT_KEY?.value ?? "");
      if (settings.S3_BUCKET_NAME !== undefined)
        setS3BucketName(settings.S3_BUCKET_NAME?.value ?? "");
      if (settings.S3_REGION !== undefined)
        setS3Region(settings.S3_REGION?.value ?? "auto");
      if (settings.S3_ACCESS_KEY_ID !== undefined)
        setS3AccessKeyId(settings.S3_ACCESS_KEY_ID?.value ?? "");
      if (settings.S3_SECRET_ACCESS_KEY !== undefined)
        setS3SecretAccessKey(settings.S3_SECRET_ACCESS_KEY?.value ?? "");
      if (settings.S3_ENDPOINT !== undefined)
        setS3Endpoint(settings.S3_ENDPOINT?.value ?? "");
      if (settings.DROPBOX_CLIENT_ID !== undefined)
        setDropboxClientId(settings.DROPBOX_CLIENT_ID?.value ?? "");
      if (settings.DROPBOX_CLIENT_SECRET !== undefined)
        setDropboxClientSecret(settings.DROPBOX_CLIENT_SECRET?.value ?? "");
      if (settings.DROPBOX_REFRESH_TOKEN !== undefined)
        setDropboxRefreshToken(settings.DROPBOX_REFRESH_TOKEN?.value ?? "");
      if (settings.DROPBOX_ACCESS_TOKEN !== undefined)
        setDropboxAccessToken(settings.DROPBOX_ACCESS_TOKEN?.value ?? "");
      if (settings.DROPBOX_FOLDER_PATH !== undefined)
        setDropboxFolderPath(
          settings.DROPBOX_FOLDER_PATH?.value ?? "/ubumwe-archive",
        );
      if (settings.EMAIL_ENABLED !== undefined)
        setEmailEnabled(
          settings.EMAIL_ENABLED?.value === true ||
            settings.EMAIL_ENABLED?.value === "true",
        );
      if (settings.EMAIL_PROVIDER_PRESET !== undefined)
        setEmailProviderPreset(
          (settings.EMAIL_PROVIDER_PRESET?.value ??
            "CUSTOM_SMTP") as EmailProviderPreset,
        );
      if (settings.EMAIL_FROM_NAME !== undefined)
        setEmailFromName(settings.EMAIL_FROM_NAME?.value ?? "Ubumwe Archive");
      if (settings.EMAIL_FROM_ADDRESS !== undefined)
        setEmailFromAddress(settings.EMAIL_FROM_ADDRESS?.value ?? "");
      if (settings.EMAIL_REPLY_TO !== undefined)
        setEmailReplyTo(settings.EMAIL_REPLY_TO?.value ?? "");
      if (settings.SMTP_HOST !== undefined)
        setSmtpHost(settings.SMTP_HOST?.value ?? "");
      if (settings.SMTP_PORT !== undefined)
        setSmtpPort(String(settings.SMTP_PORT?.value ?? "587"));
      if (settings.SMTP_SECURE !== undefined)
        setSmtpSecure(
          settings.SMTP_SECURE?.value === true ||
            settings.SMTP_SECURE?.value === "true",
        );
      if (settings.SMTP_USERNAME !== undefined)
        setSmtpUsername(settings.SMTP_USERNAME?.value ?? "");
      if (settings.SMTP_PASSWORD !== undefined)
        setSmtpPassword(settings.SMTP_PASSWORD?.value ?? "");
      if (settings.ALLOWED_MIME_TYPES) {
        setAllowedMimeTypes(
          Array.isArray(settings.ALLOWED_MIME_TYPES.value)
            ? settings.ALLOWED_MIME_TYPES.value.join(", ")
            : settings.ALLOWED_MIME_TYPES.value,
        );
      }
    }
  }, [settings]);

  const handleSave = async () => {
    setErrorMsg("");
    setSuccessMsg("");
    try {
      await updateSettingsMutation.mutateAsync(buildSettingsPayload());
      setSuccessMsg("System settings updated successfully.");
    } catch (err: any) {
      setErrorMsg(
        err.response?.data?.message || "Failed to update system settings.",
      );
    }
  };

  const applyEmailPreset = (preset: EmailProviderPreset) => {
    const defaults = EMAIL_PROVIDER_PRESETS[preset];
    setEmailProviderPreset(preset);
    setSmtpHost(defaults.host);
    setSmtpPort(defaults.port);
    setSmtpSecure(defaults.secure);
  };

  const handleSendTestEmail = async () => {
    setErrorMsg("");
    setSuccessMsg("");
    if (!testEmailTo.trim()) {
      setErrorMsg("Enter a recipient email for the test.");
      return;
    }

    try {
      setTestEmailPending(true);
      await api.post("/settings/email/test", {
        to: testEmailTo,
        providerPreset: emailProviderPreset,
        fromName: emailFromName,
        fromAddress: emailFromAddress,
        replyTo: emailReplyTo,
        smtpHost,
        smtpPort: Number(smtpPort),
        smtpSecure,
        smtpUsername,
        smtpPassword,
      });
      setSuccessMsg("Test email sent successfully.");
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || "Failed to send test email.");
    } finally {
      setTestEmailPending(false);
    }
  };

  const handleConnectDropbox = useCallback(async () => {
    setErrorMsg("");
    setSuccessMsg("");

    if (storageProvider !== "DROPBOX") {
      setStorageProvider("DROPBOX");
    }
    if (!dropboxClientId.trim() || !dropboxClientSecret.trim()) {
      setErrorMsg("Enter Dropbox App key and App secret, then connect.");
      return;
    }

    try {
      setDropboxOauthPending(true);
      await updateSettingsMutation.mutateAsync({
        ...buildSettingsPayload(),
        STORAGE_PROVIDER: "DROPBOX",
      });
      const redirectUri = `${window.location.origin}/settings?tab=system`;
      const response = await api.post("/settings/dropbox/oauth/start", {
        redirectUri,
      });
      window.location.assign(response.data.authUrl);
    } catch (err: any) {
      setDropboxOauthPending(false);
      setErrorMsg(
        err.response?.data?.message || "Failed to start Dropbox connection.",
      );
    }
  }, [
    buildSettingsPayload,
    dropboxClientId,
    dropboxClientSecret,
    storageProvider,
    updateSettingsMutation,
  ]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const oauthError = url.searchParams.get("error");
    const oauthErrorDescription = url.searchParams.get("error_description");

    if (oauthError) {
      setErrorMsg(
        decodeURIComponent(oauthErrorDescription ?? oauthError).replace(
          /\+/g,
          " ",
        ),
      );
      clearDropboxOauthParams();
      return;
    }

    if (!code || !state || dropboxOauthHandledRef.current) {
      return;
    }

    dropboxOauthHandledRef.current = true;
    const redirectUri = `${window.location.origin}/settings?tab=system`;

    void (async () => {
      try {
        setDropboxOauthPending(true);
        await api.post("/settings/dropbox/oauth/exchange", {
          code,
          state,
          redirectUri,
        });
        await queryClient.invalidateQueries({ queryKey: ["settings"] });
        await queryClient.invalidateQueries({ queryKey: ["storage-status"] });
        setSuccessMsg("Dropbox connected successfully. Refresh token saved.");
      } catch (err: any) {
        setErrorMsg(
          err.response?.data?.message || "Failed to finish Dropbox connection.",
        );
      } finally {
        setDropboxOauthPending(false);
        clearDropboxOauthParams();
      }
    })();
  }, [clearDropboxOauthParams, queryClient]);

  // Compute live storage usage from dashboard summary is now handled by StorageHealthMonitor

  if (isLoading) {
    return (
      <Card className="rounded border-zinc-200">
        <CardContent className="p-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded border-zinc-200">
      <CardHeader>
        <CardTitle className="text-xl font-semibold">
          System Configuration
        </CardTitle>
        <CardDescription>
          Global application settings. Changes here affect all users.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Real-time storage monitor — only for LOCAL */}
        {storageProvider === "LOCAL" && <StorageHealthMonitor />}

        <div className="space-y-4 border border-zinc-100 p-4 bg-zinc-50/30">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-medium text-zinc-900">
                  Email Delivery
                </h3>
                <p className="text-xs text-zinc-500 mb-3">
                  Used for password resets and system notifications.
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm text-zinc-700">
                <input
                  type="checkbox"
                  checked={emailEnabled}
                  onChange={(e) => setEmailEnabled(e.target.checked)}
                  className="accent-primary"
                />
                Enabled
              </label>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-zinc-700">
                    Provider preset
                  </Label>
                  <select
                    value={emailProviderPreset}
                    onChange={(e) =>
                      applyEmailPreset(e.target.value as EmailProviderPreset)
                    }
                    className="h-10 w-full rounded-none border border-zinc-200 bg-white px-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {Object.entries(EMAIL_PROVIDER_PRESETS).map(
                      ([key, preset]) => (
                        <option key={key} value={key}>
                          {preset.label}
                        </option>
                      ),
                    )}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-zinc-700">
                    From email
                  </Label>
                  <Input
                    value={emailFromAddress}
                    onChange={(e) => setEmailFromAddress(e.target.value)}
                    placeholder="archive@example.com"
                    className="rounded-none text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-zinc-700">
                    From name
                  </Label>
                  <Input
                    value={emailFromName}
                    onChange={(e) => setEmailFromName(e.target.value)}
                    placeholder="Ubumwe Archive"
                    className="rounded-none text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-zinc-700">
                    Reply-to{" "}
                    <span className="text-zinc-400 font-normal">
                      (optional)
                    </span>
                  </Label>
                  <Input
                    value={emailReplyTo}
                    onChange={(e) => setEmailReplyTo(e.target.value)}
                    placeholder="support@example.com"
                    className="rounded-none text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="space-y-1.5 md:col-span-2">
                  <Label className="text-xs font-medium text-zinc-700">
                    SMTP host
                  </Label>
                  <Input
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                    placeholder="smtp.example.com"
                    className="rounded-none font-mono text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-zinc-700">
                    Port
                  </Label>
                  <Input
                    type="number"
                    min="1"
                    max="65535"
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(e.target.value)}
                    placeholder="587"
                    className="rounded-none font-mono text-sm"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-zinc-700">
                <input
                  type="checkbox"
                  checked={smtpSecure}
                  onChange={(e) => setSmtpSecure(e.target.checked)}
                  className="accent-primary"
                />
                Use direct TLS (usually port 465)
              </label>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-zinc-700">
                    SMTP username
                  </Label>
                  <Input
                    value={smtpUsername}
                    onChange={(e) => setSmtpUsername(e.target.value)}
                    placeholder="Username or API key"
                    className="rounded-none font-mono text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-zinc-700">
                    SMTP password
                  </Label>
                  <Input
                    type="password"
                    value={smtpPassword}
                    onChange={(e) => setSmtpPassword(e.target.value)}
                    placeholder="Password or API secret"
                    className="rounded-none font-mono text-sm"
                  />
                </div>
              </div>
              <div className="border-t border-zinc-200 pt-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-end">
                  <div className="space-y-1.5 md:flex-1">
                    <Label className="text-xs font-medium text-zinc-700">
                      Test recipient
                    </Label>
                    <Input
                      value={testEmailTo}
                      onChange={(e) => setTestEmailTo(e.target.value)}
                      placeholder="admin@example.com"
                      className="rounded-none text-sm"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSendTestEmail}
                    disabled={testEmailPending}
                    className="rounded-none"
                  >
                    {testEmailPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Send Test Email
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Storage Provider */}
        <div className="space-y-4 border border-zinc-100 p-4 bg-zinc-50/30">
          <div>
            <h3 className="text-sm font-medium text-zinc-900">
              Storage Provider
            </h3>
            <p className="text-xs text-zinc-500 mb-3">
              Where documents are permanently stored.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="storageProvider"
                  value="LOCAL"
                  checked={storageProvider === "LOCAL"}
                  onChange={(e) => setStorageProvider(e.target.value)}
                  className="accent-primary"
                />
                Local Disk
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="storageProvider"
                  value="S3"
                  checked={storageProvider === "S3"}
                  onChange={(e) => setStorageProvider(e.target.value)}
                  className="accent-primary"
                />
                S3 Compatible
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="storageProvider"
                  value="GCS"
                  checked={storageProvider === "GCS"}
                  onChange={(e) => setStorageProvider(e.target.value)}
                  className="accent-primary"
                />
                Google Cloud
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="storageProvider"
                  value="DROPBOX"
                  checked={storageProvider === "DROPBOX"}
                  onChange={(e) => setStorageProvider(e.target.value)}
                  className="accent-primary"
                />
                Dropbox
              </label>
            </div>
          </div>
        </div>

        {/* GCS Credentials — shown only when GCS is selected */}
        {storageProvider === "GCS" && (
          <div className="space-y-4 border border-zinc-100 p-4 bg-zinc-50/30">
            <div>
              <h3 className="text-sm font-medium text-zinc-900">
                Google Cloud Storage Credentials
              </h3>
              <p className="text-xs text-zinc-500 mb-4">
                Create a service account in Google Cloud Console, grant it
                Storage Object Admin on your bucket, then paste the JSON key
                below.
              </p>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="gcs-bucket"
                    className="text-xs font-medium text-zinc-700"
                  >
                    Bucket Name
                  </Label>
                  <Input
                    id="gcs-bucket"
                    value={gcsBucketName}
                    onChange={(e) => setGcsBucketName(e.target.value)}
                    placeholder="my-archive-bucket"
                    className="rounded-none font-mono text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label
                    htmlFor="gcs-key"
                    className="text-xs font-medium text-zinc-700"
                  >
                    Service Account Key (JSON)
                  </Label>
                  <textarea
                    id="gcs-key"
                    value={gcsServiceAccountKey}
                    onChange={(e) => setGcsServiceAccountKey(e.target.value)}
                    placeholder={
                      '{\n  "type": "service_account",\n  "project_id": "...",\n  ...\n}'
                    }
                    rows={8}
                    className="w-full rounded-none border border-zinc-200 bg-white px-3 py-2 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-primary resize-y"
                  />
                  <p className="text-[11px] text-zinc-400">
                    Paste the full contents of your service account JSON key
                    file.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* S3-Compatible Credentials — shown only when S3 is selected */}
        {storageProvider === "S3" && (
          <div className="space-y-4 border border-zinc-100 p-4 bg-zinc-50/30">
            <div>
              <h3 className="text-sm font-medium text-zinc-900">
                S3-Compatible Storage Credentials
              </h3>
              <p className="text-xs text-zinc-500 mb-4">
                Works with AWS S3, Cloudflare R2 (free), Backblaze B2, MinIO,
                and any S3-compatible service.
              </p>
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-zinc-700">
                      Bucket Name
                    </Label>
                    <Input
                      value={s3BucketName}
                      onChange={(e) => setS3BucketName(e.target.value)}
                      placeholder="my-archive-bucket"
                      className="rounded-none font-mono text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-zinc-700">
                      Region
                    </Label>
                    <Input
                      value={s3Region}
                      onChange={(e) => setS3Region(e.target.value)}
                      placeholder="auto (for R2) or us-east-1"
                      className="rounded-none font-mono text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-zinc-700">
                      Access Key ID
                    </Label>
                    <Input
                      value={s3AccessKeyId}
                      onChange={(e) => setS3AccessKeyId(e.target.value)}
                      placeholder="Access key ID"
                      className="rounded-none font-mono text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-zinc-700">
                      Secret Access Key
                    </Label>
                    <Input
                      type="password"
                      value={s3SecretAccessKey}
                      onChange={(e) => setS3SecretAccessKey(e.target.value)}
                      placeholder="Secret access key"
                      className="rounded-none font-mono text-sm"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-zinc-700">
                    Custom Endpoint{" "}
                    <span className="text-zinc-400 font-normal">
                      (optional — leave empty for AWS S3)
                    </span>
                  </Label>
                  <Input
                    value={s3Endpoint}
                    onChange={(e) => setS3Endpoint(e.target.value)}
                    placeholder="https://<account-id>.r2.cloudflarestorage.com"
                    className="rounded-none font-mono text-sm"
                  />
                  <p className="text-[11px] text-zinc-400">
                    For Cloudflare R2:{" "}
                    <code className="bg-zinc-100 px-1">
                      https://&lt;account-id&gt;.r2.cloudflarestorage.com
                    </code>
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Dropbox Credentials — shown only when Dropbox is selected */}
        {storageProvider === "DROPBOX" && (
          <div className="space-y-4 border border-zinc-100 p-4 bg-zinc-50/30">
            <div>
              <div className="flex items-center gap-3">
                <h3 className="text-sm font-medium text-zinc-900">
                  Dropbox Credentials
                </h3>
                <Badge
                  variant={dropboxOauthConfigured ? "success" : "warning"}
                  shape="rounded"
                >
                  {dropboxOauthConfigured
                    ? "Connected with refresh token"
                    : "Not connected"}
                </Badge>
              </div>
              <p className="text-xs text-zinc-500 mb-4">
                Create a Dropbox app at{" "}
                <a
                  href="https://www.dropbox.com/developers/apps"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-primary"
                >
                  dropbox.com/developers/apps
                </a>{" "}
                with scopes for files (e.g.{" "}
                <code className="bg-zinc-100 px-1">files.content.write</code>,{" "}
                <code className="bg-zinc-100 px-1">files.content.read</code>).
                Use OAuth code flow once to obtain a refresh token, then paste
                App key, secret, and refresh token below so access stays valid
                without manual renewal.
              </p>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-zinc-700">
                    App key (client ID) <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    value={dropboxClientId}
                    onChange={(e) => setDropboxClientId(e.target.value)}
                    placeholder="DROPBOX_CLIENT_ID"
                    className="rounded-none font-mono text-sm"
                  />
                  <p className="text-[11px] text-zinc-400">
                    You fill this from the Dropbox App Console.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-zinc-700">
                    App secret (client secret){" "}
                    <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    type="password"
                    value={dropboxClientSecret}
                    onChange={(e) => setDropboxClientSecret(e.target.value)}
                    placeholder="DROPBOX_CLIENT_SECRET"
                    className="rounded-none font-mono text-sm"
                  />
                  <p className="text-[11px] text-zinc-400">
                    You fill this from the Dropbox App Console.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-zinc-700">
                    Refresh token
                  </Label>
                  <Input
                    type="password"
                    value={dropboxRefreshToken}
                    onChange={(e) => setDropboxRefreshToken(e.target.value)}
                    placeholder="DROPBOX_REFRESH_TOKEN"
                    className="rounded-none font-mono text-sm"
                    readOnly
                  />
                  <p className="text-[11px] text-zinc-400">
                    Auto-filled after Dropbox approval. The SDK exchanges this
                    for short-lived access tokens automatically.
                  </p>
                  {dropboxOauthConfigured ? (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 border-t border-zinc-100 mt-2">
                      <p className="text-[11px] text-zinc-500">
                        You are connected. Use reconnect only if you revoked
                        access, rotated the app secret, or need a new refresh
                        token.
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleConnectDropbox}
                        disabled={
                          dropboxOauthPending ||
                          updateSettingsMutation.isPending
                        }
                        className="h-8 rounded-none border border-zinc-300 bg-white px-2 text-xs text-zinc-700 hover:border-zinc-400"
                      >
                        {(dropboxOauthPending ||
                          updateSettingsMutation.isPending) && (
                          <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                        )}
                        Reconnect Dropbox
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleConnectDropbox}
                        disabled={
                          dropboxOauthPending ||
                          updateSettingsMutation.isPending
                        }
                        className="rounded-none"
                      >
                        {(dropboxOauthPending ||
                          updateSettingsMutation.isPending) && (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        )}
                        Connect Dropbox
                      </Button>
                      <p className="text-[11px] text-zinc-400">
                        Saves the app key/secret, sends you to Dropbox, then
                        stores the returned refresh token automatically.
                      </p>
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-zinc-700">
                    Folder path
                  </Label>
                  <Input
                    value={dropboxFolderPath}
                    onChange={(e) => setDropboxFolderPath(e.target.value)}
                    placeholder="/ubumwe-archive"
                    className="rounded-none font-mono text-sm"
                  />
                  <p className="text-[11px] text-zinc-400">
                    Optional for you to set. Folder in Dropbox for stored
                    documents; created on first upload if missing.
                  </p>
                </div>
                <div className="space-y-1.5 border-t border-zinc-200 pt-4">
                  <Label className="text-xs font-medium text-zinc-700">
                    Legacy short-lived access token{" "}
                    <span className="text-zinc-400 font-normal">
                      (optional)
                    </span>
                  </Label>
                  <Input
                    type="password"
                    value={dropboxAccessToken}
                    onChange={(e) => setDropboxAccessToken(e.target.value)}
                    placeholder="Only if you are not using refresh token above"
                    className="rounded-none font-mono text-sm"
                  />
                  <p className="text-[11px] text-zinc-400">
                    Usually leave empty. App Console → OAuth 2 → Generated
                    access token. Expires; prefer App key + secret + refresh
                    token.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Local Storage Limit + Live Usage */}
        {storageProvider === "LOCAL" && (
          <div className="space-y-4 border border-zinc-100 p-4 bg-zinc-50/30">
            <div>
              <Label
                htmlFor="storage-limit"
                className="text-sm font-medium text-zinc-900"
              >
                Local Storage Limit (GB)
              </Label>
              <p className="text-xs text-zinc-500 mb-2">
                Maximum total disk space for uploaded documents.
              </p>
              <Input
                id="storage-limit"
                type="number"
                min="1"
                value={localStorageLimitGB}
                placeholder="10"
                onChange={(e) => setLocalStorageLimitGB(e.target.value)}
                className="rounded max-w-[200px]"
              />
            </div>

            {/* Live usage is shown in the StorageHealthMonitor above */}
          </div>
        )}

        {/* Storage Path — only for LOCAL */}
        {storageProvider === "LOCAL" && (
          <div className="space-y-4 border border-zinc-100 p-4 bg-zinc-50/30">
            <div>
              <Label
                htmlFor="storage-path"
                className="text-sm font-medium text-zinc-900"
              >
                Storage Path
              </Label>
              <p className="text-xs text-zinc-500 mb-2">
                Absolute path where documents are stored. Leave empty to use the
                default
                <span className="font-mono"> uploads/</span> folder inside the
                app directory.
              </p>
              <Input
                id="storage-path"
                type="text"
                value={localStoragePath}
                onChange={(e) => setLocalStoragePath(e.target.value)}
                placeholder="e.g. /mnt/nas/archive  or  D:\archive"
                className="rounded font-mono text-sm"
              />
              <div className="mt-3 space-y-1">
                <p className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                  Examples
                </p>
                <div className="grid grid-cols-1 gap-1">
                  {[
                    { label: "Default (same server)", value: "" },
                    {
                      label: "Linux / NAS mount",
                      value: "/mnt/nas/ubumwe-archive",
                    },
                    { label: "MinIO / Docker volume", value: "/data/storage" },
                    { label: "Windows mapped drive", value: "D:\\archive" },
                  ].map((ex) => (
                    <button
                      key={ex.label}
                      type="button"
                      onClick={() => setLocalStoragePath(ex.value)}
                      className="flex items-center gap-3 text-left px-2 py-1.5 hover:bg-zinc-100 transition-colors group"
                    >
                      <span className="text-[10px] text-zinc-400 w-36 shrink-0">
                        {ex.label}
                      </span>
                      <span className="font-mono text-xs text-zinc-600 group-hover:text-zinc-900">
                        {ex.value || "<app>/uploads"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Max Upload Size */}
        <div className="space-y-4 border border-zinc-100 p-4 bg-zinc-50/30">
          <div>
            <Label
              htmlFor="max-upload-size"
              className="text-sm font-medium text-zinc-900"
            >
              Max Upload Size (MB)
            </Label>
            <p className="text-xs text-zinc-500 mb-2">
              Maximum file size allowed per document upload.
            </p>
            <Input
              id="max-upload-size"
              type="number"
              min="1"
              value={maxUploadSize}
              placeholder="50"
              onChange={(e) => setMaxUploadSize(e.target.value)}
              className="rounded max-w-[200px]"
            />
          </div>
        </div>

        {/* Allowed MIME Types */}
        <div className="space-y-4 border border-zinc-100 p-4 bg-zinc-50/30">
          <div>
            <Label
              htmlFor="allowed-mimes"
              className="text-sm font-medium text-zinc-900"
            >
              Allowed File Types
            </Label>
            <p className="text-xs text-zinc-500 mb-2">
              Comma-separated MIME types. e.g.{" "}
              <span className="font-mono">application/pdf, image/jpeg</span>
            </p>
            <Input
              id="allowed-mimes"
              type="text"
              value={allowedMimeTypes}
              onChange={(e) => setAllowedMimeTypes(e.target.value)}
              placeholder="application/pdf, image/jpeg"
              className="rounded"
            />
            {/* Quick-add chips */}
            <div className="flex flex-wrap gap-2 mt-2">
              {[
                "application/pdf",
                "image/jpeg",
                "image/png",
                "application/msword",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                "application/vnd.ms-excel",
              ].map((mime) => {
                const active = allowedMimeTypes.includes(mime);
                return (
                  <button
                    key={mime}
                    type="button"
                    onClick={() => {
                      const current = allowedMimeTypes
                        .split(",")
                        .map((m) => m.trim())
                        .filter(Boolean);
                      if (active) {
                        setAllowedMimeTypes(
                          current.filter((m) => m !== mime).join(", "),
                        );
                      } else {
                        setAllowedMimeTypes([...current, mime].join(", "));
                      }
                    }}
                    className={`text-[10px] font-mono px-2 py-1 border transition-colors ${
                      active
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-white text-zinc-500 border-zinc-200 hover:border-zinc-400"
                    }`}
                  >
                    {mime.split("/")[1] ?? mime}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-100 px-3 py-2">
            <X className="h-4 w-4 shrink-0" />
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-100 px-3 py-2">
            <Check className="h-4 w-4 shrink-0" />
            {successMsg}
          </div>
        )}

        <Button
          onClick={handleSave}
          disabled={updateSettingsMutation.isPending}
          className="rounded bg-primary text-white hover:bg-[#0070d9] px-6"
        >
          {updateSettingsMutation.isPending && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          )}
          Apply System Changes
        </Button>
      </CardContent>
    </Card>
  );
}
