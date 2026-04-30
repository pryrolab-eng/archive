import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useNotificationSocket } from "@/contexts/notification-socket-context";

export function useUnreadCount() {
  const { setUnreadCount } = useNotificationSocket();

  return useQuery<number>({
    queryKey: ["notifications", "unread-count"],
    queryFn: () =>
      api.get<{ count: number }>("/notifications/unread-count").then((r) => {
        setUnreadCount(r.data.count);
        return r.data.count;
      }),
    staleTime: Infinity,
  });
}
