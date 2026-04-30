import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useNotificationSocket } from "@/contexts/notification-socket-context";

export function useMarkRead() {
  const { setUnreadCount } = useNotificationSocket();

  return useMutation({
    mutationFn: (id: string) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => {
      setUnreadCount((prev) => Math.max(0, prev - 1));
    },
  });
}
