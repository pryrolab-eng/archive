"use client";

import * as React from "react";
import {
  CircleDot,
  ShieldCheck,
  Activity,
  Calendar,
  FileText,
  User as UserIcon,
  Download,
  CheckCircle2,
  XCircle,
  Key,
  Mail,
  Settings,
  Share2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";

export function ActivityItem({
  icon: Icon,
  title,
  subtitle,
  time,
  user,
  action,
}: any) {
  // Map actions to icons if icon isn't provided or to override
  const getIcon = () => {
    if (Icon) return Icon;

    switch (action) {
      case "USER_LOGIN":
        return Activity;
      case "USER_LOGIN_FAILED":
        return XCircle;
      case "PASSWORD_RESET_REQUESTED":
      case "PASSWORD_RESET_COMPLETED":
      case "PASSWORD_RESET_FAILED":
      case "SESSION_CREATED":
      case "SESSION_REFRESHED":
      case "SESSION_REVOKED":
      case "SESSION_EXPIRED":
      case "REFRESH_TOKEN_REUSED":
        return Key;
      case "EMAIL_SETTINGS_UPDATED":
      case "EMAIL_TEST_SENT":
      case "EMAIL_TEST_FAILED":
        return Mail;
      case "SETTINGS_UPDATED":
        return Settings;
      case "DOCUMENT_UPLOAD":
        return FileText;
      case "DOCUMENT_DOWNLOAD":
        return Download;
      case "DOCUMENT_SHARED":
      case "DOCUMENT_UNSHARED":
        return Share2;
      case "DOCUMENT_APPROVE":
        return CheckCircle2;
      case "DOCUMENT_REJECT":
        return XCircle;
      case "ENABLE_2FA":
      case "DISABLE_2FA":
        return ShieldCheck;
      case "UPDATE_PROFILE":
        return UserIcon;
      default:
        return CircleDot;
    }
  };

  const ActionIcon = getIcon();

  const formattedTime = React.useMemo(() => {
    try {
      return formatDistanceToNow(new Date(time), { addSuffix: true });
    } catch (e) {
      return time;
    }
  }, [time]);

  return (
    <div className="relative z-10 flex gap-4">
      <div className="h-7 w-7 rounded border border-zinc-200 bg-white flex items-center justify-center shrink-0 shadow-sm">
        <ActionIcon className="h-3.5 w-3.5 text-zinc-500" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="min-w-0 text-sm font-bold leading-snug text-zinc-950">{title}</span>
          <span className="text-[10px] font-bold uppercase tracking-tight text-zinc-400">
            {formattedTime}
          </span>
        </div>
        <p className="text-xs text-zinc-500 leading-relaxed max-w-[320px]">
          {subtitle}
        </p>
        {user && (
          <div className="mt-1 flex items-center gap-1.5 grayscale opacity-60">
            <div className="h-4 w-4 rounded bg-zinc-100 border border-zinc-200 flex items-center justify-center text-[8px] font-bold text-zinc-500 uppercase">
              {typeof user === "string"
                ? user.substring(0, 1)
                : user.name?.substring(0, 1)}
            </div>
            <span className="text-[10px] font-bold text-zinc-400 italic">
              By {typeof user === "string" ? user : user.name}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
