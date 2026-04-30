"use client";

import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, ShieldCheck, XCircle } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import type { NotificationDto, NotificationType } from "@/lib/types";
import { useMarkRead } from "@/hooks/use-mark-read";

const iconMap: Record<NotificationType, React.ReactNode> = {
  ACCESS_REQUEST_SUBMITTED: <ShieldCheck className="h-4 w-4 text-zinc-600" />,
  DOCUMENT_PENDING_APPROVAL: <FileText className="h-4 w-4 text-zinc-600" />,
  ACCESS_REQUEST_RESOLVED: <CheckCircle2 className="h-4 w-4 text-zinc-600" />,
  DOCUMENT_APPROVED: <CheckCircle2 className="h-4 w-4 text-emerald-600" />,
  DOCUMENT_REJECTED: <XCircle className="h-4 w-4 text-rose-600" />,
};

interface NotificationItemProps {
  notification: NotificationDto;
  onRead: () => void;
}

export function NotificationItem({ notification, onRead }: NotificationItemProps) {
  const router = useRouter();
  const markRead = useMarkRead();

  const timeAgo = formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true });

  const handleClick = () => {
    if (!notification.isRead) {
      markRead.mutate(notification.id);
      onRead();
    }
    router.push(notification.actionUrl);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`w-full text-left px-4 py-3 flex gap-3 items-start border-b border-zinc-100 hover:bg-zinc-50 transition-colors ${
        notification.isRead ? "bg-white" : "bg-zinc-50 border-l-2 border-l-zinc-900"
      }`}
    >
      <span className="mt-0.5 shrink-0">{iconMap[notification.type]}</span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-zinc-900 truncate">{notification.title}</p>
        <p className="text-xs text-zinc-500 mt-0.5 line-clamp-2">{notification.message}</p>
        <p className="text-xs text-zinc-400 mt-1">{timeAgo}</p>
      </div>
    </button>
  );
}
