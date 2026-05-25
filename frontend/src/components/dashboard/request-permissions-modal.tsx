"use client";

import * as React from "react";
import { AlertCircle, FileText, Lock } from "lucide-react";
import { Document } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getAuthToken } from "@/lib/auth";

interface RequestPermissionsModalProps {
  document: Document | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RequestPermissionsModal({
  document,
  open,
  onOpenChange,
}: RequestPermissionsModalProps) {
  const [reason, setReason] = React.useState("");
  const [permissions, setPermissions] = React.useState<string[]>(["VIEW"]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Reset state when modal opens
  React.useEffect(() => {
    if (open) {
      setReason("");
      setPermissions(["VIEW"]);
      setIsSubmitting(false);
    }
  }, [open]);

  if (!document) return null;

  const handleTogglePermission = (permission: string) => {
    setPermissions((prev) =>
      prev.includes(permission)
        ? prev.filter((p) => p !== permission)
        : [...prev, permission],
    );
  };

  const handleSubmit = async () => {
    if (!reason.trim() || permissions.length === 0) return;

    setIsSubmitting(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"}/access-requests`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getAuthToken()}`,
          },
          body: JSON.stringify({
            documentId: document.id,
            permissions,
            reason,
          }),
        },
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to submit request");
      }

      onOpenChange(false);
    } catch (error) {
      console.error(error);
      alert(error instanceof Error ? error.message : "Something went wrong");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded border-zinc-200">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-zinc-900 border-b border-zinc-100 pb-4">
            <div className="h-8 w-8 bg-zinc-100 flex items-center justify-center border border-zinc-200">
              <Lock className="h-4 w-4 text-zinc-900" />
            </div>
            Request Access
          </DialogTitle>
          <DialogDescription className="pt-4 text-xs text-zinc-500">
            You are requesting access to{" "}
            <span className="font-bold text-zinc-900">{document.title}</span>.
            An approver will review your request.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="space-y-3">
            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              Requested Permissions
            </label>
            <div className="space-y-3">
              <div className="flex items-start space-x-3">
                <Checkbox
                  id="perm-view"
                  checked={permissions.includes("VIEW")}
                  onCheckedChange={() => handleTogglePermission("VIEW")}
                  disabled={
                    permissions.length === 1 && permissions.includes("VIEW")
                  }
                  className="rounded border-zinc-300 data-[state=checked]:bg-zinc-950"
                />
                <div className="space-y-1 leading-none">
                  <label
                    htmlFor="perm-view"
                    className="text-sm font-medium text-zinc-900 cursor-pointer"
                  >
                    View & Read
                  </label>
                  <p className="text-xs text-zinc-500">
                    Ability to read the document contents and metadata.
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <Checkbox
                  id="perm-download"
                  checked={permissions.includes("DOWNLOAD")}
                  onCheckedChange={() => handleTogglePermission("DOWNLOAD")}
                  className="rounded border-zinc-300 data-[state=checked]:bg-zinc-950"
                />
                <div className="space-y-1 leading-none">
                  <label
                    htmlFor="perm-download"
                    className="text-sm font-medium text-zinc-900 cursor-pointer"
                  >
                    Download
                  </label>
                  <p className="text-xs text-zinc-500">
                    Ability to download the original file.
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <Checkbox
                  id="perm-edit"
                  checked={permissions.includes("EDIT")}
                  onCheckedChange={() => handleTogglePermission("EDIT")}
                  className="rounded border-zinc-300 data-[state=checked]:bg-zinc-950"
                />
                <div className="space-y-1 leading-none">
                  <label
                    htmlFor="perm-edit"
                    className="text-sm font-medium text-zinc-900 cursor-pointer"
                  >
                    Edit & Update
                  </label>
                  <p className="text-xs text-zinc-500">
                    Ability to modify document metadata.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <label
              htmlFor="reason"
              className="text-[10px] font-bold uppercase tracking-wider text-zinc-500"
            >
              Business Justification
            </label>
            <Textarea
              id="reason"
              placeholder="Why do you need access to this document?"
              className="min-h-[100px] text-sm rounded border-zinc-200 focus-visible:ring-0 focus-visible:border-zinc-900 resize-none bg-zinc-50/50"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter className="border-t border-zinc-100 pt-4 sm:justify-between items-center sm:items-center">
          <div className="text-[10px] text-zinc-400 hidden sm:flex items-center gap-1.5">
            <AlertCircle className="h-3 w-3" />
            Requests are logged and audited.
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded border-zinc-200 text-zinc-600 h-9 font-medium text-xs flex-1 sm:flex-none"
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={
                !reason.trim() || permissions.length === 0 || isSubmitting
              }
              className="rounded bg-zinc-950 text-white hover:bg-zinc-800 h-9 font-medium text-xs flex-1 sm:flex-none relative overflow-hidden"
            >
              {isSubmitting ? "Submitting Request..." : "Submit Request"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
