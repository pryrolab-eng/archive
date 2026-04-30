"use client";

import { useState } from "react";
import { Bell } from "lucide-react";
import { useUnreadCount } from "@/hooks/use-unread-count";
import { useNotificationSocket } from "@/contexts/notification-socket-context";
import { NotificationPanel } from "./notification-panel";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const { unreadCount } = useNotificationSocket();

  // Seed initial count on mount
  useUnreadCount();

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-10 w-10 items-center justify-center rounded border border-zinc-200 bg-zinc-50 text-zinc-600 relative"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>
      <NotificationPanel open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
