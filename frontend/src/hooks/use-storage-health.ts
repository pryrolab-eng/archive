import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export interface StorageHealth {
  provider: "LOCAL" | "S3";
  limitBytes: number;
  usedBytes: number;
  freeInQuota: number;
  diskFreeBytes: number;
  diskTotalBytes: number;
  percentUsed: number;
  status: "ok" | "warning" | "critical";
}

export function useStorageHealth(enabled = true) {
  return useQuery<StorageHealth>({
    queryKey: ["storage-health"],
    queryFn: async () => {
      const res = await api.get("/stats/storage-health");
      return res.data;
    },
    enabled,
    // Poll every 10 seconds for real-time monitoring
    refetchInterval: 10_000,
    staleTime: 5_000,
  });
}
