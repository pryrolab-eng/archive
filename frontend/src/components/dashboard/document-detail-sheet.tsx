"use client";

import { useState } from "react";
import {
  FileText,
  Download,
  CheckCircle2,
  XCircle,
  Clock,
  Lock,
  Shield,
  Users,
  Calendar,
  User,
  Info,
  ChevronDown,
  ChevronUp,
  Loader2,
  Maximize2,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Document } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { useApproveDocument, useRejectDocument } from "@/hooks/use-documents";
import { api } from "@/lib/api";

import { downloadDocument } from "@/lib/file";
import { useToast } from "@/hooks/use-toast";
import { getAuthToken } from "@/lib/auth";

interface DocumentDetailSheetProps {
  document: Document | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const STATUS_CONFIG = {
  APPROVED: {
    icon: CheckCircle2,
    color: "text-emerald-600",
    bg: "bg-emerald-50",
    border: "border-emerald-100",
    label: "Approved",
  },
  PENDING: {
    icon: Clock,
    color: "text-amber-600",
    bg: "bg-amber-50",
    border: "border-amber-100",
    label: "Pending Review",
  },
  REJECTED: {
    icon: XCircle,
    color: "text-red-600",
    bg: "bg-red-50",
    border: "border-red-100",
    label: "Rejected",
  },
};

const CLASS_CONFIG = {
  INTERNAL: {
    icon: Users,
    color: "text-blue-600",
    bg: "bg-blue-50",
    border: "border-blue-100",
  },
  RESTRICTED: {
    icon: Shield,
    color: "text-amber-600",
    bg: "bg-amber-50",
    border: "border-amber-100",
  },
  CONFIDENTIAL: {
    icon: Lock,
    color: "text-red-600",
    bg: "bg-red-50",
    border: "border-red-100",
  },
};

function formatBytes(bytes: string | number) {
  const n = typeof bytes === "string" ? parseInt(bytes) : bytes;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentDetailSheet({
  document,
  open,
  onOpenChange,
}: DocumentDetailSheetProps) {
  const { emitToast } = useToast();
  const approveMutation = useApproveDocument();
  const rejectMutation = useRejectDocument();

  const [rejectMode, setRejectMode] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);

  if (!document) return null;

  const status = STATUS_CONFIG[document.status] ?? STATUS_CONFIG.PENDING;
  const cls = CLASS_CONFIG[document.classification] ?? CLASS_CONFIG.INTERNAL;
  const StatusIcon = status.icon;
  const ClsIcon = cls.icon;
  const isPdf = document.mimeType === "application/pdf";
  const uploaderName =
    document.uploadedBy?.name ||
    document.uploadedBy?.email ||
    document.uploadedById;
  const hasView =
    document.allowedActions?.includes("VIEW") ||
    document.allowedActions?.includes("MANAGE");

  const handleOpenPdf = async () => {
    if (pdfUrl) {
      setPdfUrl(null);
      return;
    }
    setPdfLoading(true);
    try {
      const apiBase =
        process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
      // 1. Get a one-time token for the preview as well
      const token = getAuthToken();
      const tokenRes = await fetch(
        `${apiBase}/documents/${document.id}/token`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (!tokenRes.ok) throw new Error("Token failed");
      const { token: downloadToken } = await tokenRes.json();

      const url = `${apiBase}/documents/${document.id}/download?token=${downloadToken}&disposition=inline`;
      // Fetch as a raw buffer to bypass stream-intercepting download managers (like IDM)
      const res = await fetch(url);
      const buffer = await res.arrayBuffer();
      const blob = new Blob([buffer], { type: document.mimeType });
      setPdfUrl(URL.createObjectURL(blob));
    } catch {
      emitToast({
        name: "Preview Failed",
        message:
          "Could not load the PDF preview. Please try again or download the file.",
      });
    } finally {
      setPdfLoading(false);
    }
  };

  const handleApprove = async () => {
    await approveMutation.mutateAsync(document.id);
    onOpenChange(false);
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) return;
    await rejectMutation.mutateAsync({ id: document.id, reason: rejectReason });
    setRejectMode(false);
    setRejectReason("");
    onOpenChange(false);
  };

  const handleDownload = () => {
    if (document) {
      downloadDocument(document, emitToast);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          setPdfUrl(null);
          setRejectMode(false);
        }
        onOpenChange(v);
      }}
    >
      <SheetContent className="p-0 sm:max-w-[calc(100vw-190px)] flex flex-col overflow-hidden">
        {/* Header */}
        <SheetHeader className="px-6 py-5 border-b border-zinc-100 shrink-0 space-y-0">
          <div className="flex items-start gap-4">
            <div className="h-10 w-10 bg-zinc-50 border border-zinc-200 flex items-center justify-center shrink-0">
              <FileText className="h-5 w-5 text-zinc-400" />
            </div>
            <div className="min-w-0 flex-1">
              <SheetTitle className="text-base font-bold text-zinc-950 leading-tight truncate">
                {document.title}
              </SheetTitle>
              <SheetDescription className="text-xs text-zinc-400 mt-0.5 font-mono truncate">
                {document.originalFilename}
              </SheetDescription>
            </div>
          </div>

