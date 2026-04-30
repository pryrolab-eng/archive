"use client";

import { useState, useCallback } from "react";
import { AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/components/auth/auth-provider";
import { useDocumentEvents, DocumentUploadedEvent } from "@/hooks/use-document-events";
import { CustomToast } from "@/components/ui/custom-toast";
import { api } from "@/lib/api";

interface PendingNotification extends DocumentUploadedEvent {
  id: string;
}

export function DocumentUploadNotifier() {
  const { isAdmin, hasPermission } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [notifications, setNotifications] = useState<PendingNotification[]>([]);

  // Only admins and users with DOCUMENT_APPROVE permission receive notifications
  const canApprove = isAdmin || hasPermission("DOCUMENT_APPROVE");

  const handleEvent = useCallback((event: DocumentUploadedEvent) => {
    if (event.type !== "document.uploaded") return;
    setNotifications((prev) => [
      ...prev,
      { ...event, id: `${event.documentId}-${Date.now()}` },
    ]);
  }, []);

  useDocumentEvents(handleEvent, canApprove);

  const dismiss = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const handleApprove = async (notification: PendingNotification) => {
    try {
      await api.post(`/documents/${notification.documentId}/approve`);
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    } catch (err) {
      console.error("Approval failed", err);
    } finally {
      dismiss(notification.id);
    }
  };

  const handleView = (notification: PendingNotification) => {
    dismiss(notification.id);
    router.push(`/documents`);
  };

  if (!canApprove || notifications.length === 0) return null;

  // Show only the latest notification (stack-style)
  const latest = notifications[notifications.length - 1];

  return (
    <AnimatePresence>
      <CustomToast
        key={latest.id}
        name={latest.title}
        message={`Uploaded by ${latest.uploadedBy} · ${latest.classification}`}
        onClose={() => dismiss(latest.id)}
        onApprove={() => handleApprove(latest)}
        onView={() => handleView(latest)}
        duration={Infinity}
      />
    </AnimatePresence>
  );
}
