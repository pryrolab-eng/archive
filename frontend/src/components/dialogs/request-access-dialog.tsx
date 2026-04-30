"use client"

import * as React from "react"
import { Loader2 } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { useRequestAccess } from "@/contexts/request-access-context"
import { useSubmitAccessRequest } from "@/hooks/use-access-requests"
import { DocumentPermission } from "@/hooks/use-access-requests"

const PERMISSION_LABELS: Record<DocumentPermission, string> = {
  VIEW: "View",
  DOWNLOAD: "Download",
  EDIT: "Edit",
  DELETE: "Delete",
  SHARE: "Share",
  MANAGE: "Manage",
}

type Status = "idle" | "loading" | "success" | "duplicate" | "error"

export function RequestAccessDialog() {
  const { isOpen, context, close } = useRequestAccess()
  const submitMutation = useSubmitAccessRequest()

  const [reason, setReason] = React.useState("")
  const [status, setStatus] = React.useState<Status>("idle")

  // Reset state when dialog closes
  React.useEffect(() => {
    if (!isOpen) {
      const timer = setTimeout(() => {
        setReason("")
        setStatus("idle")
      }, 300)
      return () => clearTimeout(timer)
    }
  }, [isOpen])

  const reasonTooLong = reason.length > 500

  async function handleSubmit() {
    if (!context) return
    setStatus("loading")
    try {
      await submitMutation.mutateAsync({
        documentId: context.documentId,
        permissions: [context.permission],
        reason: reason.trim() || undefined,
      })
      setStatus("success")
      setTimeout(() => close(), 5000)
    } catch (err: any) {
      if (err?.response?.status === 400) {
        setStatus("duplicate")
      } else {
        setStatus("error")
      }
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) close() }}>
      <DialogContent className="sm:max-w-md rounded border-zinc-200">
        <DialogHeader>
          <DialogTitle className="text-xl font-black uppercase tracking-tight">
            Request Access
          </DialogTitle>
          {context && (
            <DialogDescription className="text-xs text-zinc-500">
              You don&apos;t have permission to{" "}
              <strong>{PERMISSION_LABELS[context.permission]}</strong> the document{" "}
              <strong>{context.documentTitle}</strong>. Submit a request to get access.
            </DialogDescription>
          )}
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div className="space-y-1">
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why do you need access? (optional)"
              rows={3}
              className="w-full rounded border border-zinc-200 bg-white px-3 py-2 text-sm placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-950 resize-none"
            />
            {reasonTooLong && (
              <p className="text-[10px] font-bold uppercase text-amber-600">
                Reason must be 500 characters or fewer ({reason.length}/500)
              </p>
            )}
          </div>

          {status === "success" && (
            <p className="text-[11px] text-green-700 font-medium">
              Your request has been submitted. An admin will review it shortly.
            </p>
          )}
          {status === "duplicate" && (
            <p className="text-[11px] text-amber-700 font-medium">
              You already have a pending request for this document.
            </p>
          )}
          {status === "error" && (
            <p className="text-[11px] text-red-600 font-medium">
              Something went wrong. Please try again.
            </p>
          )}
        </div>

        <DialogFooter>
          <button
            type="button"
            onClick={close}
            className="rounded border border-zinc-200 px-4 py-2 text-[10px] font-black uppercase hover:bg-zinc-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={status === "loading" || reasonTooLong}
            className="rounded bg-zinc-950 text-white px-4 py-2 text-[10px] font-black uppercase flex items-center gap-2 hover:bg-zinc-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {status === "loading" && <Loader2 className="h-3 w-3 animate-spin" />}
            Submit Request
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
