import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export interface StorageStatus {
  configured: boolean;
  provider: string;
  message?: string;
}

export function useStorageStatus() {
  return useQuery<StorageStatus>({
    queryKey: ["storage-status"],
    queryFn: () => api.get<StorageStatus>("/settings/storage-status").then((r) => r.data),
    staleTime: 30_000, // re-check every 30 seconds
    retry: false,
  });
}
