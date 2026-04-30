"use client";

import * as React from "react"
import { X, CheckCircle, Eye } from "lucide-react"
import { cn } from "@/lib/utils"
import { motion } from "framer-motion"

interface CustomToastProps {
  name: string
  message?: string
  onClose?: () => void
  onUndo?: () => void
  onViewProfile?: () => void
  /** Approve action — shown as a green primary button */
  onApprove?: () => void
  /** View action — shown as a secondary button */
  onView?: () => void
  className?: string
  duration?: number
}

export function CustomToast({
  name,
  message,
  onClose,
  onUndo,
  onViewProfile,
  onApprove,
  onView,
  className,
  duration = 5000,
}: CustomToastProps) {
  React.useEffect(() => {
    if (duration === Infinity) return
    const timer = setTimeout(() => onClose?.(), duration)
    return () => clearTimeout(timer)
  }, [duration, onClose])

  return (
    <motion.div
      initial={{ opacity: 0, y: 50, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.95 }}
      transition={{ type: "spring", stiffness: 400, damping: 30, mass: 0.8 }}
      className={cn("fixed bottom-6 right-6 z-50 pointer-events-auto")}
    >
      <div className={cn(
        "bg-primary text-white p-4 rounded shadow-[0_20px_50px_rgba(0,112,217,0.3)] border border-[#0070d9] flex items-center justify-between gap-6 min-w-[420px] backdrop-blur-3xl bg-primary/95",
        className
      )}>
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 bg-white/10 border border-white/20 flex items-center justify-center shrink-0 select-none">
            <span className="text-white font-black text-lg">{name.charAt(0).toUpperCase()}</span>
          </div>
          <div className="flex flex-col min-w-0">
            <h4 className="text-sm font-bold text-white leading-none mb-1 truncate">{name}</h4>
            <p className="text-xs text-secondary/80 font-medium truncate">
              {message || "Action required."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onApprove && (
            <button
              onClick={onApprove}
              className="flex items-center gap-1.5 text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-500 transition-colors px-3 py-1.5 rounded"
            >
              <CheckCircle className="h-3.5 w-3.5" />
              Approve
            </button>
          )}
          {onView && (
            <button
              onClick={onView}
              className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-950 bg-white hover:bg-zinc-100 transition-colors px-3 py-1.5 rounded shadow-sm"
            >
              <Eye className="h-3.5 w-3.5" />
              View
            </button>
          )}
          {onUndo && (
            <button
              onClick={onUndo}
              className="text-[11px] font-bold text-white hover:bg-white/10 transition-colors bg-white/5 px-3 py-1.5 rounded border border-white/20"
            >
              Undo
            </button>
          )}
          {onViewProfile && (
            <button
              onClick={onViewProfile}
              className="text-[11px] font-bold text-zinc-950 bg-white hover:bg-zinc-100 transition-colors px-3 py-1.5 rounded shadow-sm"
            >
              View profile
            </button>
          )}
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-white/10 rounded transition-colors ml-1 text-white/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </motion.div>
  )
}
