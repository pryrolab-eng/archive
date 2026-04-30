"use client"

import { ColumnDef } from "@tanstack/react-table"
import { FileText, MoreHorizontal, Shield, Lock, Users, Clock, CheckCircle2, XCircle, User } from "lucide-react"
import { Document, Classification, DocumentStatus } from "@/lib/types"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

export const columns: ColumnDef<Document>[] = [
  {
    accessorKey: "title",
    header: "Document",
    cell: ({ row, table }) => {
      const doc = row.original
      const meta = table.options.meta as any
      return (
        <div
          className="flex items-center gap-3 py-1 cursor-pointer group/title"
          onClick={() => meta?.onViewDetails?.(doc)}
        >
          <div className="flex h-9 w-9 items-center justify-center border border-zinc-200 bg-white text-zinc-400 group-hover/title:border-zinc-900 group-hover/title:text-zinc-900 transition-all duration-200 shrink-0">
            <FileText className="h-5 w-5" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-bold text-zinc-900 leading-none mb-1 group-hover/title:underline underline-offset-2 truncate max-w-[220px]">
              {doc.title}
            </span>
            <span className="text-[10px] text-zinc-400 font-medium uppercase truncate max-w-[200px]">
              {doc.mimeType} · {(parseInt(doc.sizeBytes) / (1024 * 1024)).toFixed(1)} MB
            </span>
          </div>
        </div>
      )
    },
  },
  {
    accessorKey: "classification",
    header: "Classification",
    cell: ({ row }) => {
      const c = row.getValue("classification") as Classification
      return (
        <div className="flex items-center gap-1.5">
          {c === "CONFIDENTIAL" && <Lock className="h-3 w-3 text-red-600" />}
          {c === "RESTRICTED"   && <Shield className="h-3 w-3 text-amber-600" />}
          {c === "INTERNAL"     && <Users className="h-3 w-3 text-blue-600" />}
          <span className={cn(
            "text-[10px] font-bold uppercase tracking-tight",
            c === "CONFIDENTIAL" ? "text-red-600" : c === "RESTRICTED" ? "text-amber-600" : "text-blue-600"
          )}>
            {c}
          </span>
        </div>
      )
    },
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const s = row.getValue("status") as DocumentStatus
      return (
        <div className="flex items-center gap-1.5">
          {s === "APPROVED" && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
          {s === "PENDING"  && <Clock className="h-4 w-4 text-amber-400" />}
          {s === "REJECTED" && <XCircle className="h-4 w-4 text-red-500" />}
          <span className={cn(
            "text-[10px] font-bold uppercase",
            s === "APPROVED" ? "text-emerald-600" : s === "PENDING" ? "text-amber-600" : "text-red-600"
          )}>
            {s}
          </span>
        </div>
      )
    },
  },
  {
    accessorKey: "uploadedById",
    header: "Owner",
    cell: ({ row }) => {
      const doc = row.original
      const name = doc.uploadedBy?.name || doc.uploadedBy?.email || doc.uploadedById
      return (
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded bg-zinc-100 border border-zinc-200 flex items-center justify-center shrink-0">
            <User className="h-3 w-3 text-zinc-400" />
          </div>
          <span className="text-xs font-semibold text-zinc-700 truncate max-w-[140px]">{name}</span>
        </div>
      )
    },
  },
  {
    accessorKey: "createdAt",
    header: "Created",
    cell: ({ row }) => (
      <span className="text-[10px] font-bold uppercase text-zinc-400 tracking-tighter whitespace-nowrap">
        {new Date(row.getValue("createdAt")).toLocaleDateString()}
      </span>
    ),
  },
  {
    id: "actions",
    cell: ({ row, table }) => {
      const meta = table.options.meta as any
      const doc = row.original
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0 hover:bg-zinc-100">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded border-zinc-200">
            <DropdownMenuLabel className="text-[10px] uppercase font-bold text-zinc-400">Actions</DropdownMenuLabel>
            <DropdownMenuItem className="text-xs cursor-pointer focus:bg-zinc-50" onClick={() => meta?.onViewDetails?.(doc)}>
              View Details
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-xs cursor-pointer focus:bg-zinc-50 text-red-600">Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
  },
]
