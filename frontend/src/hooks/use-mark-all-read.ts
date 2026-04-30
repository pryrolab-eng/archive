import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useNotificationSocket } from "@/contexts/notification-socket-context";

export function useMarkAllRead() {
  const { setUnreadCount } = useNotificationSocket();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => api.patch("/notifications/read-all"),
    onSuccess: () => {
      setUnreadCount(0);
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}
