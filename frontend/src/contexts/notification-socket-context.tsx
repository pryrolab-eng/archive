"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { getAuthToken } from "@/lib/auth";
import type { NotificationDto } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

interface NotificationSocketContextType {
  unreadCount: number;
  setUnreadCount: React.Dispatch<React.SetStateAction<number>>;
  prependNotification: (n: NotificationDto) => void;
  notifications: NotificationDto[];
}

const NotificationSocketContext = createContext<NotificationSocketContextType>({
  unreadCount: 0,
  setUnreadCount: () => {},
  prependNotification: () => {},
  notifications: [],
});

export function NotificationSocketProvider({ children }: { children: React.ReactNode }) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const socketRef = useRef<Socket | null>(null);
  const { emitToast } = useToast();
  const queryClient = useQueryClient();

  const prependNotification = (n: NotificationDto) => {
    setNotifications((prev) => [n, ...prev]);
  };

  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;

    const socket = io(process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000", {
      auth: { token },
      reconnection: true,
      extraHeaders: {
        "ngrok-skip-browser-warning": "69420",
      },
    });
    socketRef.current = socket;

    socket.on("notification:new", (notification: NotificationDto) => {
      setUnreadCount((prev) => prev + 1);
      prependNotification(notification);
      emitToast({
        name: notification.title,
        message: notification.message,
        duration: 5000,
      });
    });

    socket.on("notification:updated", (notification: NotificationDto) => {
      setNotifications((prev) => {
        const idx = prev.findIndex((n) => n.id === notification.id);
        if (idx === -1) return prev;
        const old = prev[idx]!;
        if (!old.isRead && notification.isRead) {
          setUnreadCount((c) => Math.max(0, c - 1));
        }
        return prev.map((n) => (n.id === notification.id ? notification : n));
      });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications", "unread-count"] });
    });

    socket.on("audit:new", (auditLog: any) => {
      // Update my logs if it's me
      queryClient.setQueryData(['audit-logs', 'me'], (old: any[] | undefined) => {
        if (!old) return [auditLog];
        return [auditLog, ...old.slice(0, 49)];
      });

      // Update specific user logs for admin view
      queryClient.setQueryData(['audit-logs', auditLog.userId], (old: any[] | undefined) => {
        if (!old) return [auditLog];
        return [auditLog, ...old.slice(0, 99)];
      });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [emitToast, queryClient]);

  return (
    <NotificationSocketContext.Provider
      value={{ unreadCount, setUnreadCount, prependNotification, notifications }}
    >
      {children}
    </NotificationSocketContext.Provider>
  );
}

export function useNotificationSocket() {
  return useContext(NotificationSocketContext);
}
