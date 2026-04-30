"use client";

import { ArrowUpRight, FileText, Inbox } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Document } from "@/lib/types";

const classificationBadge: Record<string, string> = {
  CONFIDENTIAL: "bg-rose-50 text-rose-700",
  RESTRICTED: "bg-amber-50 text-amber-700",
  INTERNAL: "bg-emerald-50 text-emerald-700",
};

function FileIcon({ mimeType }: { mimeType?: string }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-rose-100 text-red-600">
      <FileText className="h-5 w-5" strokeWidth={2} />
    </span>
  );
}

function formatFileSize(bytes: string | number): string {
  const size = typeof bytes === "string" ? parseInt(bytes, 10) : bytes;
  if (isNaN(size) || size === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(size) / Math.log(1024));
  return `${(size / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

interface RecentAddedDocumentsCardProps {
  items: Document[];
  isLoading?: boolean;
}

export function RecentAddedDocumentsCard({ items, isLoading }: RecentAddedDocumentsCardProps) {
  if (isLoading) {
    return (
      <Card className="overflow-hidden rounded p-3 animate-pulse">
        <div className="mb-3 h-5 w-48 bg-zinc-100 rounded" />
        <div className="grid gap-y-6 md:grid-cols-3 md:gap-y-0">
          {[1, 2, 3].map((i) => (
            <div key={i} className="px-3 first:pl-0 last:pr-0 md:px-4">
              <div className="flex flex-col gap-3">
                <div className="h-10 w-10 rounded bg-zinc-100" />
                <div className="h-4 w-32 bg-zinc-100 rounded" />
                <div className="h-12 w-full bg-zinc-50 rounded" />
              </div>
            </div>
          ))}
        </div>
      </Card>
    );
  }

  const recentDocs = items.slice(0, 3);

  if (recentDocs.length === 0) {
    return (
      <Card className="overflow-hidden rounded p-3">
        <h3 className="text-sm font-semibold text-zinc-900 mb-3">Recent Documents</h3>
        <div className="flex flex-col items-center justify-center py-10 border-t border-dashed border-zinc-100 bg-zinc-50/30">
          <Inbox className="h-10 w-10 text-zinc-100 mb-4" strokeWidth={1} />
          <p className="text-sm font-medium text-zinc-400">No documents found</p>
          <p className="text-[11px] text-zinc-300">Start by uploading a new archive</p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden rounded p-3">
      <div className="mb-3 flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold text-zinc-900">Recent Documents</h3>
        <button
          type="button"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-500 transition-colors hover:bg-zinc-50"
          aria-label="Open documents"
        >
          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
        </button>
      </div>

      <div className="grid gap-y-6 md:grid-cols-3 md:gap-y-0">
        {recentDocs.map((doc, index) => (
          <div key={doc.id} className="relative min-w-0 px-3 first:pl-0 last:pr-0 md:px-4">
            {index > 0 ? (
              <div
                className="pointer-events-none absolute left-0 top-6 bottom-6 hidden w-0 border-l border-dashed border-zinc-200 md:block"
                aria-hidden
              />
            ) : null}

            <div className="flex flex-col gap-3">
              <FileIcon mimeType={doc.mimeType} />

              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <span className="min-w-0 truncate text-sm font-semibold text-zinc-900">
                  {doc.originalFilename}
                </span>
                <span className="shrink-0 text-xs text-zinc-500">{formatFileSize(doc.sizeBytes)}</span>
                <span
                  className={cn(
                    "ml-auto inline-flex shrink-0 rounded px-2.5 py-0.5 text-xs font-medium",
                    classificationBadge[doc.classification] || "bg-zinc-50 text-zinc-700",
                  )}
                >
                  {doc.classification}
                </span>
              </div>

              <p className="line-clamp-3 text-xs leading-relaxed text-zinc-500">
                {doc.description || doc.title}
              </p>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
