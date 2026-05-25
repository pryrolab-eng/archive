import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { AuditLog } from "@/lib/types";

export type AuditLogFilters = {
  userId?: string;
  action?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
};

export function useMyAuditLogs(enabled = true) {
  return useQuery<AuditLog[]>({
    queryKey: ["audit-logs", "me"],
    queryFn: async () => {
      const response = await api.get("/audit/me");
      return response.data;
    },
    enabled,
  });
}

export function useAuditLogs(filters: AuditLogFilters = {}, enabled = true) {
  return useQuery<AuditLog[]>({
    queryKey: ["audit-logs", "global", filters],
    queryFn: async () => {
      const params = Object.fromEntries(
        Object.entries(filters).filter(
          ([, value]) => value !== undefined && value !== "",
        ),
      );
      const response = await api.get("/audit", { params });
      return response.data;
    },
    enabled,
  });
}

export function useUserAuditLogs(userId: string) {
  return useQuery<AuditLog[]>({
    queryKey: ["audit-logs", userId],
    queryFn: async () => {
      const response = await api.get(`/audit/user/${userId}`);
      return response.data;
    },
    enabled: !!userId,
  });
}
