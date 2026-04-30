"use client";

import { HardDrive, AlertTriangle, CheckCircle, XCircle, RefreshCw } from "lucide-react";
import { useStorageHealth } from "@/hooks/use-storage-health";
import { cn } from "@/lib/utils";

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i > 1 ? 2 : 0)} ${units[i]}`;
}

export function StorageHealthMonitor() {
  const { data, isLoading, dataUpdatedAt, refetch, isFetching } = useStorageHealth();

  if (isLoading) {
    return (
      <div className="border border-zinc-100 p-4 bg-zinc-50/30 space-y-3 animate-pulse">
        <div className="h-4 w-32 bg-zinc-200 rounded" />
        <div className="h-2 w-full bg-zinc-200 rounded" />
        <div className="h-4 w-48 bg-zinc-200 rounded" />
      </div>
    );
  }

  if (!data || data.provider !== "LOCAL") return null;

  const { usedBytes, freeInQuota, limitBytes, diskFreeBytes, percentUsed, status } = data;

  const statusConfig = {
    ok: {
      icon: CheckCircle,
      color: "text-emerald-600",
      bg: "bg-emerald-500",
      border: "border-emerald-100",
      label: "Healthy",
    },
    warning: {
      icon: AlertTriangle,
      color: "text-amber-600",
      bg: "bg-amber-500",
      border: "border-amber-100",
      label: "Warning — quota above 70%",
    },
    critical: {
      icon: XCircle,
      color: "text-red-600",
      bg: "bg-red-500",
      border: "border-red-100",
      label: "Critical — quota above 90%",
    },
  }[status];

  const StatusIcon = statusConfig.icon;
  const lastUpdated = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString()
    : "—";

  return (
    <div className={cn("border p-4 space-y-4", statusConfig.border, "bg-zinc-50/30")}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <HardDrive className="h-4 w-4 text-zinc-500" />
          <span className="text-sm font-semibold text-zinc-900">Local Storage Monitor</span>
          <span className={cn("flex items-center gap-1 text-xs font-medium", statusConfig.color)}>
            <StatusIcon className="h-3.5 w-3.5" />
            {statusConfig.label}
          </span>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-700 transition-colors"
        >
          <RefreshCw className={cn("h-3 w-3", isFetching && "animate-spin")} />
          {lastUpdated}
        </button>
      </div>

      {/* Progress bar */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs text-zinc-500">
          <span>Quota usage</span>
          <span className="font-mono font-bold text-zinc-900">
            {formatBytes(usedBytes)} / {formatBytes(limitBytes)}
          </span>
        </div>
        <div className="h-3 w-full bg-zinc-100 overflow-hidden">
          <div
            className={cn("h-full transition-all duration-700", statusConfig.bg)}
            style={{ width: `${percentUsed}%` }}
          />
        </div>
        <div className="flex justify-between text-[11px] text-zinc-400">
          <span>{percentUsed.toFixed(1)}% used</span>
          <span>{formatBytes(freeInQuota)} free in quota</span>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-3 gap-3 pt-1">
        <Stat label="Used" value={formatBytes(usedBytes)} highlight={status !== "ok"} />
        <Stat label="Free in quota" value={formatBytes(freeInQuota)} />
        <Stat label="Disk free" value={formatBytes(diskFreeBytes)} />
      </div>

      {/* Warnings */}
      {status === "warning" && (
        <div className="flex items-start gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-100 px-3 py-2">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          Storage is above 70%. Consider increasing the quota limit or archiving old documents.
        </div>
      )}
      {status === "critical" && (
        <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-100 px-3 py-2">
          <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          Storage is above 90%. New uploads will be rejected until space is freed or the limit is increased.
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-medium">{label}</span>
      <span className={cn("text-sm font-bold font-mono", highlight ? "text-red-600" : "text-zinc-900")}>
        {value}
      </span>
    </div>
  );
}
