import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { NotificationType } from "@/lib/types";

export interface NotificationPreference {
  type: NotificationType;
  enabled: boolean;
}

export function useNotificationPreferences() {
  return useQuery<NotificationPreference[]>({
    queryKey: ["notification-preferences"],
    queryFn: () => api.get<NotificationPreference[]>("/notifications/preferences").then((r) => r.data),
  });
}

export function useUpdateNotificationPreference() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ type, enabled }: { type: NotificationType; enabled: boolean }) =>
      api.patch(`/notifications/preferences/${type}`, { type, enabled }).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notification-preferences"] }),
  });
}
