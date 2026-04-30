import { useEffect, useRef, useCallback } from "react";
import { getAuthToken } from "@/lib/auth";
import { fetchEventSource } from "@microsoft/fetch-event-source";

export interface DocumentUploadedEvent {
  type: "document.uploaded";
  documentId: string;
  title: string;
  uploadedBy: string;
  classification: string;
  createdAt: string;
}

type EventHandler = (event: DocumentUploadedEvent) => void;

export function useDocumentEvents(onEvent: EventHandler, enabled = true) {
  const handlerRef = useRef(onEvent);
  handlerRef.current = onEvent;

  useEffect(() => {
    if (!enabled) return;

    const token = getAuthToken();
    if (!token) return;

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
    const controller = new AbortController();

    const connect = async () => {
      try {
        await fetchEventSource(`${apiUrl}/events?token=${token}`, {
          method: "GET",
          headers: {
            "ngrok-skip-browser-warning": "69420",
          },
          signal: controller.signal,
          onmessage(msg) {
            try {
              const data = JSON.parse(msg.data) as DocumentUploadedEvent;
              handlerRef.current(data);
            } catch {
              // ignore malformed
            }
          },
          onerror() {
            // Let the library auto-reconnect
          }
        });
      } catch (err) {
        // Component unmounted / fetch aborted
      }
    };

    connect();

    return () => {
      controller.abort();
    };
  }, [enabled]);
}
