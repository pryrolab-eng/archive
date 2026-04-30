"use client";

import { useMemo } from "react";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { StatsGrid } from "@/components/dashboard/stats-grid";
import { StorageOverviewCard } from "@/components/dashboard/storage-overview-card";
import { RecentAddedDocumentsCard } from "@/components/dashboard/recent-added-documents-card";
import { FileActivityCard } from "@/components/dashboard/file-activity-card";
import { ActivityFeedCard } from "@/components/dashboard/activity-feed-card";
import { useDashboardSummary } from "@/hooks/use-dashboard-summary";
import { useAuth } from "@/components/auth/auth-provider";
import type { StatItem } from "@/components/dashboard/types";

export default function DashboardPage() {
  const { data: summary, isLoading } = useDashboardSummary();
  const { hasPermission, user, isAdmin } = useAuth();

  const showRecentDocuments =
    !!user?.departmentId ||
    isAdmin ||
    hasPermission("DOCUMENT_VIEW_ALL");

  // Derive stats grid items from summary, filtered by permission
  const stats: StatItem[] = useMemo(() => {
    if (!summary) return [];
    
    const { categories, files, pending } = summary.counts;

    const allStats: (StatItem & { permission?: string })[] = [
      {
        label: "Total Categories",
        value: String(categories),
        trend: `${categories} total`,
        trendType: "positive" as const,
      },
      {
        label: "Total Files",
        value: String(files),
        trend: `${files} uploaded`,
        trendType: "positive" as const,
      },
      {
        label: "Pending Approvals",
        value: String(pending),
        trend: pending > 0 ? `${pending} pending` : "all clear",
        trendType: pending > 0 ? ("negative" as const) : ("positive" as const),
        permission: "DOCUMENT_APPROVE",
      },
      {
        label: "Active Users",
        value: String(summary.activeUsers.online),
        trend: `${summary.activeUsers.total} total`,
        trendType: "positive" as const,
        permission: "USER_VIEW",
      },
    ];

    return allStats.filter(({ permission }) => !permission || hasPermission(permission as any));
  }, [summary, hasPermission]);

  const canViewStorage = hasPermission("SETTINGS_VIEW");
  const canViewUsers = hasPermission("USER_VIEW");

  return (
    <section className="space-y-5">
      <DashboardHeader />

      <div className="grid items-start gap-4 xl:grid-cols-4">
        <div className={`flex flex-col gap-4 ${canViewStorage ? "xl:col-span-3" : "xl:col-span-4"}`}>
          <StatsGrid items={stats} isLoading={isLoading} />
          {showRecentDocuments && (
            <RecentAddedDocumentsCard
              items={summary?.recentDocuments ?? []}
              isLoading={isLoading}
            />
          )}
        </div>
        {canViewStorage && (
          <StorageOverviewCard
            stats={summary?.storageStats ?? []}
            providers={summary?.storageProviders ?? []}
            isLoading={isLoading}
          />
        )}
      </div>

      <div className="grid items-stretch gap-4 xl:grid-cols-4">
        <div className="xl:col-span-3">
          <FileActivityCard summaryData={summary?.fileActivity ?? []} isLoading={isLoading} />
        </div>
        
        {canViewUsers && (
          <div className="xl:col-span-1">
            <ActivityFeedCard 
              logs={summary?.recentAuditLogs ?? []} 
              isLoading={isLoading} 
            />
          </div>
        )}
      </div>
    </section>
  );
}
