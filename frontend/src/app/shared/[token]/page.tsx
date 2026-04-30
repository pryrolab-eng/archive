"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { FileText, Download, User, Calendar, Lock, Shield, Users, AlertTriangle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSharedDocument } from "@/hooks/use-documents";
import { api } from "@/lib/api";

interface SharedDoc {
  id: string;
  title: string;
  description?: string;
  classification: string;
  status: string;
  mimeType: string;
  originalFilename: string;
  sizeBytes: string;
  createdAt: string;
  uploadedBy: { name: string | null; email: string } | null;
  shareToken: string;
}

const CLASS_CONFIG: Record<string, { icon: any; color: string; bg: string; border: string }> = {
  INTERNAL:     { icon: Users,   color: "text-blue-600",  bg: "bg-blue-50",  border: "border-blue-100"  },
  RESTRICTED:   { icon: Shield,  color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-100" },
  CONFIDENTIAL: { icon: Lock,    color: "text-red-600",   bg: "bg-red-50",   border: "border-red-100"   },
};

function formatBytes(bytes: string) {
  const n = parseInt(bytes);
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export default function SharedDocumentPage() {
  const params = useParams();
  const token = params.token as string;

  const { data: doc, isLoading: loading, error: queryError } = useSharedDocument(token);
  const error = queryError ? "Document not found or link has been revoked." : null;

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);

  const handleViewPdf = async () => {
    if (pdfUrl) { setPdfUrl(null); return; }
    setPdfLoading(true);
    try {
      const res = await api.get(`/shared/${token}/view`, { responseType: "blob" });
      const blob = res.data;
      setPdfUrl(URL.createObjectURL(blob));
    } finally {
      setPdfLoading(false);
    }
  };

  const handleDownload = async () => {
    const res = await api.get(`/shared/${token}/view`, { responseType: "blob" });
    const blob = res.data;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = doc?.originalFilename ?? "document";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-zinc-400" />
      </div>
    );
  }

  if (error || !doc) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-zinc-200 p-8 text-center space-y-4">
          <AlertTriangle className="h-10 w-10 text-amber-500 mx-auto" />
          <h1 className="text-lg font-bold text-zinc-900">Link Not Available</h1>
          <p className="text-sm text-zinc-500">{error ?? "This shared document link is invalid or has been revoked."}</p>
        </div>
      </div>
    );
  }

  const cls = CLASS_CONFIG[doc.classification] ?? CLASS_CONFIG.INTERNAL;
  const ClsIcon = cls.icon;
  const isPdf = doc.mimeType === "application/pdf";
  const uploaderName = doc.uploadedBy?.name || doc.uploadedBy?.email || "Unknown";

  return (
    <div className="min-h-screen bg-zinc-50">
      {/* Header bar */}
      <div className="bg-white border-b border-zinc-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 bg-primary flex items-center justify-center">
            <FileText className="h-4 w-4 text-white" />
          </div>
          <div>
            <p className="text-xs font-bold text-zinc-900">UbumweArchive</p>
            <p className="text-[10px] text-zinc-400">Shared Document</p>
          </div>
        </div>
        <button
          onClick={handleDownload}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white text-xs font-bold hover:bg-[#0070d9] transition-colors"
        >
          <Download className="h-3.5 w-3.5" />
          Download
        </button>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-10 space-y-6">
        {/* Document card */}
        <div className="bg-white border border-zinc-200 p-6 space-y-5">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 bg-zinc-50 border border-zinc-200 flex items-center justify-center shrink-0">
              <FileText className="h-6 w-6 text-zinc-400" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-bold text-zinc-950 leading-tight">{doc.title}</h1>
              <p className="text-xs text-zinc-400 font-mono mt-0.5">{doc.originalFilename}</p>
            </div>
          </div>

          {/* Badges */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className={cn("flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 border", cls.bg, cls.color, cls.border)}>
              <ClsIcon className="h-3.5 w-3.5" />
              {doc.classification}
            </span>
            <span className="text-[11px] font-bold px-2.5 py-1 border bg-zinc-50 text-zinc-600 border-zinc-200">
              {doc.mimeType.split("/")[1]?.toUpperCase() ?? doc.mimeType}
            </span>
            <span className="text-[11px] text-zinc-400">{formatBytes(doc.sizeBytes)}</span>
          </div>

          {doc.description && (
            <p className="text-sm text-zinc-600 leading-relaxed border-t border-zinc-50 pt-4">{doc.description}</p>
          )}

          {/* Meta */}
          <div className="grid grid-cols-2 gap-3 border-t border-zinc-50 pt-4">
            <div className="flex items-center gap-2">
              <User className="h-3.5 w-3.5 text-zinc-300" />
              <span className="text-xs text-zinc-500">Shared by <span className="font-semibold text-zinc-700">{uploaderName}</span></span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 text-zinc-300" />
              <span className="text-xs text-zinc-500">
                {new Date(doc.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
              </span>
            </div>
          </div>
        </div>

        {/* PDF viewer */}
        {isPdf && (
          <div className="bg-white border border-zinc-200">
            <button
              onClick={handleViewPdf}
              className="w-full flex items-center justify-between px-5 py-4 hover:bg-zinc-50 transition-colors text-sm font-semibold text-zinc-700 border-b border-zinc-100"
            >
              <span className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-zinc-400" />
                {pdfUrl ? "Close Preview" : "Read Document"}
              </span>
              {pdfLoading && <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />}
            </button>
            {pdfUrl && (
              <iframe src={pdfUrl} className="w-full" style={{ height: "70vh" }} title={doc.title} />
            )}
          </div>
        )}

        <p className="text-center text-[11px] text-zinc-300">
          This document was shared via UbumweArchive. The link may be revoked at any time by the owner.
        </p>
      </div>
    </div>
  );
}