          {/* Status + Classification badges */}
          <div className="flex items-center gap-2 mt-4">
            <span
              className={cn(
                "flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 border",
                status.bg,
                status.color,
                status.border,
              )}
            >
              <StatusIcon className="h-3.5 w-3.5" />
              {status.label}
            </span>
            <span
              className={cn(
                "flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 border",
                cls.bg,
                cls.color,
                cls.border,
              )}
            >
              <ClsIcon className="h-3.5 w-3.5" />
              {document.classification}
            </span>
          </div>
        </SheetHeader>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto">
          {/* Rejection reason */}
          {document.status === "REJECTED" && document.rejectionReason && (
            <div className="mx-6 mt-4 flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-100 px-3 py-2">
              <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>
                <span className="font-bold">Rejection reason:</span>{" "}
                {document.rejectionReason}
              </span>
            </div>
          )}

          {/* Meta info */}
          <div className="px-6 py-5 space-y-3">
            <Row icon={User} label="Uploaded by" value={uploaderName} />
            <Row
              icon={Calendar}
              label="Uploaded on"
              value={new Date(document.createdAt).toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            />
            <Row
              icon={Info}
              label="File size"
              value={formatBytes(document.sizeBytes)}
            />
            <Row icon={Info} label="Type" value={document.mimeType} mono />
            {document.description && (
              <div className="pt-2 border-t border-zinc-50">
                <p className="text-[11px] uppercase tracking-wider text-zinc-400 font-medium mb-1">
                  Description
                </p>
                <p className="text-sm text-zinc-700 leading-relaxed">
                  {document.description}
                </p>
              </div>
            )}
          </div>

          {/* PDF Viewer */}
          {isPdf && hasView && (
            <div className="px-6 pb-4">
              <div className="flex gap-1.5">
                <button
                  onClick={handleOpenPdf}
                  className="flex-1 flex items-center justify-between px-4 py-3 border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 transition-colors text-sm font-semibold text-zinc-700"
                >
                  <span className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-zinc-400" />
                    {pdfUrl ? "Close PDF Preview" : "Open PDF Preview"}
                  </span>
                  {pdfLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
                  ) : pdfUrl ? (
                    <ChevronUp className="h-4 w-4 text-zinc-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-zinc-400" />
                  )}
                </button>

                {pdfUrl && (
                  <Button
                    onClick={() => window.open(pdfUrl, "_blank")}
                    variant="outline"
                    title="Open Full View"
                    className="h-auto px-4 border-zinc-200 bg-zinc-50 hover:bg-zinc-100 rounded text-zinc-700"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </Button>
                )}
              </div>

              {pdfUrl && (
                <div
                  className="mt-2 border border-zinc-200 bg-white"
                  style={{ height: "480px" }}
                >
                  <iframe
                    src={pdfUrl}
                    className="w-full h-full"
                    title={document.title}
                  />
                </div>
              )}
            </div>
          )}

          {/* Approve / Reject for approvers */}
          <PermissionGuard permissions="DOCUMENT_APPROVE">
            {document.status === "PENDING" && (
              <div className="px-6 pb-6 space-y-3">
                <div className="border-t border-zinc-100 pt-4">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-400 font-medium mb-3">
                    Review Action
                  </p>
                  {!rejectMode ? (
                    <div className="flex gap-2">
                      <Button
                        onClick={handleApprove}
                        disabled={approveMutation.isPending}
                        className="flex-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white h-9 text-xs font-bold"
                      >
                        {approveMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <>
                            <CheckCircle2 className="h-4 w-4 mr-1.5" />
                            Approve
                          </>
                        )}
                      </Button>
                      <Button
                        onClick={() => setRejectMode(true)}
                        variant="outline"
                        className="flex-1 rounded border-red-200 text-red-600 hover:bg-red-50 h-9 text-xs font-bold"
                      >
                        <XCircle className="h-4 w-4 mr-1.5" />
                        Reject
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <textarea
                        autoFocus
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Reason for rejection (required)..."
                        className="w-full border border-zinc-200 rounded px-3 py-2 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-primary min-h-[80px]"
                      />
                      <div className="flex gap-2">
                        <Button
                          onClick={handleReject}
                          disabled={
                            !rejectReason.trim() || rejectMutation.isPending
                          }
                          className="flex-1 rounded bg-red-600 hover:bg-red-500 text-white h-9 text-xs font-bold"
                        >
                          {rejectMutation.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            "Confirm Reject"
                          )}
                        </Button>
                        <Button
                          onClick={() => setRejectMode(false)}
                          variant="outline"
                          className="rounded h-9 text-xs"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </PermissionGuard>
        </div>

        {/* Footer actions */}
        <div className="px-6 py-4 border-t border-zinc-100 shrink-0 flex items-center gap-2">
          {hasView && (
            <PermissionGuard permissions="DOCUMENT_DOWNLOAD">
              <Button
                onClick={handleDownload}
                variant="outline"
                className="rounded h-9 text-xs font-bold gap-1.5 flex-1"
              >
                <Download className="h-4 w-4" />
                Download
              </Button>
            </PermissionGuard>
          )}
          <Button
            onClick={() => onOpenChange(false)}
            variant="ghost"
            className="rounded h-9 text-xs text-zinc-500"
          >
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Row({
  icon: Icon,
  label,
  value,
  mono,
}: {
  icon: any;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-2 text-zinc-400 shrink-0">
        <Icon className="h-3.5 w-3.5" />
        <span className="text-xs text-zinc-500">{label}</span>
      </div>
      <span
        className={cn(
          "text-xs font-semibold text-zinc-900 truncate",
          mono && "font-mono text-zinc-500",
        )}
      >
        {value}
      </span>
    </div>
  );
}
