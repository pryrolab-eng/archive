"use client";

import { Activity, History, Loader2 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { ActivityItem } from "@/components/audit/activity-item";
import { AuditLog } from "@/lib/types";

interface ActivityFeedCardProps {
  logs: AuditLog[];
  isLoading?: boolean;
}

export function ActivityFeedCard({ logs, isLoading }: ActivityFeedCardProps) {
  return (
    <Card className="flex h-[380px] max-h-[380px] flex-col overflow-hidden rounded border-zinc-200 xl:h-full">
      <CardHeader className="shrink-0 border-b border-zinc-100/50 pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded border border-zinc-100 bg-white flex items-center justify-center text-zinc-600">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold">Live System Stream</CardTitle>
              <CardDescription className="text-[11px]">Real-time audit events</CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-1.5 px-2 py-0.5 bg-zinc-50 border border-zinc-100 rounded">
            <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-tight">Live</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 overflow-y-auto p-4 custom-scrollbar">
        <div className="flex flex-col gap-6 relative before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-px before:bg-zinc-100">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-40 gap-3 text-zinc-400">
              <Loader2 className="h-6 w-6 animate-spin" />
              <p className="text-xs">Synchronizing stream...</p>
            </div>
          ) : logs.length > 0 ? (
            logs.map((log) => (
              <ActivityItem 
                key={log.id}
                action={log.action}
                title={log.action.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase())}
                subtitle={log.details?.message || `Performed ${log.action.toLowerCase().replace(/_/g, ' ')}`}
                time={log.createdAt}
                user={log.user || "System"}
              />
            ))
          ) : (
            <div className="flex flex-col items-center justify-center h-40 gap-3 text-zinc-400">
              <History className="h-8 w-8 opacity-20" strokeWidth={1} />
              <p className="text-xs text-zinc-400">No recent activity detected.</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
