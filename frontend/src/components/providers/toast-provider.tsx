"use client";

import React, { useState, useCallback, ReactNode } from "react";
import { AnimatePresence } from "framer-motion";
import { CustomToast } from "@/components/ui/custom-toast";
import { ToastContext, ToastInstance, ToastOptions } from "@/hooks/use-toast";

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastInstance[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const emitToast = useCallback((options: ToastOptions) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { ...options, id }]);
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, emitToast, dismissToast }}>
      {children}
      
      {/* Toast Container */}
      <div className="fixed bottom-0 right-0 z-[100] flex flex-col items-end gap-2 p-6 pointer-events-none w-full max-w-[420px]">
        <AnimatePresence mode="popLayout">
          {toasts.map((toast) => (
            <CustomToast
              key={toast.id}
              {...toast}
              className={toast.className}
              onClose={() => {
                if (toast.duration !== Infinity) {
                   dismissToast(toast.id);
                }
                toast.onClose?.();
              }}
            />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
