"use client"

import { FileText, Lock, EyeOff, CheckCircle2, Clock, XCircle, User, Star, Share2, Link2, Check } from "lucide-react"
import { useState } from "react"
import { Document } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { useToggleFavorite, useShareDocument, useUnshareDocument } from "@/hooks/use-documents"

interface DocumentCardProps {
  document: Document
  onRequestAccess?: (doc: Document) => void
  onViewDetails?: (doc: Document) => void
}

const STATUS_CONFIG = {
  APPROVED: { icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-100", label: "Approved" },
  PENDING:  { icon: Clock,         color: "text-amber-600",  bg: "bg-amber-50",  border: "border-amber-100",  label: "Pending"  },
  REJECTED: { icon: XCircle,       color: "text-red-600",    bg: "bg-red-50",    border: "border-red-100",    label: "Rejected" },
}

export function DocumentCard({ document, onRequestAccess, onViewDetails }: DocumentCardProps) {
  const hasViewAccess = document.allowedActions?.includes("VIEW") || document.allowedActions?.includes("MANAGE");
  const canShare = document.allowedActions?.includes("SHARE") || document.allowedActions?.includes("MANAGE");
  const status = STATUS_CONFIG[document.status] ?? STATUS_CONFIG.PENDING;
  const StatusIcon = status.icon;
  const uploaderName = document.uploadedBy?.name || document.uploadedBy?.email || null;

  const favMutation = useToggleFavorite();
  const shareMutation = useShareDocument();
  const unshareMutation = useUnshareDocument();
  const [copied, setCopied] = useState(false);

  const handleFavorite = (e: React.MouseEvent) => {
    e.stopPropagation();
    favMutation.mutate(document.id);
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (document.isShared && document.shareToken) {
      // Copy existing link
      const url = `${window.location.origin}/shared/${document.shareToken}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else {
      const result = await shareMutation.mutateAsync(document.id);
      const url = `${window.location.origin}/shared/${result.shareToken}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleUnshare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    unshareMutation.mutate(document.id);
  };

  return (
    <div
      className="group relative bg-white border border-zinc-200 rounded overflow-hidden hover:border-primary hover:shadow-xl transition-all duration-300 flex flex-col h-full cursor-pointer"
      onClick={() => onViewDetails?.(document)}
    >
      {/* Status badge — top left */}
      <div className="absolute top-2 left-2 z-10">
        <span className={cn(
          "flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 border",
          status.bg, status.color, status.border
        )}>
          <StatusIcon className="h-2.5 w-2.5" />
          {status.label}
        </span>
      </div>

      {/* Preview area */}
      <div className="aspect-4/3 w-full bg-zinc-50 border-b border-zinc-100 flex items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 bg-linear-to-br from-zinc-50 to-zinc-100 opacity-50" />

        {hasViewAccess ? (
          <div className="relative h-16 w-12 border-2 border-zinc-200 bg-white shadow-sm flex items-center justify-center transform group-hover:scale-110 transition-transform duration-500">
            <FileText className="h-6 w-6 text-zinc-300 group-hover:text-primary transition-colors" />
          </div>
        ) : (
          <div className="relative h-16 w-12 border-2 border-zinc-200 bg-zinc-100 shadow-sm flex items-center justify-center opacity-70">
            <EyeOff className="h-5 w-5 text-zinc-400" />
          </div>
        )}

        {/* Request access overlay */}
        {!hasViewAccess && (
          <div className="absolute inset-0 bg-white/40 backdrop-blur-[2px] flex items-center justify-center flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <Lock className="h-6 w-6 text-zinc-800" />
            <Button
              size="sm"
              className="h-8 text-xs rounded bg-primary text-white hover:bg-[#0070d9]"
              onClick={(e) => { e.stopPropagation(); onRequestAccess?.(document); }}
            >
              Request Access
            </Button>
          </div>
        )}

        {/* Favorite + Share action buttons — top right, visible on hover */}
        {hasViewAccess && (
          <div className="absolute top-2 right-2 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-all translate-x-2 group-hover:translate-x-0">
            {/* Favorite */}
            <button
              onClick={handleFavorite}
              disabled={favMutation.isPending}
              className={cn(
                "h-8 w-8 flex items-center justify-center rounded border shadow-sm transition-colors",
                document.isFavorite 
                  ? "bg-amber-50 border-amber-200 hover:border-amber-500" 
                  : "bg-white/90 border-zinc-200 hover:border-primary"
              )}
              title={document.isFavorite ? "Remove from favorites" : "Add to favorites"}
            >
              <Star className={cn(
                "h-4 w-4 transition-colors",
                document.isFavorite ? "fill-amber-400 text-amber-400" : "text-zinc-400"
              )} />
            </button>

            {/* Share / Copy link */}
            {canShare && (
              <button
                onClick={handleShare}
                disabled={shareMutation.isPending}
                className={cn(
                  "h-8 w-8 flex items-center justify-center border shadow-sm transition-colors",
                  document.isShared
                    ? "bg-emerald-50 border-emerald-200 hover:border-emerald-500"
                    : "bg-white/90 border-zinc-200 hover:border-zinc-900"
                )}
                title={document.isShared ? "Copy share link" : "Share document"}
              >
                {copied
                  ? <Check className="h-4 w-4 text-emerald-500" />
                  : document.isShared
                    ? <Link2 className="h-4 w-4 text-emerald-600" />
                    : <Share2 className="h-4 w-4 text-zinc-400" />
                }
              </button>
            )}

            {/* Unshare — only if currently shared */}
            {canShare && document.isShared && (
              <button
                onClick={handleUnshare}
                disabled={unshareMutation.isPending}
                className="h-8 w-8 flex items-center justify-center bg-white/90 border border-zinc-200 shadow-sm hover:border-red-400 transition-colors"
                title="Revoke share link"
              >
                <Share2 className="h-4 w-4 text-red-400" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-3 flex-1 flex flex-col justify-between gap-2">
        <div className="space-y-2">
          <h3 className="text-xs font-bold text-zinc-900 leading-tight line-clamp-2 group-hover:text-zinc-950">
            {document.title}
          </h3>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={cn(
              "text-[8px] font-bold uppercase py-0.5 px-1.5 border tracking-tight",
              document.classification === "CONFIDENTIAL" ? "bg-red-50 text-red-600 border-red-100" :
              document.classification === "RESTRICTED"   ? "bg-amber-50 text-amber-600 border-amber-100" :
              "bg-blue-50 text-blue-600 border-blue-100"
            )}>
              {document.classification}
            </span>
            <span className="text-[9px] text-zinc-400 font-medium">
              {(parseInt(document.sizeBytes) / (1024 * 1024)).toFixed(1)} MB
            </span>
            {document.isShared && (
              <span className="flex items-center gap-0.5 text-[8px] font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 px-1.5 py-0.5">
                <Link2 className="h-2.5 w-2.5" /> Shared
              </span>
            )}
          </div>
        </div>

        <div className="pt-2 border-t border-zinc-50 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0">
            <User className="h-3 w-3 text-zinc-300 shrink-0" />
            <span className="text-[10px] text-zinc-400 truncate">{uploaderName ?? "Unknown"}</span>
          </div>
          <span className="text-[10px] font-medium text-zinc-400 shrink-0">
            {new Date(document.createdAt).toLocaleDateString()}
          </span>
        </div>
      </div>
    </div>
  )
}
