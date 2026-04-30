"use client";

import { useEffect } from "react";
import { Bell } from "lucide-react";
import { useNotifications } from "@/hooks/use-notifications";
import { useMarkAllRead } from "@/hooks/use-mark-all-read";
import { useNotificationSocket } from "@/contexts/notification-socket-context";
import { NotificationItem } from "./notification-item";

interface NotificationPanelProps {
  open: boolean;
  onClose: () => void;
}

export function NotificationPanel({ open, onClose }: NotificationPanelProps) {
  const { data: fetched, isLoading, refetch } = useNotifications();
  const { unreadCount, notifications: socketNotifications } = useNotificationSocket();
  const markAllRead = useMarkAllRead();

  useEffect(() => {
    if (open) {
      void refetch();
    }
  }, [open, refetch]);

  if (!open) return null;

  // Merge socket-prepended notifications with fetched ones, deduplicate by id
  const fetchedList = fetched ?? [];
  const socketIds = new Set(socketNotifications.map((n) => n.id));
  const merged = [
    ...socketNotifications,
    ...fetchedList.filter((n) => !socketIds.has(n.id)),
  ];

  return (
    <div className="absolute right-0 top-full mt-1 w-80 bg-white border border-zinc-200 shadow-xl z-50 rounded-sm">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-100">
        <span className="text-sm font-semibold text-zinc-900">Notifications</span>
        <button
          type="button"
          disabled={unreadCount === 0 || markAllRead.isPending}
          onClick={() => markAllRead.mutate()}
          className="text-xs text-zinc-500 hover:text-zinc-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Mark all as read
        </button>
      </div>

      {/* Body */}
      <div className="max-h-96 overflow-y-auto">
        {isLoading ? (
          // Loading skeleton
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="px-4 py-3 border-b border-zinc-100 animate-pulse">
              <div className="h-3 bg-zinc-200 rounded w-3/4 mb-2" />
              <div className="h-2 bg-zinc-100 rounded w-full mb-1" />
              <div className="h-2 bg-zinc-100 rounded w-1/2" />
            </div>
          ))
        ) : merged.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-zinc-400">
            <Bell className="h-8 w-8 mb-2" />
            <p className="text-sm">No notifications yet</p>
          </div>
        ) : (
          merged.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onRead={onClose}
            />
          ))
        )}
      </div>
    </div>
  );
}
