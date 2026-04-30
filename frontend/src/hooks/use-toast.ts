"use client";

import { createContext, useContext, useState, useCallback, ReactNode } from "react";

export interface ToastOptions {
  name: string;
  message?: string;
  duration?: number;
  onUndo?: () => void;
  onViewProfile?: () => void;
  onApprove?: () => void;
  onView?: () => void;
  onClose?: () => void;
  className?: string;
}

export interface ToastInstance extends ToastOptions {
  id: string;
}

interface ToastContextType {
  toasts: ToastInstance[];
  emitToast: (options: ToastOptions) => void;
  dismissToast: (id: string) => void;
}

export const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
