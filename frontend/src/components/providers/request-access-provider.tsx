"use client";

import { useState, useCallback, useEffect, ReactNode } from "react";
import { RequestAccessContext, DocumentContext } from "@/contexts/request-access-context";
import { RequestAccessDialog } from "@/components/dialogs/request-access-dialog";

export function RequestAccessProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [context, setContext] = useState<DocumentContext | null>(null);

  const open = useCallback((ctx: DocumentContext) => {
    setContext(ctx);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
    setContext(null);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent<DocumentContext>;
      open(customEvent.detail);
    };
    window.addEventListener("document-access-denied", handler);
    return () => window.removeEventListener("document-access-denied", handler);
  }, [open]);

  return (
    <RequestAccessContext.Provider value={{ isOpen, context, open, close }}>
      {children}
      <RequestAccessDialog />
    </RequestAccessContext.Provider>
  );
}
