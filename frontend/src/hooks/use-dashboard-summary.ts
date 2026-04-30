import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { DashboardSummary } from "@/lib/types";

export function useDashboardSummary() {
  return useQuery<DashboardSummary>({
    queryKey: ["dashboard-summary"],
    queryFn: async () => {
      const response = await api.get("/stats/summary");
      return response.data;
    },
    // Keep data fresh, as this is the primary dashboard data
    staleTime: 30000, 
  });
}
