import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { NotificationDto } from "@/lib/types";

export function useNotifications() {
  return useQuery<NotificationDto[]>({
    queryKey: ["notifications"],
    queryFn: () => api.get<NotificationDto[]>("/notifications?page=1&limit=20").then((r) => r.data),
    enabled: false,
  });
}
